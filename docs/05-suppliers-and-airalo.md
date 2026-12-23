# 5. Supplier layer and Airalo integration

Based on the official [Partner API documentation](https://developers.partners.airalo.com/), read on 22 December 2026. **Nothing here has been tested against the live API.** That needs sandbox credentials.

## Supplier contract

The core application only sees this interface and normalized types. Airalo field names never leave the adapter.

```ts
interface SupplierAdapter {
  readonly code: string;
  readonly capabilities: ReadonlySet<Capability>;

  syncCatalogue(cursor?: string): AsyncIterable<NormalizedPackage>; // countries, regions, operators, packages
  createOrder(req: SupplierOrderRequest): Promise<SupplierOrderResult>;
  findOrderByReference(ourReference: string): Promise<SupplierOrder | null>;
  getOrderStatus(externalOrderId: string): Promise<SupplierOrder>;
  getInstallation(iccid: string, locale: string): Promise<Installation>;

  // Optional. Callers check `capabilities` first.
  checkAvailability?(externalPackageId: string): Promise<Availability>;
  getUsage?(iccid: string): Promise<Usage>;
  listTopUps?(iccid: string): Promise<NormalizedPackage[]>;
  topUp?(req: TopUpRequest): Promise<SupplierOrderResult>;
  requestRefund?(req: SupplierRefundRequest): Promise<SupplierRefundResult>;
  checkCompatibility?(device: DeviceQuery): Promise<Compatibility>;
  getBalance?(): Promise<SupplierBalance>;
  verifyWebhook?(rawBody: Buffer, headers: Headers): boolean;
  parseWebhook?(rawBody: Buffer): SupplierEvent;
}

type SupplierOrderResult =
  | { state: 'fulfilled'; order: SupplierOrder }
  | { state: 'accepted'; externalRequestId: string }          // result comes later
  | { state: 'rejected'; reason: RejectReason; retryable: boolean }
  | { state: 'unknown' };                                     // timeout: may or may not exist
```

`unknown` is a first-class result. Treating a timeout as a failure is how a customer ends up with two eSIMs, or a refund and an eSIM.

The specification's `authenticate()` stays inside each adapter. `getCountries()`, `getRegions()` and `getPackages()` are combined in `syncCatalogue()` because Airalo returns them as one tree. `getPackageDetails()` is read from our own catalogue, because Airalo has no single-package lookup.

## How each requirement maps to Airalo v2

| Requirement | Endpoint | Notes |
|---|---|---|
| Token | `POST /v2/token` | 3 requests per minute, so cache and share it |
| Catalogue | `GET /v2/packages?include=topup` | `filter[type]=local` or `global`; global includes regional |
| Order | `POST /v2/orders` | Returns the eSIM, QR data and install links |
| Async order | `POST /v2/orders-async` | Returns `request_id`; result by webhook |
| Find or list orders | `GET /v2/orders` | `filter[description]` is a partial match |
| Installation steps | `GET /v2/sims/{iccid}/instructions` | iOS and Android |
| Usage | `GET /v2/sims/{iccid}/usage` | 10 per minute per eSIM; cached 20 minutes by Airalo |
| Top-up | `GET /v2/sims/{iccid}/topups`, `POST /v2/orders/topups` | Eligibility is per eSIM |
| Refund | `POST /v2/refund` | Up to 5 eSIMs; decision arrives by email |
| Devices | `GET /v2/compatible-devices-lite` | The older endpoint is deprecated |
| Balance | `GET /v2/balance` | For low-credit alerts |
| Webhooks | `/v2/notifications/opt-in` | Low data, credit limit, async orders |

Use **v2 only**. Airalo switches v1 off on 1 May 2027.

## Findings that shape the design

### 1. There is no idempotency key

Airalo only rejects an identical order sent within the previous second. Its own pages disagree on whether a timed-out order can be sent again. Our approach:

```mermaid
flowchart TD
  A[Payment verified] --> B[Create supplier_order row with a unique reference]
  B --> C["POST /v2/orders, reference in 'description'"]
  C -->|Success| D[Save eSIM, mark fulfilled]
  C -->|Clear rejection| E{Retryable?}
  E -->|Yes| F[Back off, retry]
  F --> C
  E -->|No| G[Fulfilment failed: staff alert and refund path]
  C -->|Timeout, 5xx or error 83| H[Mark unknown]
  H --> I[Search orders by reference, several times]
  I -->|Exact match found| D
  I -->|Still not found| J[Staff review: no automatic re-order]
```

Automatic re-ordering stays off until Airalo confirms in writing that a timed-out order can never complete later. The reference contains no customer details.

### 2. Sandbox and production share one address

Both use `https://partners-api.airalo.com`. **Only the credentials decide whether an order is real**, and moving an account to production cannot be reversed. So:

- Every credential record carries an environment label.
- Non-production deployments refuse to start with a credential labelled production.
- Every order, screen and report shows Mock, Sandbox or Production.
- Request a **separate sandbox account** before going live, or testing ends at launch.

### 3. Airalo sets a minimum selling price

The docs describe `price` as both the recommended retail price and the **minimum selling price**. `net_price` is the wholesale cost. This limits coupons and discounts, so the pricing engine treats it as a floor. Confirm whether it applies during promotions.

### 4. Refunds are narrow

Airalo considers a refund only within **30 days** and only if **no data was used**. Approval is not guaranteed, and it is paid as Airalo credit, never cash. SIMrayu's own refund policy must not promise more unless the business accepts the loss.

### 5. "Airalo" may appear on the customer's phone

The network name shown on the device cannot always be customised. Installation guides should mention it, so customers do not think something is wrong.

## Ordering method

Orders run in a background worker using the **synchronous** endpoint. It returns the QR code in the same response and needs no webhook to finish. The async endpoint is supported by the adapter but not the default, because the docs give no way to look up an order by its `request_id` if a webhook is lost.

## Catalogue sync

- Runs hourly, as Airalo recommends, with a manual "Sync now" for staff.
- Writes to `supplier_*` tables only. New packages stay hidden until a merchandising rule or a person publishes them.
- A package missing from one sync is marked `missing`; from three in a row, `discontinued`. It is never deleted, because old orders refer to it.
- A run that loses more than 20% of packages is stopped for review. That usually means an API fault.
- Unknown fields and new values are stored and logged, not treated as errors.
- Unlimited plans ignore the numeric data amount.

## Webhooks

1. Read the **raw body**, compute HMAC-SHA512 with the client secret, and compare it with `airalo-signature` in constant time.
2. Store the event, reply `200`, then process it in the background.
3. Deduplicate. The docs mention an event ID, but no example shows one. Until confirmed, use `request_id` for orders, and eSIM + alert level + package + time window for low-data alerts.
4. Answer `HEAD` requests with `200`, which Airalo checks at opt-in.

## Error handling

| Airalo code | Meaning | What we do |
|---|---|---|
| 11 | Not enough credit | Pause ordering, alert Finance, keep the order queued |
| 13, 53 | Maintenance or unexpected | Retry with backoff |
| 33 | Low stock | Retry briefly, then refund path |
| 34 | Invalid or out of stock | Hide the package, sync, refund path |
| 83 | Identical order | Treat as unknown and search first |
| 88, 89 | Ordering disabled or IP blocked | Stop all ordering, urgent alert |
| 429 | Rate limit | Respect `Retry-After` |

Airalo provides sandbox package IDs that simulate low credit, maintenance, out-of-stock and disabled top-ups. These become automated tests.

## Data to handle carefully

- QR data and activation codes work like bearer secrets. They are encrypted at rest and never logged.
- Some eSIMs need a `confirmation_code` to activate. It must be shown to the customer when present.
- Unlimited plans report usage as 0 of 0. Show "Unlimited", never "0 GB left".
- `is_prepaid: true` means usage is unavailable. Say so plainly.
- Compatibility `supported: false` means "not on the list", not "incompatible". Airalo does not check carrier locks.

## Adding another supplier

Write one adapter, pass the shared contract tests, register credentials, map locations, sync, then review. Packages from two suppliers are linked only when a person marks them equivalent. Automatic switching stays off.

## Questions for Airalo

1. Can an order that timed out still complete later? How soon does it appear in the order list?
2. Is there an idempotency key, or a lookup by `request_id`?
3. Which webhook field is the event ID?
4. Is the minimum selling price contractual, including during promotions?
5. How long do tokens really last? The text says 24 hours; the example shows about a year.
6. What are the credit, deposit and payment terms for a Nepal company?
7. What are the rules on using the Airalo name?
