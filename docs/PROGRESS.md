# Progress checklist

Updated 23 December 2026.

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
- [x] 235 journeys clicked through automatically
- [ ] Tested on real phones, in Safari, and with a screen reader
- [x] **Website design chosen: Concept J** (23 December 2026)
- [ ] **Approval from the business**

## Later phases

- [ ] Phase 3: core backend
- [ ] Phase 4: Airalo sandbox
- [ ] Phase 5: payments
- [ ] Phase 6: Operations and CMS
- [ ] Phase 7: quality and staging
- [ ] Phase 8: launch

## Integration status

| Integration | Status |
|---|---|
| Airalo | Designed. No credentials. Not connected |
| Khalti, eSewa | Designed. No merchant account. Not connected |
| ConnectIPS, Fonepay, bank cards | Specification needed |
| Stripe, Link, PayPal | Not available to a Nepal merchant, as far as we found |
| Nepal Rastra Bank rates | Public API tested once. Not integrated |
| Email, WhatsApp | Provider not chosen |

## Deliverables (specification section 15)

| Deliverable | Phase | Status |
|---|---|---|
| Architecture diagrams, ERD | 1 | Done |
| Customer site, Operations, CMS | 2, 3, 6 | Prototype built with sample data |
| Backend APIs, database, accounts, pricing, API docs | 3 | Designed |
| Airalo and supplier layer, delivery, email | 4 | Designed |
| Payment framework | 5 | Designed |
| Reporting, staff documentation | 6 | Not started |
| Automated tests | 3 to 7 | Prototype checks written |
| Environment, deployment and staging | 3 to 7 | Not started |
| Production guide | 8 | Not started |
