# 6. Payments

Researched on 22 December 2026. "Documented" means we read official provider documentation; nothing has been tested yet.

## What a Nepal-registered merchant can use

| Method | Available directly? | Route | Evidence |
|---|---|---|---|
| **eSewa** | Yes, NPR | Direct merchant contract | Official docs read |
| **Khalti** | Yes, NPR | Direct merchant contract | Official docs read |
| **ConnectIPS** | Yes, NPR | NCHL or bank | Partial; docs site blocked us |
| **Fonepay** | Yes, NPR | Bank or Fonepay | No public specification found |
| **NepalPay QR** | Yes, NPR | Bank or NCHL | Partial |
| **Manual bank transfer** | Yes | Own bank account | No integration needed |
| **Visa, Mastercard** | Yes | Nepali acquiring bank's hosted page | Bank and news sources |
| **UnionPay** | Probably | Himalayan Bank or Nabil | Secondary sources |
| **Apple Pay, Google Pay** | Through a bank only | NIC Asia, [reported live in October 2026](https://www.sharesansar.com/newsdetail/nic-asia-becomes-first-nepali-bank-to-accept-apple-pay-and-google-pay-payments-2026-10-02) | News report |
| **Stripe, Stripe Link** | **No** | Would need a foreign company | [Stripe's country list](https://stripe.com/global) |
| **PayPal** (receiving) | **No route found** | Would need a foreign company | No explicit PayPal statement found |

**Recommendation**

1. Launch with **Khalti and eSewa**, plus manual bank transfer as a fallback.
2. Start talks with **NIC Asia** (wallets) and **Himalayan Bank** (documented as accepting USD) now. Bank approval is likely to be the slowest step.
3. Add ConnectIPS and Fonepay when their official specifications arrive.
4. Do not show Stripe, Link or PayPal anywhere, including the footer.

## Gateway contract

```ts
interface PaymentGateway {
  readonly code: string;
  readonly capabilities: { currencies: Currency[]; refund: 'none' | 'full' | 'partial'; webhook: boolean };

  initiatePayment(p: PaymentRequest): Promise<{ action: Redirect | FormPost | ShowQr; expiresAt: Date }>;
  handleCallback(input: CallbackInput): Promise<{ merchantReference: string }>; // identifies only, never confirms
  getTransactionStatus(ref: PaymentRef): Promise<GatewayStatus>;
  verifyPayment(ref: PaymentRef, expected: Money): Promise<VerifiedPayment>;    // status, amount and currency
  processRefund?(r: RefundRequest): Promise<RefundResult>;
  handleWebhook?(rawBody: Buffer, headers: Headers): Promise<GatewayEvent>;
  reconcileTransaction(ref: PaymentRef): Promise<ReconciliationResult>;
}
```

## Gateway details

| | eSewa ePay v2 | Khalti KPG-2 |
|---|---|---|
| Start | Signed form post | `POST /epayment/initiate/` |
| Confirm | Status endpoint | `POST /epayment/lookup/` |
| Amount | Rupees, by the examples | **Paisa**, minimum Rs 10 |
| Security | HMAC-SHA256 | Secret key header; no request signature |
| Webhook | None documented | None documented |
| Session | 5 minutes after login | 60 minutes by default |
| Refund API | None found; treat as manual | Full and partial |
| Success value | `COMPLETE` | `Completed` only |

Details to get right:

- The rupee and paisa difference is a 100-times error if missed. Each adapter converts from one internal unit and has a test for it.
- eSewa returns amounts such as `"1,000.0"`, with a comma.
- Khalti returns HTTP 400 when looking up an expired or cancelled payment. That is an answer, not an outage.
- Khalti's refund page says paisa but shows `50.00`. Confirm in the sandbox before using it.

Sources: [eSewa](https://developer.esewa.com.np/pages/Epay), [Khalti payments](https://docs.khalti.com/khalti-epayment/), [Khalti refunds](https://docs.khalti.com/api/refund/)

## Rules

1. **The browser never confirms a payment.** A redirect only prompts the server to ask the gateway.
2. **Neither launch gateway documents a webhook.** If a customer pays and closes the page, nothing tells us. A worker therefore checks every open payment on a schedule until it is final.
3. Status, amount and currency must all match. A mismatch goes to staff review and is never fulfilled.
4. Confirming payment and queuing fulfilment happen in one database transaction.
5. A customer who pays twice gets one eSIM. The second payment is flagged for refund.
6. Money that arrives after an order was cancelled goes to review: fulfil if still possible, otherwise refund.
7. Every gateway is off by default, and shown only when it is configured, tested and enabled for that currency.

## Manual bank transfer

1. The customer sees account details and a unique payment reference.
2. They submit the bank's transaction number and a proof image.
3. Finance checks the **bank statement**, not the image, then approves or rejects with a reason.
4. Approval queues fulfilment. All steps are audited.

The page says plainly that delivery waits for a person to check the transfer, and gives checking hours. The exchange-rate quote is honoured for a set time (proposed: 24 hours).

## Refunds

A customer refund and a supplier refund are **separate records**. Airalo may refuse a refund that SIMrayu grants, and pays in credit rather than cash. Where a gateway has no refund API, Finance refunds in the gateway's portal and records the reference.

## Daily reconciliation

Compare gateway settlements with our payments, and our supplier orders with Airalo's. Report four cases: paid but no eSIM, eSIM but no payment, amount mismatch, and unknown transaction.
