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
4. Do not show Link or PayPal anywhere. The Stripe connection is built, but stays off unless a company in a listed country owns the account.

## What is built

Khalti, eSewa, cards through Stripe, and bank transfer. The code is in `apps/api/src/payments`, and the contract every company follows is in `gateway.ts`. How to switch them on is in [document 11](11-backend.md#payments).

**Nothing has been tested with a real sandbox yet.** The tests use a stand-in that copies the documented answers.

| | eSewa ePay v2 | Khalti KPG-2 | Stripe Checkout |
|---|---|---|---|
| Start | Signed form | `POST /epayment/initiate/` | `POST /v1/checkout/sessions` |
| Confirm | Status address | `POST /epayment/lookup/` | `GET /v1/checkout/sessions/{id}` |
| Amount | Rupees | **Paisa**, at least Rs 10 | Paisa or cents |
| Sends us news | No | No | Yes, signed |
| Page stays open | We allow 30 minutes | What Khalti says, 60 by default | 31 minutes |
| Refund | By hand, in the portal | Full by itself. Part refunds by hand | Full and part |
| Fee known | No | Yes | Yes |
| Paid means | `COMPLETE` | `Completed` | `payment_status` is `paid` |

### Where the facts come from

| Company | Evidence |
|---|---|
| Khalti | [Payment](https://docs.khalti.com/khalti-epayment/) and [refund](https://docs.khalti.com/api/refund/) pages, read on 24 December 2026 |
| Stripe | Official documentation, read on 24 December 2026 |
| eSewa | **Its developer site refused our connections.** Built from several public integrations that agree. The signature was checked against a published real answer, and the live status address answered as expected |
| ConnectIPS | Not built. [Its documentation](https://doc.connectips.com/docs/category/3-connectips-gateway) blocked us, and it needs a merchant ID and certificate from NCHL |

### To confirm in the sandboxes

- **eSewa:** that `rc-epay.esewa.com.np` answers status checks, as [the payment instructions](PAYMENT-INSTRUCTION.md) say (we could not reach it on 24 December 2026); the form is accepted; a price with paisa works; what the status says after a customer cancels.
- **Khalti:** that `dev.khalti.com` answers (on 24 December 2026 its sandbox addresses timed out from our computer, while `khalti.com` opened). Then whether a part refund is in paisa or rupees. Its page says paisa and shows `50.00`. Until this is known, Finance sends part refunds by hand. A payment made through a bank may need the payer's Khalti number to refund.
- **Stripe:** whether the account may charge in NPR. We could not read its currency table. **Nepal is not on [Stripe's country list](https://stripe.com/global),** so it needs a company in a listed country. Leave it off until then.

## Rules

1. **The browser never confirms a payment.** A redirect only prompts the server to ask the gateway.
2. **Khalti and eSewa document no webhook.** If a customer pays and closes the page, nothing tells us. A worker therefore checks every open payment on a schedule until it is final, and twice more after that (2 and 24 hours), in case someone paid late.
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

Under **Compare statements** in Operations, Finance chooses the company's CSV statement and the days. The page names each payment that:

- has a different amount;
- is on the statement, but we never recorded the money;
- is on the statement, but is not ours;
- is ours, but not on the statement;
- was paid, but has no eSIM yet;
- has an eSIM, but no payment.

It changes nothing, and each run is in the audit log. No company's statement format has been seen yet, so staff choose the columns. Comparing supplier orders with Airalo's is not built.
