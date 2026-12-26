# 4. Database design

PostgreSQL, managed with Prisma migrations. This is the logical model; column-level types are settled when the schema is written in Phase 3.

## Rules that shape the model

1. **Supplier data and SIMrayu data are separate.** Sync writes only `supplier_*` tables. Merchandising lives in `package`. A sync can never overwrite our names, prices or visibility.
2. **Orders are snapshots.** An order item copies the package details, cost, price and exchange rate. Later changes cannot alter it.
3. **Three independent statuses** on every order: payment, fulfilment and delivery.
4. **Money** charged to customers is an integer in minor units (paisa, cents) plus a currency code. Supplier costs and rates use fixed-precision decimals. Never floating point. In the built database these are 32-bit integers, up to about NPR 21 million for one amount, not the `bigint` drawn below.
5. **History is append-only:** `price_history`, `exchange_rate`, `order_event`, `audit_log`, `webhook_event`.
6. **Unknown is not "no".** Attributes such as hotspot or 5G are nullable. Null is shown as "not confirmed" and never advertised.
7. **The database enforces the critical guarantees**, not only the application code (see the constraints below).

## Catalogue and pricing

```mermaid
erDiagram
  SUPPLIER ||--o{ SUPPLIER_CREDENTIAL : has
  SUPPLIER ||--o{ SUPPLIER_CAPABILITY : declares
  SUPPLIER ||--o{ SUPPLIER_SYNC_RUN : logs
  SUPPLIER ||--o{ SUPPLIER_LOCATION : lists
  SUPPLIER ||--o{ SUPPLIER_OPERATOR : lists
  SUPPLIER_OPERATOR ||--o{ SUPPLIER_PACKAGE : offers
  SUPPLIER_LOCATION }o--|| DESTINATION : "maps to"
  SUPPLIER_PACKAGE ||--o{ SUPPLIER_PACKAGE_COST : "cost history"
  SUPPLIER_PACKAGE ||--o{ PACKAGE_SOURCE : "is source for"
  PACKAGE ||--|{ PACKAGE_SOURCE : "fulfilled by"
  PACKAGE ||--|{ PACKAGE_COVERAGE : covers
  DESTINATION ||--o{ PACKAGE_COVERAGE : "covered by"
  DESTINATION ||--o{ DESTINATION_MEMBER : "region contains"
  PACKAGE ||--o{ PACKAGE_PRICE : "NPR and USD"
  PACKAGE_PRICE ||--o{ PRICE_HISTORY : records
  PRICING_RULE ||--o{ PACKAGE_PRICE : produced
  EXCHANGE_RATE ||--o{ PACKAGE_PRICE : "converted with"

  SUPPLIER { uuid id PK
    string code UK
    string environment "mock, sandbox or production"
    boolean enabled }
  SUPPLIER_LOCATION { uuid id PK
    string external_id
    string kind "country, region or global" }
  SUPPLIER_PACKAGE { uuid id PK
    string external_id "unique per supplier"
    string kind "sim or topup"
    jsonb raw_payload
    string availability "active, missing or discontinued"
    timestamp last_seen_at }
  SUPPLIER_PACKAGE_COST { uuid id PK
    decimal net_cost
    decimal recommended_retail
    decimal minimum_price "nullable"
    string currency
    timestamp valid_from }
  PACKAGE { uuid id PK
    string slug UK
    string title
    bigint data_mb "null when unlimited"
    boolean is_unlimited
    int validity_days
    int voice_minutes "nullable"
    int sms_count "nullable"
    boolean hotspot "nullable means unknown"
    boolean rechargeable "nullable means unknown"
    string activation_policy
    boolean visible
    boolean featured }
  PACKAGE_SOURCE { uuid id PK
    int priority
    boolean verified_equivalent }
  DESTINATION { uuid id PK
    string kind "country, region or global"
    string iso2 "countries only"
    string slug UK }
  PACKAGE_PRICE { uuid id PK
    string currency "NPR or USD"
    bigint amount_minor
    boolean manual_override }
  EXCHANGE_RATE { uuid id PK
    string pair
    decimal rate
    decimal buffer_percent
    string source
    timestamp effective_at }
```

## Customers, orders, payments and eSIMs

```mermaid
erDiagram
  CUSTOMER |o--o{ CUSTOMER_ORDER : places
  CUSTOMER ||--o{ CUSTOMER_SESSION : has
  CUSTOMER |o--o{ SUPPORT_TICKET : opens
  CUSTOMER_ORDER ||--|{ ORDER_ITEM : contains
  CUSTOMER_ORDER ||--o{ PAYMENT : "paid by attempts"
  CUSTOMER_ORDER ||--o{ ORDER_EVENT : logs
  CUSTOMER_ORDER ||--o{ ORDER_NOTE : has
  CUSTOMER_ORDER ||--o{ COUPON_REDEMPTION : uses
  COUPON ||--o{ COUPON_REDEMPTION : "redeemed as"
  PACKAGE ||--o{ ORDER_ITEM : "sold as"
  PAYMENT ||--o{ PAYMENT_REFUND : "refunded by"
  PAYMENT ||--o{ PAYMENT_PROOF : "bank transfer proof"
  ORDER_ITEM ||--o{ SUPPLIER_ORDER : "fulfilled by attempts"
  SUPPLIER_ORDER ||--o{ ESIM : produces
  ESIM ||--o{ SUPPLIER_REFUND : "refunded by"
  ESIM ||--|| ESIM_INSTALLATION : "installed with"
  ESIM ||--o{ ESIM_USAGE : "usage snapshots"
  ESIM ||--o{ TOP_UP : "recharged by"
  ORDER_ITEM ||--o| TOP_UP : pays
  SUPPLIER_ORDER ||--o| TOP_UP : fulfils
  CUSTOMER_ORDER ||--o{ DELIVERY : "sent as"

  CUSTOMER_ORDER { uuid id PK
    string number UK "public order number"
    uuid customer_id FK "null for guests"
    string email
    string idempotency_key UK
    string payment_status
    string fulfilment_status
    string delivery_status
    string pay_currency
    bigint subtotal_minor
    bigint discount_minor
    bigint tax_minor
    bigint fee_minor
    bigint total_minor
    decimal fx_rate_snapshot
    timestamp quote_expires_at }
  ORDER_ITEM { uuid id PK
    string kind "esim or topup"
    int quantity
    jsonb package_snapshot
    decimal cost_snapshot
    string cost_currency
    bigint unit_price_minor }
  PAYMENT { uuid id PK
    string gateway
    string merchant_reference UK
    string gateway_transaction_id "unique per gateway"
    string status
    bigint amount_minor
    string currency
    bigint gateway_fee_minor }
  SUPPLIER_ORDER { uuid id PK
    int attempt
    string our_reference UK
    string external_order_id
    string status
    timestamp submitted_at }
  ESIM { uuid id PK
    string iccid UK
    string status
    timestamp activated_at
    timestamp expires_at }
  ESIM_INSTALLATION { uuid id PK
    bytes activation_code_encrypted
    string smdp_address
    string ios_direct_url
    string android_direct_url
    bytes confirmation_code_encrypted "nullable" }
  DELIVERY { uuid id PK
    string channel "email, whatsapp or account"
    string status }
```

## Platform, staff and content

```mermaid
erDiagram
  STAFF_USER }o--o{ ROLE : assigned
  ROLE }o--o{ PERMISSION : grants
  STAFF_USER ||--o{ AUDIT_LOG : performs
  CONTENT_ENTRY ||--|{ CONTENT_REVISION : versions
  STAFF_USER ||--o{ CONTENT_REVISION : edits
  CONTENT_ENTRY ||--o| SEO_META : has
  CUSTOMER_ORDER ||--o| TESTIMONIAL : "allows"
  CUSTOMER_ORDER ||--o| FEEDBACK : "rated by"
  MEDIA_ASSET }o--o{ CONTENT_REVISION : "used in"
  WEBHOOK_EVENT |o--o{ OUTBOX_JOB : triggers
  DEVICE_BRAND ||--|{ DEVICE_MODEL : makes

  AUDIT_LOG { uuid id PK
    string action
    string entity
    jsonb before
    jsonb after }
  WEBHOOK_EVENT { uuid id PK
    string source
    string dedupe_key "unique per source"
    boolean signature_valid
    jsonb payload
    timestamp processed_at }
  OUTBOX_JOB { uuid id PK
    string type
    string dedupe_key UK
    string status
    int attempts }
  CONTENT_REVISION { uuid id PK
    string status "draft, scheduled, published or unpublished"
    timestamp publish_at }
  TESTIMONIAL { uuid id PK
    uuid order_id UK
    string text "the customer's exact words"
    string permission "where it is kept"
    timestamp published_at "empty while waiting" }
  FEEDBACK { uuid id PK
    uuid order_id UK
    int rating "1 to 5"
    string text "private, may be empty" }
```

## Marketing, finance and messages

```mermaid
erDiagram
  CAMPAIGN ||--o{ COUPON : issues
  CAMPAIGN ||--o{ PROMOTION_RULE : applies
  CAMPAIGN }o--o{ CUSTOMER_SEGMENT : targets
  CUSTOMER ||--o{ MARKETING_CONSENT : "agrees or stops"
  CUSTOMER |o--o{ COUPON : "owns friend code and rewards"
  CUSTOMER_ORDER |o--o| COUPON : "earns a reward"
  SETTLEMENT ||--|{ SETTLEMENT_LINE : contains
  SETTLEMENT_LINE }o--o| PAYMENT : matches
  PAYMENT ||--o{ MANUAL_ADJUSTMENT : "adjusted by"
  CUSTOMER |o--o{ NOTIFICATION : receives
  CUSTOMER_ORDER ||--o{ NOTIFICATION : about

  SETTLEMENT { uuid id PK
    string gateway
    date settled_on
    bigint gross_minor
    bigint fee_minor
    bigint net_minor
    string currency }
  SETTLEMENT_LINE { uuid id PK
    string gateway_transaction_id
    string match_status "matched, mismatch or unknown" }
  MANUAL_ADJUSTMENT { uuid id PK
    bigint amount_minor
    string reason
    uuid requested_by FK
    uuid approved_by FK }
  NOTIFICATION { uuid id PK
    string template
    string channel
    string status }
```

`CUSTOMER_SEGMENT` stores rules, not people, so it has no link to `CUSTOMER`. `CAMPAIGN` and `SETTLEMENT` are planned, not built.

`DELIVERY` tracks sending an eSIM. `NOTIFICATION` records every message to a customer.

## Differences from the specification's entity list

`SupplierCountry` and `SupplierRegion` are one table, `SUPPLIER_LOCATION`, with a `kind` column. Suppliers define regions differently, and one table avoids duplicate mapping logic.

## Leads (planned, not built)

Four new tables: `LEAD_CONTACT`, `LEAD_IDENTITY`, `LEAD` and `LEAD_MESSAGE`. `CUSTOMER_ORDER` and `SUPPORT_TICKET` each get a link to the lead they came from. The diagram and constraints are in [document 15](15-leads.md#database).

## Constraints that prevent costly mistakes

| Guarantee | How |
|---|---|
| Double-click cannot create two orders | Unique `customer_order.idempotency_key` |
| Repeated callback cannot be processed twice | Unique `(source, dedupe_key)` on `webhook_event` |
| One gateway transaction pays one order | Unique `(gateway, gateway_transaction_id)` on `payment` |
| One purchase cannot be fulfilled twice | Partial unique index: one `supplier_order` per item in a live state (`queued`, `submitted`, `unknown`, `fulfilled`) |
| One eSIM cannot be sent for a supplier refund twice | Partial unique index: one `supplier_refund` per eSIM in `sending`, `requested` or `approved` |
| Payment and "start fulfilment" cannot separate | The outbox row is written in the same transaction as the payment confirmation |
| One customer cannot have two friend codes, and one order cannot earn two thank-yous | Partial unique index on `coupon.owner_id`; unique `coupon.for_order_id` |
| Statuses cannot skip steps | Transitions go through one service that checks the current status in the `UPDATE` |
| Audit history cannot be edited | The application's database role has no `UPDATE` or `DELETE` on audit tables |
