# 11. Backend (Phases 3, 4 and 6)

One codebase in `apps/api`, run as two processes: the **API** and the **worker**. It starts with a **mock supplier and a mock payment**, so no real eSIM is bought and no money moves. Airalo and real email are built, and join when their settings are added.

## Run it

You need Docker Desktop and Node 22 or newer.

```bash
npm install
npm run services     # PostgreSQL on port 5433, Redis on port 6380
npm run setup:api    # builds, creates the tables, loads sample data
npm run dev:api      # API and worker, http://localhost:4000
```

- API documentation: http://localhost:4000/docs (local only). The same description is saved in `apps/api/openapi.json`; refresh it with `npm run docs -w @simrayu/api`.
- Demo staff accounts and their password are in `apps/api/src/seed-data.ts`. They are created only when `APP_ENV` is `local` or `test`.
- To use the website with it, also run `npm run dev:web` and open http://localhost:3000.
- Emails are not sent until an email provider is set up. Read them in the test inbox: http://localhost:4000/v1/mock/inbox, also linked at the top of the website.
- Settings are listed in `apps/api/.env.example`. Local work needs none of them.

## Test it

```bash
npm run test:api
```

This takes about 15 seconds. It uses its own `simrayu_test_*` databases, never the local one. It also fails if the Prisma schema and the migrations disagree, which TypeScript does not notice.

| Failure (document 8) | Tested by |
|---|---|
| Paid, supplier unavailable | Two tests: it recovers, and it stays down |
| Payment confirmation delayed | Customer closes the page; gateway stops answering |
| Duplicate callback | Ten callbacks at once give one eSIM |
| Duplicate order click | A double click makes one order |
| Supplier rejects | Out of stock; no credit |
| Supplier answers later | Webhook, sent twice; lost webhook |
| Installation details incomplete | Customer waits until they arrive |
| Email fails | Staff are told; QR code still on the website |
| Refund after delivery | Staff see age and data used; partial and full refunds |
| Supplier unreachable for a long time | We keep asking, and never order twice |
| Plan disappears after payment | Plan hidden, order refunded |
| Rate changes in checkout | Price held for 15 minutes |

Also tested: timeouts where the eSIM was or was not made, a worker that stops half way, paying twice, wrong amounts, late money, access to other people's orders, staff roles, and shutdown while a job is running.

The Airalo tests talk to a pretend Airalo over HTTP (`src/tests/fake-airalo.ts`). It copies the shapes in Airalo's documentation, so it proves our code, not theirs.

## Airalo

Setup is in [document 5](05-suppliers-and-airalo.md#connect-the-sandbox). What runs by itself:

- **Every hour:** the catalogue sync, and a look at the credit left. Below USD 50, staff get one alert a day. Change the limit with the `suppliers` setting. Sandbox credit raises no alert.
- **Low data:** when Airalo says data or time is running out, the customer gets an email with a link to add more.
- **Top-ups:** Airalo is asked which ones fit that exact eSIM.
- **Missing credentials:** plans from that supplier cannot be bought, and paid orders wait.

**Getting money back from Airalo** is separate from refunding the customer. Staff who may approve refunds ask for it on the order. We refuse first if the eSIM was used, was topped up, or is older than 30 days, because Airalo can restrict accounts for bad requests. Airalo decides by email, and staff record the answer.

## Email

Any provider that offers SMTP works. Set these in `apps/api/.env` or the secrets manager:

| Setting | Meaning |
|---|---|
| `SMTP_URL` | The provider's address with the user name and password |
| `EMAIL_FROM` | `SIMrayu <orders@your-domain>`. The domain must be verified with the provider |
| `EMAIL_ONLY_TO` | Who may receive real email outside production. Required there |

Locally, email to anyone else stays in the test inbox. On staging it fails and staff are told. The wording is in `src/notify/templates.ts`: each message has a text and a designed version. QR codes are never put in an email.

## The website

`apps/web` takes places, plans, prices, phones, orders and accounts from this API. It holds no sample data. Its blog, questions, policies, About page, install fixes and homepage come from the CMS.

- **Pages load their plans on the server** and keep them for a minute. Quotes, orders and sign-in go from the browser straight to the API.
- **The price charged always comes from a quote.** The website never works out a price.
- **Guests:** the browser that placed an order can open it for a day. After that they use "Find my order": an emailed link shows progress, and a 6-digit code shows the QR code for 30 minutes.
- **Paying:** the only ways to pay are a test payment and a test bank transfer. Khalti and eSewa appear by themselves once their connections exist.
- **If the API is down,** help, blog and about pages show the words built into the website (`lib/content.ts`). Policy pages open and say the policy can't be loaded, so a draft never stands in for approved text.
- **Settings:** `apps/web/.env.example`. The website must run on the address in the API's `WEB_ORIGIN`.

Check it in a browser, after `npm run build`:

```bash
npm run check:flows -- site
npm run check:pages -- web
```

Each check starts its own API and worker with its own `simrayu_check_*` database, and removes it afterwards.

## Operations and CMS

`apps/ops` and `apps/cms` hold no sample data either. How to use them is in the [staff guide](12-staff-guide.md).

- **To run them:** `npm run dev:ops` and `npm run dev:cms`, with the API running. If your local database is older than Phase 6, run `npm run setup:api` first.
- **Signing in** needs an authenticator app the first time. One sign-in works for both portals.
- **Their addresses** must match `OPS_ORIGIN` and `CMS_ORIGIN` in the API's settings. `API_URL` tells each portal where the API is.
- **Buttons follow the role,** but the API decides. After each change, everything on the screen is read again.
- **Shared code** is in `packages/kit/src/portal`: sign-in, reading and saving (`client.ts`), tables, confirm boxes.
- **Long text** has one format, read by `packages/kit/src/text.ts`: an empty line starts a paragraph, `## ` starts a heading.

```bash
npm run check:flows -- portals          # add a word from a name to run only those: -- portals refund
npm run check:pages -- ops cms
```

The journeys are in `scripts/portal-flows.mjs`. They sign in as different roles in their own database, so your local staff accounts are not touched.

## Friend codes and customer groups

The code is in `src/marketing`.

- **A friend code is a coupon** with `kind` `referral` and an owner. The thank-you is one with `kind` `reward`. So the price floor and the lock against double use protect them too.
- **A friend's code** works on a first order only, checked by email address and account. Someone with a second address can get round this. The yearly limit and the switch for each code keep the damage small.
- **The thank-you** is the job `referral.reward`. It runs after `holdDays`, waits while a refund is undecided, and gives nothing for a refunded order. The percentage is the one promised when the friend paid.
- **Friend codes are off until staff switch them on.** Local sample data switches them on at 10% and 10%, which are placeholders.
- **A group is saved rules, not a list of people** (`segments.ts`). Only accounts count.
- **Offers need a yes.** The box at sign-up is never ticked beforehand. Each change is kept in `marketing_consent`. The signed link in a download can only stop offers.

## Rules to keep

1. **An order that might exist at the supplier is never sent again.** After a timeout the worker only searches. Ordering again needs a person to confirm that no order exists.
2. **Statuses change only through `orders/states.ts`.**
3. **Background work is written to the database in the same transaction as the change that needs it** (`jobs.add(tx, …)`). Jobs can run twice, so each one must be safe to repeat.
4. **Coming back from a gateway proves nothing.** The API asks the gateway itself.
5. **Every route states who may use it.** A route without a rule is refused.
6. **Two people** are needed for refunds, and for bank transfers that staff entered.
7. **A policy is published only with the name of the lawyer** who approved that version.
8. **The contact form never says** whether an order or a ticket exists.
9. **Addresses leave the system only for people who agreed to offers,** and every download is in the audit log.

## Not built yet

| Missing | Planned |
|---|---|
| Airalo with a real account | When the sandbox credentials arrive |
| Email through a real provider | When a provider is chosen |
| Airalo's own list of compatible phones | Later. The website uses our list |
| Khalti and eSewa | Phase 5 |
| Upload of bank-transfer proofs, and the media library | Needs object storage |
| Sending campaigns to a customer group | After an email provider is chosen. Groups can be downloaded |
| Settlement reports from payment companies | Phase 5 |
| Testimonials | When there are real reviews. The CMS has no page for them |
| A way to create the first administrator outside local development | Before staging |
| Hosting, deployment and automatic test runs | Phase 7 |

The Nepal Rastra Bank rate works (USD selling rate 148.77 on 23 December 2026). Local work uses a fixed 148.10; set `FX_SOURCE=nrb` for the live rate.
