# 8. User flows and order states

## Purchase journey

```mermaid
flowchart TD
  A[Search destination] --> B[Compare plans]
  B --> C{Phone supported?}
  C -->|Yes| D[Choose plan]
  C -->|Not sure| C2[Explain how to check: dial *#06# and look for an EID]
  C2 --> D
  C -->|No| C3[Explain why, offer to buy for another phone]
  D --> E["Checkout as guest or signed in<br/>name, email, phone"]
  E --> F[Review final price, currency and refund terms]
  F --> G[Pay]
  G --> H{Verified by server?}
  H -->|Yes| I["Getting your eSIM ready"]
  H -->|Pending| H2[Say we are checking and will email]
  H2 --> H
  H -->|Failed or cancelled| G
  I --> J{Supplier confirmed?}
  J -->|Yes| K[Show QR code, install link and guide]
  J -->|Delayed| J2[Say payment is safe, email when ready]
  J2 --> J
  J -->|Cannot fulfil| J3[Offer another plan or a refund]
  K --> L[Email and optional WhatsApp]
  K --> M[Order link or account: usage, top-up, support]
```

## What happens behind a purchase

```mermaid
sequenceDiagram
  actor C as Customer
  participant W as Website
  participant A as API
  participant G as Gateway
  participant D as Database
  participant K as Worker
  participant S as Airalo
  C->>W: Place order
  W->>A: Create order with idempotency key
  A->>D: Save order and price snapshot
  A->>G: Start payment
  G-->>C: Payment page
  C->>G: Pays
  G-->>W: Redirect back
  W->>A: Payment returned
  A->>G: Verify status, amount and currency
  G-->>A: Complete
  A->>D: Mark paid and queue fulfilment, one transaction
  K->>D: Pick up job
  K->>S: Create order with our reference
  S-->>K: eSIM, QR data and links
  K->>D: Save eSIM, mark fulfilled
  K-->>C: Email with secure link
  W->>A: Check status
  A-->>W: Ready, show QR code
```

If the customer never returns from the gateway, the worker does the verification instead.

## Three separate statuses

### Payment

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> processing
  processing --> paid
  processing --> failed
  processing --> cancelled
  processing --> expired
  processing --> review : mismatch
  expired --> review : late payment
  cancelled --> review : late payment
  review --> paid
  review --> refund_pending
  failed --> pending : try again
  cancelled --> pending : try again
  paid --> refund_pending
  refund_pending --> partially_refunded
  refund_pending --> refunded
  partially_refunded --> refund_pending
```

Building Phase 3 added a few moves that are not drawn above:

- An unpaid order `expires` after 24 hours, from `pending`, `failed` or `cancelled`. When only a payment *attempt* runs out, the order becomes `failed`, so the customer can try again.
- `failed` and `cancelled` can return to `processing`, because an earlier attempt may still be paid. Money that arrives late on them goes to `review`, and `review` can end as `failed`.
- Fulfilment can be `cancelled` before anything is sent to the supplier, when the order is refunded.
- Delivery can go from `sent` to `send_failed` if sending it again fails, and from `send_failed` to `delivered` if the customer opens the order on the website.

### Supplier fulfilment

```mermaid
stateDiagram-v2
  [*] --> not_started
  not_started --> queued : payment confirmed
  queued --> submitted
  submitted --> fulfilled
  submitted --> queued : retryable rejection
  submitted --> unknown : timeout
  unknown --> fulfilled : order found
  unknown --> failed : staff confirm no order exists
  submitted --> failed
  failed --> queued : staff retry
  failed --> cancelled : refunded
```

### Customer delivery

```mermaid
stateDiagram-v2
  [*] --> not_ready
  not_ready --> available : installation details complete
  available --> sent : email accepted
  available --> send_failed
  send_failed --> sent : resent
  sent --> delivered : opened or viewed
  available --> delivered : viewed on website
```

## Combined label shown to staff

The first matching row wins.

| Label | Condition |
|---|---|
| Refunded | Payment `refunded` |
| Refund processing | Payment `refund_pending`, approved |
| Refund requested | Open refund request |
| Partially refunded | Payment `partially_refunded` |
| Cancelled | Payment `cancelled` or `expired` |
| Fulfilment failed | Fulfilment `failed` |
| Delivery completed | Delivery `delivered` |
| Fulfilment successful | Fulfilment `fulfilled` |
| Supplier processing | Fulfilment `queued`, `submitted` or `unknown` |
| Payment successful | Payment `paid` |
| Payment processing | Payment `processing` or `review` |
| Pending payment | Payment `pending` or `failed` |

## Failure scenarios

| Scenario | System does | Customer sees |
|---|---|---|
| Paid, supplier unavailable | Retries, then alerts staff | Payment is safe; we will email |
| Payment confirmation delayed | Worker keeps checking | We are confirming your payment |
| Duplicate callback | Ignored through the unique key | Nothing |
| Duplicate order click | Returns the first order | The same order |
| Supplier rejects | Retries if possible, else refund path | Another plan or a refund |
| Supplier answers later | Waits for webhook or search | Getting ready |
| Installation details incomplete | Not marked available; fetched again | Getting ready |
| Email fails | Retries, flags to staff | QR code still on the order page |
| Refund after delivery | Checks usage and age, staff decide | Clear outcome and reason |
| Plan disappears after payment | Hides plan, refund path | Another plan or a refund |
| Rate changes in checkout | Quote honoured | The same price |

## Top-up

A top-up always starts from a specific eSIM, from the account or order link. The system asks the supplier which top-ups fit it, then uses the same payment and fulfilment path. If none fit, it offers a new eSIM.

## Enquiries before buying

Planned, not built. A question from the website or social media becomes a lead in Operations, and ends as won, lost or moved to Support. The states are in [document 15](15-leads.md#the-life-of-a-lead).

## Publishing content

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> preview
  preview --> draft
  preview --> published
  preview --> scheduled
  scheduled --> published : at set time
  scheduled --> draft
  published --> unpublished
  unpublished --> draft
  published --> draft : new revision
```
