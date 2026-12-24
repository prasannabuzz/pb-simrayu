# 11. Core backend (Phase 3)

One codebase in `apps/api`, run as two processes: the **API** and the **worker**. Everything uses a **mock supplier and a mock payment**. No real eSIM is bought and no money moves.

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
- Emails are not sent. Read them in the test inbox: http://localhost:4000/v1/mock/inbox, also linked at the top of the website.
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
| Plan disappears after payment | Plan hidden, order refunded |
| Rate changes in checkout | Price held for 15 minutes |

Also tested: timeouts where the eSIM was or was not made, a worker that stops half way, paying twice, wrong amounts, late money, access to other people's orders, staff roles, and shutdown while a job is running.

## The website

`apps/web` takes places, plans, prices, phones, orders and accounts from this API. It holds no sample data.

- **Pages load their plans on the server** and keep them for a minute. Quotes, orders and sign-in go from the browser straight to the API.
- **The price charged always comes from a quote.** The website never works out a price.
- **Guests:** the browser that placed an order can open it for a day. After that they use "Find my order": an emailed link shows progress, and a 6-digit code shows the QR code for 30 minutes.
- **Paying:** the only ways to pay are a test payment and a test bank transfer. Khalti and eSewa appear by themselves once their connections exist.
- **If the API is down,** help and policy pages still open.
- **Settings:** `apps/web/.env.example`. The website must run on the address in the API's `WEB_ORIGIN`.

Check it in a browser, after `npm run build`:

```bash
npm run check:flows -- site
npm run check:pages -- web
```

Each check starts its own API and worker with its own `simrayu_check_*` database, and removes it afterwards.

## Rules to keep

1. **An order that might exist at the supplier is never sent again.** After a timeout the worker only searches. Ordering again needs a person to confirm that no order exists.
2. **Statuses change only through `orders/states.ts`.**
3. **Background work is written to the database in the same transaction as the change that needs it** (`jobs.add(tx, …)`). Jobs can run twice, so each one must be safe to repeat.
4. **Coming back from a gateway proves nothing.** The API asks the gateway itself.
5. **Every route states who may use it.** A route without a rule is refused.
6. **Two people** are needed for refunds, and for bank transfers that staff entered.

## Not in this phase

| Missing | Planned |
|---|---|
| Operations and CMS still show sample data. They do not call this API yet | Phase 6 |
| The website's help, blog and policy text is in the code (`packages/storefront/src/content.ts`), not the CMS | Phase 6 |
| The website's contact form. It sends nothing, and says so | With support tickets |
| Airalo | Phase 4 |
| Real email | Phase 4. Provider not chosen |
| Khalti and eSewa | Phase 5 |
| Upload of bank-transfer proofs, and the media library | Needs object storage |
| Support tickets, campaigns, segments, referrals, settlements | Phases 5 and 6 |
| A way to create the first administrator outside local development | Before staging |
| Hosting, deployment and automatic test runs | Phase 7 |

The Nepal Rastra Bank rate works (USD selling rate 148.77 on 23 December 2026). Local work uses a fixed 148.10; set `FX_SOURCE=nrb` for the live rate.
