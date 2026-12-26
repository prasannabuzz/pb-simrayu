# Progress checklist

Updated 26 December 2026.

## Phase 1: discovery and architecture

- [x] Brand guidelines read; logos and tokens saved
- [x] eYatra site studied (public pages)
- [x] Competitors studied, except Saily (blocked) and script-loaded prices
- [x] Airalo Partner API v2 documentation reviewed
- [x] Payment gateway eligibility researched
- [x] Application boundaries, supplier, payment and pricing design
- [x] Database ERD, system and user-flow diagrams (interactive versions in [archify](archify/README.md))
- [x] Blockers identified
- [x] Approval from the business (22 December 2026)

## Phase 2: UI prototype

- [x] Shared design system from the brand guide
- [x] Sample catalogue, price calculation and order states, with tests
- [x] Customer website, all planned pages
- [x] Operations portal, all planned pages
- [x] CMS, all planned pages
- [x] Checked at phone and desktop size: script errors, sideways scrolling, automated accessibility, links
- [x] Second website design (Concept B) and an index page to compare both
- [x] Third website design (Concept C), added to the index page
- [x] Fourth website design (Concept D), added to the index page
- [x] Fifth and sixth website designs (Concepts E and F), added to the index page
- [x] Seventh and eighth website designs (Concepts G and H), laid out like airalo.com and Visa Compass, added to the index page
- [x] Ninth website design (Concept I), a mix of A, B and G, added to the index page
- [x] Tenth website design (Concept J), Concept I with a light top, Concept G's background and Concept A's phone check, added to the index page
- [x] Concept J: dropdowns designed for SIMrayu in place of the browser's
- [x] 26 destination photos in Concept D, with credits on its About page
- [x] Concepts B, D, G, H, I and J copied to Figma, one file each (document 10, "Figma copy")
- [x] Concept J's Figma file updated with the new forms, the new password page and the scrolling menu
- [ ] Commercial use of landmarks and people in some Concept D photos checked before launch (document 10)
- [x] Concept J: Sign out moved to the header, on the website and in Figma
- [x] Concept J: the top bar's Locations list shows two columns, on the website and in Figma
- [x] All ten designs and their index moved to the `preview` folder; Concept J copied to `apps/web` as the website
- [x] Operations and CMS redesigned to match the website; the earlier versions kept in `preview`
- [x] New Operations and CMS design copied to Figma, one file each (document 10, "Figma copy")
- [x] 247 journeys clicked through automatically
- [ ] Tested on real phones, in Safari, and with a screen reader
- [x] **Website design chosen: Concept J** (23 December 2026)
- [x] Approval from the business (23 December 2026, by asking to start Phase 3)

## Phase 3: core backend

Details in [document 11](11-backend.md).

- [x] Git started: `main` holds Phases 1 and 2
- [x] Database, migrations and sample data
- [x] Customer and staff sign-in, two-factor for staff, roles, audit log
- [x] Catalogue, mock supplier, sync, pricing and exchange rates
- [x] Quotes, orders, mock payments, bank transfers, refunds
- [x] Fulfilment worker, delivery, top-ups, usage
- [x] Operations and CMS APIs, API documentation
- [x] **A mock purchase passes every failure test** (85 tests)
- [x] Customer website connected to the API: 40 journeys and 76 page views checked in a browser
- [x] Approval from the business (24 December 2026)

## Phase 4: Airalo and email

Details in documents [5](05-suppliers-and-airalo.md) and [11](11-backend.md).

- [x] Airalo connection: catalogue, orders, installation, usage, top-ups, credit, refund requests, webhooks
- [x] Protection against production credentials labelled as sandbox
- [x] Designed emails, and sending through any SMTP provider
- [x] Low-data email, low-credit alert, matching countries in one step
- [x] A purchase and top-up work end to end against a pretend Airalo (117 backend tests)
- [ ] Sandbox credentials received, and `npm run airalo -w @simrayu/api -- check` passes
- [ ] **A purchase in Airalo's real sandbox works end to end**
- [x] Email provider chosen (Mailjet), and a real email received
- [ ] Approval from the business

## Phase 6: Operations and CMS

Started before Phase 5. Details in documents [11](11-backend.md) and [12](12-staff-guide.md).

- [x] Operations on the real backend, with staff sign-in, two-factor and roles
- [x] New screens: settings, matching countries, adding plans, supplier credit and refunds
- [x] Reports with CSV export
- [x] Support tickets, and a contact form that really sends
- [x] CMS on the real backend: drafts, review, scheduling, past versions, lawyer's approval for policies
- [x] Website blog, questions, policies, About, install fixes and homepage come from the CMS
- [x] 133 backend tests, 28 staff journeys and 43 website journeys pass
- [x] Friend codes: a discount for the friend, and a thank-you after the refund time
- [x] Customer groups, and a yes or no to offers by email
- [x] Staff guide
- [ ] Friend-code discounts and limits decided by the business
- [ ] **Trial day: staff work without developers** (checklist in document 12)
- [ ] Approval from the business

Left out: sending campaigns (needs an email provider); testimonials (no real reviews yet); the media library (needs file storage).

## Phase 5: payments

Details in documents [6](06-payments.md) and [11](11-backend.md#payments).

- [x] Khalti, eSewa and Stripe connected in code, each off until staff switch it on
- [x] Late money is found, and unclear payments go to a person
- [x] Refunds through Khalti (full) and Stripe. The rest go to Finance by hand
- [x] Compare a company's statement with our payments
- [x] Works end to end against pretend companies: 173 backend tests, 49 website journeys, 29 staff journeys
- [ ] Khalti sandbox key received, and `npm run payments -w @simrayu/api -- check khalti --refund` passes
- [ ] eSewa's test server reached, and `npm run payments -w @simrayu/api -- check esewa --wait` passes
- [ ] **Sandbox payments reconcile exactly**
- [ ] ConnectIPS and Fonepay: specification, merchant account, then code
- [ ] Decide if a company abroad will own a Stripe account
- [ ] Approval from the business

## Later phases

- [ ] Phase 7: quality and staging
  - [x] A safe way to create the first administrator on a new server ([document 11](11-backend.md#the-first-administrator))
  - [x] Automatic test runs written for GitHub
  - [ ] First run on GitHub passes
- [ ] Phase 8: launch

## Mobile app

Details in documents [13](13-mobile-architecture.md) and [14](14-mobile-design.md). The phases are numbered M1 to M8.

- [x] M1: brand guide, website, API and database studied; missing API parts listed
- [x] M1: architecture, screen flows and design system written
- [x] M1: twelve app diagrams, interactive and as images ([list](archify/README.md#mobile-app))
- [x] M1: approved on 26 December 2026
- [x] M2: app set up in `apps/mobile`, with one React proven
- [x] M2: rules and wording shared with the website in `packages/shop`
- [x] M2: all screens, with labelled sample data
- [x] M2: tried in the iPhone simulator, also as a guest, without a connection and with very large text
- [x] M2: 31 app tests, and a separate GitHub job
- [x] M2: tried in the Android emulator: buying, installing, keyboard, Back button, very large text
- [x] M2: look approved on 26 December 2026
- [x] M3: additions 1 to 7, 12 and 14 to 17 built in the API, with tests
- [x] M3: delete-account page on the website; app banners in the CMS; oldest app version and notices in Operations
- [x] M3: app asks the real API, and its sample data is gone; 36 app tests
- [x] M3: tried by hand in the iPhone simulator: an order from the website appears in the app, and the other way round
- [x] M3: the same tried in the Android emulator, also as a guest. The payment page was finished in a browser on the computer, because Chrome there had not been set up
- [x] M3: approved on 26 December 2026
- [ ] M4: payments
- [ ] M5: installing and managing eSIMs
- [ ] M6: push messages and support
- [ ] M7: quality
- [ ] M8: stores

## Integration status

| Integration | Status |
|---|---|
| Airalo | Built and tested against a pretend Airalo. No credentials yet. Not connected |
| Khalti, eSewa | Built and tested against pretend ones. No sandbox payment yet. Not connected |
| Stripe | Built and tested against a pretend one. Nepal is not on its country list |
| ConnectIPS, Fonepay, bank cards | Specification needed |
| Link, PayPal | Not available to a Nepal merchant, as far as we found |
| Nepal Rastra Bank rates | Integrated and tested. Local work uses a fixed rate |
| Email | Mailjet connected on the development computer, and a test email received. The domain records (SPF, DKIM) are needed before launch |
| WhatsApp | Not started |

## Deliverables (specification section 15)

| Deliverable | Phase | Status |
|---|---|---|
| Architecture diagrams, ERD | 1 | Done |
| Customer site, Operations, CMS | 2, 3, 6 | Built, on the real backend |
| Backend APIs, database, accounts, pricing, API docs | 3 | Built. Runs with a mock supplier and mock payments |
| Airalo and supplier layer, delivery, email | 4 | Built. Not yet used with a real Airalo account or email provider |
| Payment framework | 5 | Built, with Khalti, eSewa, Stripe and bank transfer. Not yet used with a real sandbox |
| Reporting, staff documentation | 6 | Built. Waiting for the trial day |
| Automated tests | 3 to 7 | Prototype checks and backend tests written |
| Environment, deployment and staging | 3 to 7 | Not started |
| Production guide | 8 | Not started |
