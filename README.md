# SIMrayu

A multi-supplier eSIM marketplace from Nepal: customer website, Operations portal and CMS on one backend.

**Status:** Phase 1 (architecture) is approved. The Phase 2 prototype is approved. The Phase 3 backend is approved. It is built and tested with a mock supplier and mock payments, and the website uses it. Phase 4 (Airalo and email) is built and tested against a pretend Airalo; it waits for sandbox credentials and an email provider. Phase 6 is built: Operations and the CMS use the same backend, and the website's text comes from the CMS. It waits for a trial day by staff. The website is built from design Concept J and needs the backend running: see [document 11](docs/11-backend.md), then run `npm run dev:web` and open http://localhost:3000. Operations and the CMS share its look. All ten designs, and the earlier Operations and CMS, are in the `preview` folder: run `npm run preview` and open http://localhost:3003. No real supplier or payment is connected.

| Document | Contents |
|---|---|
| [1. Brand and design](docs/01-brand-and-design.md) | Brand rules, accessible colours, gaps |
| [2. Research](docs/02-research.md) | eYatra, competitors, price position |
| [3. Architecture](docs/03-architecture.md) | System, modules, security, roles |
| [4. Database](docs/04-database.md) | ERD and safety constraints |
| [5. Suppliers and Airalo](docs/05-suppliers-and-airalo.md) | Supplier interface, API findings |
| [6. Payments](docs/06-payments.md) | What is available in Nepal, gateway design |
| [7. Pricing and currency](docs/07-pricing-and-currency.md) | Calculation order, exchange rates |
| [8. User flows](docs/08-user-flows.md) | Journeys, order states, failures |
| [9. Blockers and roadmap](docs/09-blockers-and-roadmap.md) | **Start here:** launch risks and decisions |
| [10. Prototype](docs/10-prototype.md) | How to run it, what is sample data |
| [11. Backend](docs/11-backend.md) | How to run and test it, its rules, what is missing |
| [12. Staff guide](docs/12-staff-guide.md) | How staff use Operations and the CMS, and the trial-day checklist |
| [13. Mobile architecture](docs/13-mobile-architecture.md) | The iPhone and Android app: how it uses the backend, what the API is missing, phases |
| [14. Mobile design](docs/14-mobile-design.md) | The app's screens, movement between them, and design system |
| [15. Leads](docs/15-leads.md) | Plan, not built: enquiries from the website and social media in Operations |
| [Progress](docs/PROGRESS.md) | Checklist |

**Interactive diagrams:** [docs/archify](docs/archify/README.md). The documents also contain simpler Mermaid versions, with image copies in [docs/diagrams](docs/diagrams). Both folders are split into `web` and `mobile`.
