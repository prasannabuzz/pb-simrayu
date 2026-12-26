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
- To open the website on a real phone, see [Test on a real phone](#test-on-a-real-phone).
- Settings are listed in `apps/api/.env.example`. Local work needs none of them.

## Test on a real phone

The local API answers only this computer, because it has staff accounts with known passwords and a test inbox with everyone's emails. `npm run phone` opens one address for phones on the same Wi-Fi. It passes on the website and what customers use, and refuses Operations, the CMS, the test inbox and webhooks.

1. Start the API and the website as above.
2. Run `npm run phone`. If macOS asks whether `node` may accept incoming connections, allow it.
3. Open the address it shows on the phone, such as `http://192.168.1.3:3080`. For the app, see [document 13](13-mobile-architecture.md#on-a-real-phone).
4. Press Ctrl+C when you finish.

- **Use it on a Wi-Fi you trust.** Anyone on it can open the shop while this runs.
- **Pay with the test payment.** Real sandboxes send the customer back to `localhost`, which a phone cannot open.
- **Codes and links in emails:** read them in the test inbox on the computer. Links in them start with `http://localhost:3000`; on the phone, replace that part with the phone address.
- **The page is not https,** so copying and sharing buttons do not work there.
- A new part of the API stays closed to phones until its name is added in `scripts/phone.mjs`.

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

### Automatic test runs

`.github/workflows/tests.yml` runs on every pull request, and on `main` after a merge. It needs no secrets, because everything outside is pretend.

| Part | Runs |
|---|---|
| Backend | Unit tests, the build, all backend tests, and a check that `openapi.json` and `packages/shop/src/api.ts` are up to date |
| Website journeys, Staff journeys | `check:flows` for `site` and `portals` |
| Website pages, Staff pages | `check:pages` for `web` and for `ops cms` |

When a browser part fails, its pictures are kept for 7 days on the run's page. The designs in `preview` are not included. To stop a merge while a part fails, require these checks for `main` in GitHub's settings.

## The first administrator

A new server has no staff, so nobody can sign in to add any. After the tables exist, run this once in `apps/api` on the server, with the server's own settings:

```bash
node dist/admin.js create --email you@example.com --name "Your Name"
```

- It shows which system and database it will change, then asks for a password, which stays hidden. A password can also be piped in, but never given as an argument.
- It also creates the standard roles if there are none.
- **It refuses while anyone active can manage staff,** so it cannot add a second administrator later. The audit log records it.
- Two-factor is set up at the first sign-in. **Then add a second administrator:** if the only one loses their phone, nobody can reset it for them.

On your own computer the sample data already has an administrator, so it refuses there.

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

## Payments

A company appears in Operations, **Settings**, once its values are in `apps/api/.env` or the secrets manager. It stays off until staff switch it on.

| Setting | Meaning |
|---|---|
| `KHALTI_SECRET_KEY`, `KHALTI_ENVIRONMENT` | The key from Khalti's merchant page, and `sandbox` or `production` |
| `ESEWA_PRODUCT_CODE`, `ESEWA_SECRET_KEY`, `ESEWA_ENVIRONMENT` | eSewa's public test account is in `.env.example` |
| `STRIPE_SECRET_KEY` | The key itself says if it is a test key |
| `STRIPE_WEBHOOK_SECRET` | From Stripe, for the address `/v1/webhooks/payments/stripe`. Send `checkout.session.*` and `refund.failed` |

Local work and staging refuse production accounts. Then try the sandbox:

```bash
npm run payments -w @simrayu/api -- check
```

Add `--wait` to pay on the page it prints and compare the amount, or `--refund` to also refund it. Add `khalti`, `esewa` or `stripe` to try only one.

To try the whole shop with a sandbox, start it as usual and switch the company on in Settings. For Stripe, news cannot reach your computer, but the worker still finds the payment. What to confirm is in [document 6](06-payments.md#to-confirm-in-the-sandboxes).

## The website

`apps/web` takes places, plans, prices, phones, orders and accounts from this API. It holds no sample data. Its blog, questions, policies, About page, install fixes and homepage come from the CMS.

- **Pages load their plans on the server** and keep them for a minute. Quotes, orders and sign-in go from the browser straight to the API.
- **The price charged always comes from a quote.** The website never works out a price.
- **Guests:** the browser that placed an order can open it for a day. After that they use "Find my order": an emailed link shows progress, and a 6-digit code shows the QR code for 30 minutes.
- **Paying:** at first, the only ways to pay are a test payment and a test bank transfer. Others appear when [set up](#payments) and switched on. Payment companies send people back to `/pay/<order>/back/<method>/<reference>`.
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
- **Long text** has one format, read by `packages/shop/src/text.ts`: an empty line starts a paragraph, `## ` starts a heading.

```bash
npm run check:flows -- portals          # add a word from a name to run only those: -- portals refund
npm run check:pages -- ops cms
```

The journeys are in `scripts/portal-flows.mjs`. They sign in as different roles in their own database, so your local staff accounts are not touched.

## The phone app

`apps/mobile` uses the same routes as the website. How the app works is in [document 13](13-mobile-architecture.md). A request with `x-client: app` is treated differently in three ways:

- **Signing in returns a token** instead of a cookie. The app sends it as `Authorization: Bearer`. `POST /auth/refresh` swaps it. The old one keeps working until the new one is first used, and ends five minutes later, so a lost answer signs nobody out. An unknown token is answered with 401 `signed_out` on every route.
- **A guest order also returns a second key.** It shows progress for 90 days, but no codes.
- **Guest orders join the account at sign-in too,** on the website as well.

| Route | Gives |
|---|---|
| `GET /orders?page=&size=` | My orders with payment and delivery status. A short page is the last one |
| `GET /esims?page=&size=` | My eSIMs with the last known data left. Never the codes, so it does not count as delivery |
| `DELETE /auth/me` | Deletes the account. Needs the password |
| `GET /packages?featured=true` | Plans staff marked as featured |
| `GET /testimonials` | The newest six approved testimonials, or an empty list until there are three. The website uses it; the app does not yet |
| `GET /orders/:number/feedback`, `POST` | Whether the order can be rated, and the rating itself. The website uses it; the app does not yet |
| `GET /content/banner` | App banners, with a picture and a link |
| `GET /app-config` | Oldest supported app versions, and notices |

- **Deleting an account** removes the person and keeps the books: order number, plan, dates and amounts stay. It is refused with `order_open` while money or an eSIM is still on its way. Staff see "Deleted customer".
- **Limits** count signed-in people by account, and visitors by address. An address gets four times as many, because mobile networks share them.
- **Answers are described** in `src/answers.ts`. `npm run docs -w @simrayu/api` writes both `openapi.json` and the types that the website and the app use. The tests also compare real answers with these descriptions.

## Friend codes and customer groups

The code is in `src/marketing`.

- **A friend code is a coupon** with `kind` `referral` and an owner. The thank-you is one with `kind` `reward`. So the price floor and the lock against double use protect them too.
- **A friend's code** works on a first order only, checked by email address and account. Someone with a second address can get round this. The yearly limit and the switch for each code keep the damage small.
- **The thank-you** is the job `referral.reward`. It runs after `holdDays`, waits while a refund is undecided, and gives nothing for a refunded order. The percentage is the one promised when the friend paid.
- **Friend codes are off until staff switch them on.** Local sample data switches them on at 10% and 10%, which are placeholders.
- **A group is saved rules, not a list of people** (`segments.ts`). Only accounts count.
- **Offers need a yes.** The box at sign-up is never ticked beforehand. Each change is kept in `marketing_consent`. The signed link in a download can only stop offers.

## Testimonials

The code is in `src/cms/testimonials.controller.ts`.

- **Each one belongs to a delivered order,** and an order has at most one. CMS staff learn only that the order was delivered, and where to.
- **The words can't be edited.** To fix a typing mistake, remove it and add it again.
- **The website shows none until three are published,** then the newest six.
- **Removing one deletes the words and the name.** The audit log keeps only the order number. Deleting an account removes that customer's testimonials too.

## Feedback after a trip

The code is in `src/feedback`. The page is `/feedback/<order number>` on the website.

- **Private unless the customer ticks the box.** The box is never ticked beforehand. A shared comment waits as a testimonial until staff publish it.
- **The words beside the box come from the API** (`AGREEMENT`), and are saved with the comment as proof. A lawyer should check them before launch and before any change.
- **The email goes once, after the plan has ended.** A job looks first when the plan's days have passed since delivery, then every 3 days for up to 180 days. It sends nothing for an eSIM that was never used, or if the same address was asked in the last 90 days.
- **The email is off by default** (setting `feedback`). The sample data switches it on.
- Its link opens the order at the "link" level for 90 days, so it never shows the QR code.
- Deleting an account deletes the feedback.

## Rules to keep

1. **An order that might exist at the supplier is never sent again.** After a timeout the worker only searches. Ordering again needs a person to confirm that no order exists.
2. **Statuses change only through `orders/states.ts`.**
3. **Background work is written to the database in the same transaction as the change that needs it** (`jobs.add(tx, …)`). Jobs can run twice, so each one must be safe to repeat.
4. **Coming back from a gateway proves nothing.** The API asks the gateway itself. If the gateway is down, the worker keeps asking until a day after the payment page ran out. Staff get an alert after about half an hour, and at the end the order goes to a person.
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
| Khalti, eSewa and Stripe with real accounts | When their sandbox accounts exist |
| ConnectIPS and Fonepay | When their specifications and accounts arrive |
| Upload of bank-transfer proofs, and the media library | Needs object storage |
| Sending campaigns to a customer group | After an email provider is chosen. Groups can be downloaded |
| Countries' notes, regions and the phone list on a new server. Only the sample data fills them today | Before staging |
| Hosting and deployment | Phase 7 |

The Nepal Rastra Bank rate works (USD selling rate 148.77 on 23 December 2026). Local work uses a fixed 148.10; set `FX_SOURCE=nrb` for the live rate.
| Leads from the website and social media | Planned in [document 15](15-leads.md) |
