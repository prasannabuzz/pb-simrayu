# 13. Mobile app: architecture

The app for iPhone and Android is one more shop window on the same backend. It lives in `apps/mobile`. It has no database, prices, payments or supplier connection of its own.

**Status:** approved, 26 December 2026. M1, M2 and M3 are approved. In M3 the app was connected to the API and its sample data removed. It was tried by hand in the iPhone simulator and the Android emulator against a throwaway shop: an order from the website appears in the app, and the other way round. M4 has not started. How it looks is in [document 14](14-mobile-design.md). Every diagram also has an [interactive version](archify/README.md#mobile-app).

## What we can use as it is

| Need | Already in the API |
|---|---|
| Places, plans, prices in NPR and USD | `GET /destinations`, `/destinations/{slug}`, `/packages/{slug}` |
| Phone check | `GET /devices`. It is our own list, not Airalo's |
| Price held for 15 minutes, with codes | `POST /quotes` |
| One order for each press of Pay | `POST /orders` with an `idempotency-key` |
| Guest orders | `x-order-token`: a day after ordering, or 30 minutes after an emailed code |
| Payment, checked by the server | `/orders/{number}/payments`, `/payments/returned`. A worker also checks if the customer never comes back |
| QR code, install links, data left, top-ups, refund request | `/orders/{number}/esims…` and `/refund-request` |
| Questions, policies, install help, homepage text | `GET /content/{type}` |
| Friend codes, contact form | `/referrals`, `/support` |

Money is always whole paisa or cents. The version is in the address (`/v1`).

## What the API is missing

Found by reading the code. Each is an addition to `apps/api`, with tests and API documentation. The website keeps working unchanged. **Those marked M3 are built.** The rest are proposals.

| # | Gap | Why it matters | Proposed addition | Phase |
|---|---|---|---|---|
| 1 | Sign-in works only with browser cookies | The app must keep its session in the phone's secure storage | Same sessions, also accepted as `Authorization: Bearer`. The token is returned only when the app asks. Forgery tokens are not needed there, because nothing is sent automatically | M3 |
| 2 | A session ends after 30 days and cannot be renewed | Regular customers would be signed out each month | `POST /auth/refresh` swaps the token. The old one works until the new one is first used, so a lost answer does not sign anyone out | M3 |
| 3 | No answer is described in `openapi.json` (0 of 148 operations) | Types would be guessed, as they are in the website today | Describe the answers the shop uses, and share them from one package | M3 |
| 4 | No list of a customer's eSIMs | The app would need several requests for each order | `GET /esims`: plan, dates, status and last known data. **Never the codes** | M3 |
| 5 | `GET /orders` stops at 100, and shows neither payment nor delivery status | Long histories, and the order list you asked for | Pages, and both statuses. The website's current call keeps its shape | M3 |
| 6 | Accounts cannot be deleted | Both stores require it for apps with sign-up | `DELETE /auth/me`, and a page on the website. Orders are kept without the person's details, as far as tax law needs | M3 |
| 7 | Currency choice is not saved with the account | It should follow the customer | A field on the customer | M3 |
| 8 | Payment companies can only return to the website | The app must get the customer back | `POST …/payments` takes `returnTo: "app"`. The website then passes them on to the app | M4 |
| 9 | eSewa needs a signed form sent from a web page | An app can open an address, not send a form | A one-time page on our server that sends the form | M4 |
| 10 | Messages are email only, and their content is deleted once sent | No push, history or read marks | Devices, in-app messages and choices, fed by the same `notify` service | M6 |
| 11 | Customers cannot see their support messages | They are answered by email only | `GET /support/tickets` for signed-in customers | M6 |
| 12 | No list of featured plans, and banners have no picture or link | Home screen offers | `GET /packages?featured=true`, and two fields on banners in the CMS | M3 |
| 13 | No receipt | Asked for in the order screen | A receipt from the order's saved price and rate. A tax invoice waits for the VAT decision ([document 9](09-blockers-and-roadmap.md)) | M5 |
| 14 | Limits count by internet address (300 requests a minute, 30 sign-ins in 15 minutes) | Mobile networks put many customers behind one address | Count signed-in customers by account, and review the rest | M3 |
| 15 | No way to turn off an old app version | An old app may stay on phones for years | `GET /app-config`: oldest supported version, notices | M3 |
| 16 | A guest's order disappears from the phone after a day | The key from checkout lasts 24 hours, but people often buy days before they travel | When the app orders, also give it a 90-day key that shows progress only. The QR code still needs an emailed code | M3 |
| 17 | A guest order does not join an account that already exists | Orders join only when the account is created. A customer who buys while signed out never sees that order in the list | Join them at sign-in too. The email address is already proved | M3 |

**Two rules for the app that come from existing behaviour**

- Asking for an eSIM's codes marks the order as delivered. So the app asks only when the customer opens the install screen, never for a list or in the background.
- The website charges in NPR and shows USD beside it. The app does the same until a payment method in USD exists.

**Tables and columns.** "Built in M3" exists today. Everything marked "new" does not exist yet. `customer_order` shows only its keys. The oldest supported app version can use the existing `setting` table.

```mermaid
erDiagram
  customer ||--o{ customer_session : "signs in"
  customer |o--o{ customer_order : places
  customer ||--o{ push_device : uses
  customer ||--o| message_choice : chooses
  customer ||--o{ app_message : receives
  customer_order |o--o{ app_message : about
  customer {
    uuid id PK
    text email UK
    text name
    text phone
    text password_hash
    enum status
    boolean marketing
    timestamptz created_at
    enum currency "built in M3"
  }
  customer_session {
    uuid id PK
    text token_hash UK
    uuid customer_id FK
    timestamptz created_at
    timestamptz expires_at
    uuid replaces "built in M3: the session it took over from"
  }
  customer_order {
    uuid id PK
    text number UK
    uuid customer_id FK
  }
  push_device {
    uuid id PK "new table"
    uuid customer_id FK
    text push_token UK
    enum platform
    timestamptz created_at
    timestamptz last_seen_at
  }
  message_choice {
    uuid customer_id PK, FK "new table"
    boolean order_updates
    boolean data_left
    boolean offers
  }
  app_message {
    uuid id PK "new table"
    uuid customer_id FK
    uuid order_id FK
    text kind
    text title
    text body
    timestamptz created_at
    timestamptz read_at
  }
```

## Shape

```mermaid
flowchart LR
  subgraph Phone
    A["apps/mobile<br/>Expo and React Native"]
    K[("Keychain or Keystore<br/>session, order keys")]
    C[("App storage<br/>plans, help, summaries")]
  end
  W["Website"]
  API["API /v1"]
  J["Worker"]
  DB[(PostgreSQL)]
  X["Airalo, payment companies"]
  P["Push service"]
  A --- K
  A --- C
  A --> API
  W --> API
  API --> DB
  J --> DB
  API --> X
  J --> X
  J -. "eSIM ready, low data" .-> P -.-> A
```

## Technology

| Part | Choice | Note |
|---|---|---|
| Base | Expo SDK 58, React Native 0.88, React 19.3.0 | SDK 59 is still a beta. SDK 58 needs iOS 16.4 or Android 7, and Xcode 26.4 |
| Screens | Expo Router | Its addresses match the website's, so one link opens either |
| Data from the API | TanStack Query | Caching, retries, refresh |
| Local choices | Zustand | Currency, recent places, onboarding seen. Never a copy of API data |
| Secrets | Expo SecureStore | Session and order keys only |
| Forms | React Hook Form | The rules for each field are the website's own, from `packages/shop` |
| Pictures and codes | Expo Image, React Native SVG | The website's drawings are SVG already |
| Push | Expo Notifications | Needs our own development build, not Expo Go |
| Crash reports | Sentry, proposed | An outside service, so it needs your approval and a line in the privacy policy |
| Tests | Jest with React Native Testing Library; Maestro for journeys | |

### Several React versions in one repository

A trial install in a separate copy of the workspace showed a real problem. The website uses React 19.3.1, and Expo 58 is made for 19.3.0. npm then puts React Native at the root beside 19.3.1, and 19.3.0 inside `apps/mobile`. The app would load two Reacts and fail.

**Decision:** Metro, the app's bundler, always uses the copy in `apps/mobile`. The website's version is not touched. If that proves unreliable, pin the whole repository to 19.3.0: the trial then gave a single copy. **Proven in M2:** the finished iPhone bundle contains one React. The rule is in `apps/mobile/metro.config.js`. Expo's health check still reports two copies on disk, which is expected. TypeScript has the same split (6.0 for Expo, 7.1 elsewhere), and separate copies are fine there.

## Folders

```text
apps/mobile/
  app/                 Screens only, thin
    (tabs)/            home, explore, esims, orders, profile
    (auth)/            sign-in, sign-up, verify, forgot
    destinations/[slug]   plans/[id]   compare   devices
    checkout/[id]   pay/[number]   orders/[number]
    esims/[id]/        details, install, top-up
    account/           details, password, emails, invite, security
    support/   policies/[slug]   track   onboarding
  src/
    features/          One folder for each subject: its queries, rules and parts
    components/        Buttons, sheets, cards
    lib/               api, secure storage, links, network, analytics
    theme/             Built from brand/tokens.css
  assets/   tests/   app.config.ts   eas.json   metro.config.js
packages/
  shop/                New: API types, API client, money, plan wording, search, trip suggestion
```

`packages/shop` takes the parts of `apps/web/lib` that have no browser code (`plans.ts`, and the types and errors in `api.ts`). The website then imports them from there. Nothing is written twice, and the website's checks must still pass. `packages/kit` and `packages/ui` are web components, so the app does not use them.

### Running it

Run `npm install` once in the main folder. Then:

```bash
npm run dev:mobile
```

Press `i` for the iPhone simulator, or `a` for the Android emulator. For your own phone, see [below](#on-a-real-phone).

The app needs the API too: `npm run services` and `npm run dev:api`, as for the website. The simulator and the emulator find it on the computer that runs it.

#### On a real phone

Install **Expo Go**, which must support SDK 58. Start the API, the website (`npm run dev:web`, for the payment page) and the app server. Then:

- **iPhone, or Android 16 and older:** run `npm run phone` ([what it opens](11-backend.md#test-on-a-real-phone)), join the same Wi-Fi and scan the code. The app finds the address by itself. On an iPhone, allow access to the local network when asked.
- **Any Android phone, by cable:** turn on USB debugging and connect the phone. Run the three commands below, then open `exp://127.0.0.1:8081` in Expo Go. `npm run phone` is not needed.

```bash
adb reverse tcp:8081 tcp:8081
adb reverse tcp:3000 tcp:3000
adb reverse tcp:4000 tcp:4000
```

An eSIM cannot be installed yet: the mock supplier's codes are not real.

#### Android 17

**Android 17** stops apps from reaching addresses on the local network. The app server therefore passes the app's requests on to the API (`metro.config.js`), but only from this computer and its emulators. If Expo Go does not open the app, connect the emulator to the app server and open `exp://127.0.0.1:8081` (`adb` is in `~/Library/Android/sdk/platform-tools`):

```bash
adb reverse tcp:8081 tcp:8081
```

A finished app is not affected, because its API has a public address.

A finished app needs two addresses when it is built. It refuses to start without a secure one:

| Setting | Holds |
|---|---|
| `SIMRAYU_API_URL` | Address of the API, starting with `https://` |
| `SIMRAYU_WEB_URL` | Address of the website, for friend links and pages the app does not have |

To check it: `npm run typecheck -w @simrayu/mobile`, `npm test -w @simrayu/mobile` and `npm run bundle -w @simrayu/mobile`.

### Android differs

Trying it in the emulator showed faults the iPhone does not have. Keep these rules:

- **Never set `lineHeight: undefined` on an input.** Typed text becomes invisible. Leave the setting out.
- **Outfit needs a line of 1.26 times its size**, or the bottom of a "g" is cut off. The theme does this.
- **Android's Back button** does what the arrow at the top does. `Screen` connects them.
- **The keyboard** does not make room by itself. `Screen` and `Sheet` do it.

### How the app talks to the API

- Every request goes through `src/lib/api.ts` and carries `x-client: app`. That header asks for a token instead of a cookie.
- The types come from `packages/shop/src/api.ts`. The API writes that file with `npm run docs -w @simrayu/api`. Never edit it by hand.
- `src/lib/keys.ts` keeps the session and order keys in secure storage. `src/lib/saved.ts` keeps lists for reading offline.
- A lime bar says **Test shop** while the app uses an API without `https`. Mock and sandbox orders also carry **Test** one by one.

### Left out of M3 on purpose

| What | Now | Comes in |
|---|---|---|
| Return from the payment page to the app | The page opens in the phone's browser. The customer goes back to the app, which asks the API | M4 |
| eSewa | Not offered in the app, because it needs addition 9. It works on the website | M4 |
| Messages in the app, and the bell on Home | Removed. A switch for offer emails stays in Profile | M6 |
| Unlock with face or finger | The switch did nothing, so it was removed | M7 |

## Signing in

```mermaid
sequenceDiagram
  participant A as App
  participant S as Secure storage
  participant API
  A->>API: POST /auth/login, asks for a token
  API-->>A: customer, token (only its hash is stored)
  A->>S: Keep the token on this device only
  A->>API: Requests with Authorization: Bearer
  Note over A,API: Once a day: POST /auth/refresh
  API-->>A: 401 signed_out
  A->>S: Delete the token, order keys and saved private data
  A->>A: Ask to sign in, then return to the same screen
```

- **Fingerprint or face** (not built yet) only unlocks a session already on the phone. It is not a new way to sign in.
- **Sign out** ends the session on the server and deletes every key and private list on the phone. From M6 it also stops push messages to it.
- **Apple and Google sign-in** come after launch. The database needs a password for every customer today, and joining accounts by email needs care. Apple also asks for a comparable private option when Google is offered.

## Guest orders

Buying needs no account.

```mermaid
flowchart LR
  P["Order as a guest<br/>key saved"] --> D{Within a day?}
  D -->|yes| F["Everything opens<br/>QR code, data, top-up"]
  D -->|"no: 90-day key"| O["Order progress<br/>no private codes"]
  L["Find an order<br/>number and email"] --> M["Emailed link<br/>works 90 days"] --> O
  O -->|to install| C["Emailed code<br/>works 10 minutes"]
  C -->|for 30 minutes| F
  N[Create account] --> E["Prove the email<br/>emailed code"] --> J["Orders join<br/>same email only"]
  S["Sign in<br/>account exists"] --> J
  J --> F
```

- **A link alone never shows a QR code,** because emails get forwarded.
- **"Find an order" always gives the same answer,** so nobody can test which orders exist.
- The emailed link opens the website until `simrayu.com` is set up to open the app.

## Paying

This is the plan for M4. [What works now](#left-out-of-m3-on-purpose) is simpler.

```mermaid
sequenceDiagram
  participant A as App
  participant API
  participant B as Secure browser sheet
  participant G as Payment company
  A->>API: Quote, then order (one key per quote)
  A->>API: Start payment, returnTo app
  API-->>A: Address to open
  A->>B: Open it
  B->>G: Customer pays
  G-->>B: Back to simrayu.com
  B-->>A: simrayu://pay/... closes the sheet
  A->>API: POST /payments/returned
  API->>G: What happened?
  A->>API: Read the order until it has an answer
```

- **The return link proves nothing.** Another app could open it. It holds only a payment reference, and the API asks the payment company itself.
- **If the app is closed while paying,** the order number and its key are already saved. The next start shows "We're checking your payment".
- **Closing the sheet** is not a cancelled payment. The app asks the API.
- **Methods come from `GET /payment-methods`.** Nothing is listed in the app.

| Asked for | Today |
|---|---|
| Khalti, eSewa, bank transfer | Built in the API. Not yet tried in a real sandbox |
| Visa, Mastercard | Through Stripe only, which Nepal cannot use, or later through a Nepali bank |
| ConnectIPS, QR, mobile banking | Waiting for specifications and accounts |
| UnionPay, Apple Pay, Google Pay | Only through a Nepali bank ([document 6](06-payments.md)) |
| Stripe Link, PayPal | No route for a Nepal merchant found. Not shown |

## Installing an eSIM

| Way | iPhone | Android |
|---|---|---|
| On this phone | Apple's install link, iOS 17.4 or newer. [Listed in Apple's release notes](https://developer.apple.com/tutorials/data/documentation/ios-ipados-release-notes/ios-ipados-17_5-release-notes.md) | A similar link. [One seller says Android 10 or newer](https://esimaccess.com/new-android-universal-link-for-esim-installation/). **We found no Google page about it** |
| By hand | Server address and code, with copy buttons | The same |
| Another screen | QR code, full screen | The same |

- The API already sends both links when the supplier gives them. The app opens them and does not build its own.
- **The app cannot know that an eSIM was installed.** It asks "Did it install?" and shows the answer as the customer's own. "Active" appears only when the supplier reports use.
- Simulators cannot install eSIMs. This part needs real phones and a real sandbox order.

| Shown | When |
|---|---|
| Getting ready | Paid, not delivered |
| Ready to install | Delivered, and the supplier says it is not active |
| You installed it | The customer said so |
| Active | Supplier: `active` |
| Data used up | Supplier: `finished` |
| Expired | Supplier: `expired` |
| Refunded, Cancelled | From the order |
| Status not available | The supplier did not answer. Shows the last figure and its time |

```mermaid
stateDiagram-v2
  [*] --> Preparing
  Preparing: Getting ready
  Ready: Ready to install
  Said: You installed it
  Used: Data used up
  Unknown: Status not available
  Refunded: Refunded or cancelled
  Preparing --> Ready: delivered
  Preparing --> Refunded: cannot supply
  Ready --> Said: customer says yes
  Ready --> Active: first use
  Said --> Active: first use
  Ready --> Refunded: refund approved
  Ready --> Expired: not used in time
  Said --> Expired: not used in time
  Active --> Used: no data left
  Used --> Active: top-up
  Active --> Expired: days ended
  Active --> Unknown: no answer
  Unknown --> Active: answers again
```

## Data left and top-up

```mermaid
sequenceDiagram
  participant A as App
  participant API
  participant DB as Database
  participant W as Worker
  participant X as Airalo
  A->>A: Show the last figure and its time
  A->>API: How much data is left?
  API->>DB: Is the saved figure under 20 minutes old?
  opt Older
    API->>X: Ask the supplier
    X-->>API: Data left and end date
  end
  API-->>A: Data left, and when it was checked
  A->>API: Which top-ups fit this eSIM?
  API-->>A: Only plans that fit. None: no button
  A->>API: Price, order and pay, as for any order
  API->>DB: Mark paid and queue the job
  W->>DB: Pick up the job
  W->>X: Add data to the same eSIM
  X-->>W: Done
  A->>API: Read the order
  API-->>A: Added. Nothing to install
```

## Push messages

Proposed for M6. Email stays as it is.

```mermaid
sequenceDiagram
  participant A as App
  participant API
  participant DB as Database
  participant W as Worker
  participant P as Apple or Google
  A->>A: Ask the customer
  A->>P: Get this phone's push address
  P-->>A: Address
  A->>API: Add this phone
  API->>DB: Save the device
  Note over W: eSIM ready, or low data
  W->>DB: Read the customer's choices and devices
  W->>DB: Save the message for the app
  W->>P: Short text, never a code
  P-->>A: Message
  A->>API: On tap, read the order again
  A->>API: On sign-out, remove this phone
  API->>DB: Delete the device
```

## Private data

| Data | Where | Removed |
|---|---|---|
| Session, order keys | Secure storage, this device only | Sign out |
| QR and activation codes | Memory, while the install screen is open | Leaving the screen |
| Codes kept for use offline | Secure storage behind face or fingerprint, **only if the customer asks** | Sign out, or when removed |
| Order and eSIM summaries, without codes | App storage, for offline reading | Sign out |
| Places, plans, help | App storage | By age |

```mermaid
flowchart LR
  subgraph From the API
    T[Session, order keys]
    Q[eSIM codes]
    O[Order and eSIM summaries]
    U[Plans and help]
  end
  I["Install screen<br/>forgets on leaving"]
  L["App screens<br/>no codes"]
  K[("Secure storage<br/>this device only")]
  F[("Offline codes<br/>face or finger")]
  C[("App storage<br/>offline reading")]
  X[Sign out]
  Y[Too old]
  T --> K
  Q -->|when opened| I
  I -->|only if asked| F
  O --> L
  U --> L
  L -->|saved copy| C
  K -->|deleted| X
  F -->|deleted| X
  C -->|private part| X
  C -->|public part| Y
```

- Codes never go into logs, analytics, crash reports, push messages or addresses. Copied codes leave the clipboard after a minute where the system allows it.
- Android blocks screenshots of the code. iPhones cannot, so the app hides it in the app switcher.
- Links are checked against a list of known screens. A link can open a screen, never pay, delete or show a code by itself.

## Weak connections

- Reading is tried again with growing waits. **Placing an order is repeated only with the same key.** Starting a payment is never repeated by itself.
- Saved data shows first, with "Updated 5 minutes ago" for data left. The server asks the supplier at most every 20 minutes, and the app says so.
- A prices screen that is out of date says so, and checkout always needs a new quote.

## Analytics

Events: search, plan viewed, checkout started, payment result, eSIM ready, top-up, sign-up. No names, emails, order numbers or codes. No provider is chosen, so the events exist with nothing behind them.

## Tests

| Level | Covers |
|---|---|
| Unit | Money, status wording, links, storage clean-up |
| Screens | Each screen loading, empty, failed and offline |
| Backend | Every new route in `apps/api/src/tests`, including access to other people's data |
| Journeys | Buy as a guest, buy signed in, buy on the website and see it in the app, top up |
| Failures | Session ended, offline in checkout, app closed while paying, slow supplier, missing QR code |
| Real phones | Installing, push, payment apps, small and large screens |

GitHub has a separate job for the app, so it never slows the website's checks. It checks the types, runs the tests and bundles the app for both systems.

**Now:** 36 tests for the wording, the rules and the main screens, against a small stand-in for the API (`tests/fake.ts`). They cover guest buying, sign-in and sign-out, a session the server ended, offline lists, the emailed code, and where codes and keys may be stored. The API's side is in `apps/api/src/tests/mobile.test.ts`.

## Before the stores

1. **Payment rules are the largest risk.** Neither store's text that we read mentions eSIMs. Apple's rule 3.1.3(e) for goods and services used outside the app seems to fit. [Google's policy](https://support.google.com/googleplay/android-developer/answer/9858738) requires its billing for digital goods and exempts physical goods and services. Other eSIM shops use their own checkout, but that is not permission. **Read the current rules, and explain the service in the review notes.**
2. **Account deletion** in the app, and [for Google also on a web page](https://support.google.com/googleplay/android-developer/answer/13327111).
3. **Telecom permission and policies** from [document 9](09-blockers-and-roadmap.md) apply to the app too.

## What we need from you

| Item | For |
|---|---|
| Apple Developer and Google Play accounts, in the company's name | Push on iPhone, test builds for others, release |
| `simrayu.com`, or a test domain | Links that open the app |
| Expo account | Cloud builds. Local builds work without it |
| At least one iPhone and two makes of Android phone that support eSIM | Testing installation |
| WhatsApp number | Support button. Hidden until it exists |

## Phases

The letter M keeps them apart from the platform's own phases.

| Phase | Delivers | Done when |
|---|---|---|
| **M1. Architecture** | Documents 13 and 14 | You approve them |
| **M2. Screens** | All screens with labelled sample data, on both systems | You approve the look on a phone |
| **M3. Backend** | Additions 1 to 7, 12, 14 to 17; real data and accounts | An order made on the website appears in the app, and the other way round |
| **M4. Payments** | Additions 8 and 9 | Test payments pass every failure test. Real sandboxes when the accounts exist |
| **M5. eSIMs** | Installing, data left, top-up, receipt | Works with the mock supplier. An eSIM installs on real phones once Airalo's sandbox is connected |
| **M6. Messages and help** | Additions 10 and 11 | Push arrives on real phones |
| **M7. Quality** | Security, speed, accessibility, weak networks | No open critical problem |
| **M8. Stores** | Listings, signing, release builds, release guide | Both stores accept it |

M3 needs nothing more from outside. M4 needs the payment sandbox accounts to be fully tested.
