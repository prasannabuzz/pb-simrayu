# 3. System architecture

## Shape of the system

Three separately deployed frontends share one backend. The backend is a **modular monolith**: one codebase, run as two processes (API and worker).

```mermaid
flowchart TB
  subgraph Users
    C[Customers]
    S[Operations staff]
    E[Content editors]
  end
  subgraph Frontends
    W["Customer website<br/>simrayu.com"]
    O["Operations portal<br/>ops.simrayu.com"]
    M["CMS<br/>cms.simrayu.com"]
  end
  subgraph Backend["Backend: one codebase"]
    A["API process<br/>NestJS REST"]
    K["Worker process<br/>jobs and schedules"]
  end
  subgraph Data
    P[(PostgreSQL)]
    R[(Redis)]
    B[(Object storage)]
  end
  subgraph External["External services, behind adapters"]
    AIR[Airalo]
    PAY[Payment gateways]
    FX[Nepal Rastra Bank rates]
    MSG[Email and WhatsApp]
    SOC["Facebook, Instagram, WhatsApp, TikTok<br/>planned: customer enquiries"]
  end
  C --> W
  S --> O
  E --> M
  W --> A
  O --> A
  M --> A
  A --> P
  A --> R
  A --> B
  K --> P
  K --> R
  K --> AIR
  K --> FX
  K --> MSG
  A --> PAY
  K --> PAY
  PAY -. callbacks .-> A
  AIR -. webhooks .-> A
  SOC -. "planned: messages" .-> A
  K -. "planned: answers" .-> SOC
```

The API never waits on a supplier while a customer's page loads. There are two exceptions: starting or verifying a payment, which needs an immediate answer, and data usage, which asks the supplier at most once every 20 minutes.

**Planned, not built:** messages from Facebook, Instagram, WhatsApp and TikTok will also reach the API as webhooks and become leads in Operations. The worker sends the answers. How it works is in [document 15](15-leads.md#how-it-works).

## Repository layout

```text
apps/
  web/         Customer website (Next.js)
  ops/         Operations portal (Next.js)
  cms/         CMS (Next.js)
  api/         NestJS: API and worker, with the Prisma schema and migrations
preview/       The website designs (in web/), the earlier Operations and CMS, and their index (kept for reference)
packages/
  kit/         The chosen look: parts shared by the website, Operations and CMS
  ui/          Basic components, also used by the preview designs
  tokens/      Brand tokens
  mock-data/   Sample data for the prototype and the mock supplier
brand/         Official logos and tokens; logos of the colour trials are in trials/
docs/
```

## Decisions

| # | Decision | Why |
|---|---|---|
| 1 | TypeScript monorepo (npm workspaces) | One type definition flows from database to screen |
| 2 | Next.js for all three frontends | Server-rendered destination pages for search engines; one skill set |
| 3 | NestJS modular monolith | Clear module boundaries without the cost of microservices |
| 4 | PostgreSQL and Prisma | Transactions and constraints protect money and orders |
| 5 | Redis with BullMQ for jobs | Retries, backoff, schedules and rate limits |
| 6 | **Outbox table** in PostgreSQL | A job cannot be lost if Redis fails just after payment |
| 7 | PostgreSQL search at launch | About 200 destinations and a few thousand packages do not need a search engine |
| 8 | CMS built on our own API | Meets the workflow and separation rules; a third-party CMS would add a second login and database |
| 9 | Fresh build, no eYatra code | It is WordPress with a static file. Nothing suits reuse beyond content and package choices |

## Backend modules

| Group | Modules |
|---|---|
| Identity | Customer auth, staff auth, roles, audit log |
| Catalogue | Destinations, packages, devices, supplier sync |
| Commerce | Pricing, currency, quotes, orders, promotions |
| Money | Payments, refunds, reconciliation, finance reports |
| Connectivity | Suppliers, fulfilment, eSIMs, usage, top-ups |
| Engagement | Notifications, support, CMS, media |
| Engagement, planned | Leads and message channels ([document 15](15-leads.md)) |
| Platform | Webhooks, jobs, health, monitoring |

In code these are folders in one NestJS module. They call each other's services. The CMS module has no access to order, payment or supplier-inventory services.

## Security

- **Separate identities.** Customers and staff use different tables, sessions and cookies. Staff need two-factor authentication.
- **Sessions:** secure, HTTP-only, same-site cookies stored server-side, so they can be revoked. Passwords use Argon2id.
- **Permissions** are checked in the API. Hiding a button is not a control.
- **Guest access** uses a long random link plus an emailed code before showing a QR code.
- **Secrets** live in a secrets manager. Supplier credentials entered in Operations are encrypted and can be replaced but never read back.
- **Cards** are only ever entered on the bank's hosted page.
- **Uploads** (bank-transfer proofs) are type-checked, size-limited, private, and opened through short-lived links.
- **Standard protections:** input validation, rate limits, CSRF tokens, content security policy, dependency scanning.
- **Backups:** daily plus point-in-time recovery, with a restore test before launch.

## Default roles

| Role | Orders | Refunds | Suppliers | Pricing | Finance | Marketing | Content | Users |
|---|---|---|---|---|---|---|---|---|
| Super Administrator | Full | Approve | Full | Full | Full | Full | Full | Full |
| Operations Manager | Full | Approve | Manage | Edit | View | View | View | |
| Operations Staff | Edit | Request | View | | | | | |
| Finance Manager | View | Approve | Costs | Edit | Full | | | |
| Finance Staff | View | Request | Costs | View | Edit | | | |
| Customer Support | View, resend | Request | | | | | | |
| Marketing Manager | | | | Promotions, friend codes | | Full, with customer groups | Edit | |
| Content Manager | | | | | | Banners | Publish | |

Permissions are configurable. One rule is fixed: nobody approves a refund or manual payment that they requested themselves.

Planned: two permissions for leads, `leads.view` and `leads.edit` ([who gets them](15-leads.md#roles)).

## Environments

| | Local | Staging | Production |
|---|---|---|---|
| Supplier | Mock | Airalo sandbox | Airalo production |
| Payments | Mock | Gateway sandboxes | Live merchant accounts |
| Data | Seeded | Seeded | Real |
| Label on every screen | MOCK | SANDBOX | none |

## Monitoring

Structured logs carry one ID from the customer's click to the supplier call. Alerts that wake someone: paid but unfulfilled for over 10 minutes, an order in `unknown`, low supplier credit, failed catalogue sync, a payment mismatch, and stale exchange rates.

Hosting is not chosen yet. The design needs only containers, PostgreSQL, Redis and S3-compatible storage. Choose a region near Nepal after counsel answers the data-location question.
