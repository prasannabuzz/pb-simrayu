# Interactive diagrams (Archify)

Open any file in a browser; they work offline. In each set, start with the architecture: its boxes open the detailed diagrams.

## Web and platform

| Diagram | Shows |
|---|---|
| [System architecture](web/system-architecture.html) | All applications, data stores and outside services |
| [Customer purchase journey](web/purchase-journey.html) | What the customer sees, including problems |
| [What happens behind a purchase](web/purchase-sequence.html) | Messages between systems, in order |
| [Ordering from Airalo without duplicates](web/airalo-order-safety.html) | Handling timeouts and rejections |
| [Payment status](web/payment-states.html) | Every payment state and change |
| [Supplier fulfilment status](web/fulfilment-states.html) | From paid to eSIM received |
| [Customer delivery status](web/delivery-states.html) | Email and order-page delivery |
| [Content publishing](web/publishing-states.html) | CMS workflow |
| [Whole application database](web/erd-whole-application.html) | All 51 tables that are built, with every column and foreign key. The four schemas below are the design by area, and include tables not built yet |
| [Catalogue and pricing schema](web/erd-catalogue.html) | Suppliers, packages, prices |
| [Orders, payments and eSIMs schema](web/erd-orders.html) | Orders through to eSIMs |
| [Staff, content and platform schema](web/erd-platform.html) | Access, CMS, testimonials, feedback, jobs |
| [Marketing, finance and messages schema](web/erd-marketing-finance.html) | Campaigns, settlements, notifications |

## Leads

These show the [plan](../15-leads.md). Nothing here is built yet.

| Diagram | Shows |
|---|---|
| [How an enquiry becomes a lead](web/leads-flow.html) | From the website, social media or staff to the answer |
| [The life of a lead](web/lead-states.html) | Every status, and how a lead ends |
| [Leads schema](web/erd-leads.html) | Four new tables and their links to orders, tickets and staff |

## Mobile app

These show the [specification](../13-mobile-architecture.md). Phases M1 to M3 are built. Returning to the app after paying, managing eSIMs and push messages come later.

| Diagram | Shows |
|---|---|
| [App architecture](mobile/app-architecture.html) | The app, the existing backend and outside services |
| [Screens](mobile/screen-map.html) | Five tabs and how screens connect |
| [Buying in the app](mobile/buying-journey.html) | From choosing a plan to the install guide, including problems |
| [Paying](mobile/payment-sequence.html) | Payment sheet, return to the app and server check |
| [Signing in](mobile/sign-in-sequence.html) | Token, secure storage and renewal |
| [Guest orders](mobile/guest-orders.html) | Opening an order without an account, and joining one later |
| [Installing an eSIM](mobile/install-journey.html) | Three ways to install, and help |
| [eSIM status](mobile/esim-states.html) | Every status the app shows, and who decides it |
| [Data left and top-up](mobile/top-up-sequence.html) | Checking data and adding more |
| [Push messages](mobile/push-sequence.html) | Turning on, sending, opening, signing out |
| [Where the app keeps data](mobile/private-data.html) | Private and public data, and when each is removed |
| [Database additions](mobile/erd-app-additions.html) | What M3 added, and what is still proposed |

## Sources

The editable sources are in [web/src](web/src) and [mobile/src](mobile/src). Simple image copies are in [diagrams/web](../diagrams/web) and [diagrams/mobile](../diagrams/mobile). The written design is in the [documents](../../README.md); if a diagram and a document disagree, the document wins.
