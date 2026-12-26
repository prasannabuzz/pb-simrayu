# 9. Blockers, decisions and roadmap

## Resolve before taking real money

### 1. Telecom authority permission

- In February 2025 the Nepal Telecommunications Authority (NTA) [reportedly made a No Objection Certificate mandatory](https://www.nepalitelecom.com/nta-permission-mandatory-to-sell-foreign-sim-recharge-cards-in-nepal) for selling foreign SIM and recharge cards. The report does not mention eSIMs, and we have not found the original notice.
- However, [Visa Compass's terms](https://esim.visacompassnepal.com/terms) cite its NTA certificate for **"SIM/eSIM"** sales and say a clause **bans use inside Nepal**.

If the same terms applied to SIMrayu:

- a certificate would be needed before launch;
- **SIMrayu Nepal** and **SIMrayu Trek**, both about connectivity inside Nepal, might not be allowed with foreign eSIMs;
- checkout might have to collect travel documents, which changes the design, privacy duties and conversion.

**Action:** get a written NTA position covering eSIMs, use inside Nepal, top-ups and documents. Ask whether eYatra already holds a certificate.

### 2. Margin with Airalo

Airalo's documentation calls its retail price the minimum you can sell at. Profit is therefore the gap between that and your wholesale price, less gateway fees, exchange cost and tax.

**Action:** compare real wholesale prices for the top 20 destinations before confirming the business model.

### 3. Paying Airalo in dollars

Foreign payments follow Nepal Rastra Bank limits and paperwork. **Action:** ask your bank how prepaid wholesale credit is classified and what documents it needs.

### 4. Tax and legal

Counsel should confirm: VAT treatment (standard rate 13%), E-Commerce Act 2081 registration and disclosures, refund duties, privacy consent (including offers by email), and storing customer data abroad.

*This document flags questions. It is not legal advice.*

## Other external dependencies

| Item | Needed for | Owner |
|---|---|---|
| Airalo **sandbox** credentials | Finishing Phase 4. The code is ready ([document 5](05-suppliers-and-airalo.md#connect-the-sandbox)) | Business |
| Separate, permanent sandbox account | Before production switch | Business |
| Khalti and eSewa **sandbox** accounts, then merchant accounts | Finishing Phase 5. The code is ready ([document 11](11-backend.md#payments)) | Business |
| A company in a country Stripe supports | Cards through Stripe. The code is ready | Business |
| Bank card gateway (NIC Asia, Himalayan) | International cards | Business |
| ConnectIPS merchant ID, certificate and guide; Fonepay specification | Phase 5 | Bank or provider |
| simrayu.com registration | Staging and email | Business |
| Trademark check for SIMrayu | Launch | Counsel |
| Domain records (SPF, DKIM) for Mailjet, the email provider | Launch. Sending works ([document 11](11-backend.md#email)) | Business |
| Company-owned Facebook Page, Instagram professional account and TikTok business account | Leads from social media ([document 15](15-leads.md#you-can-start-now)) | Business |
| Meta business verification and developer app | Leads from Facebook, Instagram and WhatsApp | Business and developer |
| A phone number for WhatsApp Business | WhatsApp leads and support | Business |
| TikTok's answer on message access for a business in Nepal | TikTok leads. Until then staff add them by hand | Business |
| Hosting choice | Staging | Joint |

Do not send credentials in chat or email. They go straight into the secrets manager.

## Business decisions

| Decision | Our proposal |
|---|---|
| Who is the merchant: a new company or an existing one? | None; it affects every contract |
| Default markup and minimum margin | Decide after seeing wholesale prices |
| Prices shown with or without VAT | Final price including tax |
| Exchange-rate buffer | 2% |
| Refund promise | No wider than Airalo's: 30 days, no data used. Always refund if we fail to deliver |
| Nepali language at launch | English first, structure ready for Nepali |
| Testimonials | Real reviews only. The section stays hidden until three are published |
| eYatra customers | Do not import without their consent |
| Leads: who answers, how fast, which channel first, how long to keep them | See [document 15](15-leads.md#decisions-for-the-business) |

## Roadmap

| Phase | Delivers | Done when |
|---|---|---|
| **1. Architecture** | These documents | You approve them |
| **2. UI prototype** | All three applications with labelled mock data | Every page works on phone and desktop, and you approve |
| **3. Core backend** | Login, catalogue, pricing, orders, CMS and Operations APIs | A mock purchase passes every failure test |
| **4. Airalo sandbox** | Sync, orders, usage, top-up, refund | A sandbox purchase works end to end |
| **5. Payments** | Khalti, eSewa, bank transfer, then others | Sandbox payments reconcile exactly |
| **6. Operations and CMS** | Reports, marketing, publishing | Staff run a trial day without developers |
| **7. Quality and staging** | Security, load, recovery and accessibility tests | No open critical issues; restore proven |
| **8. Launch** | Production accounts, policies, training | Blockers 1 to 4 closed in writing |

Phases 2 and 3 need nothing external. Phases 4 and 5 need credentials, so apply for those now.

**Leads** are a separate track, L1 to L5, in [document 15](15-leads.md#phases). L1 needs nothing external. L2 to L4 need hosting and each company's approval. None of them holds up the launch.

## Phase 2 pages

- **Customer site:** home, destinations (country, regional, global), destination page, comparison, package page, device checker, checkout, payment result, order tracking, eSIM and QR page, top-up, account, sign-in and recovery, help centre, installation guides, contact, about, blog, policies.
- **Operations:** dashboard, orders and detail, fulfilment queue, suppliers, catalogue, pricing and rates, customers, payments, bank-transfer review, refunds, promotions, support, reports, staff and roles, audit log.
- **CMS:** content list, editor with preview, homepage builder, destinations, blog, FAQs, testimonials, media, SEO, schedule, revisions.

## Testing approach

| Level | Covers |
|---|---|
| Unit | Pricing, rounding, currency units, signatures, permissions |
| Contract | One shared suite run against every supplier and gateway adapter |
| Integration | Real PostgreSQL and Redis, webhooks, concurrent duplicates |
| End to end | Full purchase, refund, top-up and publishing |
| Failure | Every row of the scenario table in [user flows](08-user-flows.md) |
| Security | Access between customers, role limits, forged callbacks |
