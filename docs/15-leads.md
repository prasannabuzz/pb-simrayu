# 15. Leads from the website and social media

**Status: plan, written 26 December 2026. Nothing here is built.** It waits for your approval and the [decisions](#decisions-for-the-business) below.

The goal: every enquiry from the website, Facebook, Instagram, WhatsApp and TikTok appears in one list in Operations. Each has an owner, a next step and a result, so nobody is forgotten and you can see which channel brings sales.

**Interactive diagrams:** [how an enquiry becomes a lead](archify/web/leads-flow.html), [the life of a lead](archify/web/lead-states.html) and [the tables](archify/web/erd-leads.html). Download a file and open it in a browser.

## In short

- **Start with the list itself (L1).** It needs nothing from outside. Website enquiries arrive by themselves, and staff type in the ones from social media.
- **Then connect the channels one at a time:** Facebook and Instagram, WhatsApp, then TikTok. Each needs its company's approval and a public server address, so [hosting](09-blockers-and-roadmap.md#other-external-dependencies) comes first.
- **TikTok is the least certain.** We could not confirm that a business in Nepal can connect its messages directly.
- **Staff answer from Operations** once a channel is connected. Until then they answer in the channel's own app.

## Lead or support ticket?

| | Lead | Support ticket |
|---|---|---|
| **Who** | Someone who may buy | Someone with an order or a problem |
| **Example** | "Which plan for 10 days in Japan?" | "My eSIM won't install" |
| **Ends as** | Won or lost | Solved |
| **Page** | **Leads** (new) | **Support** (exists) |

- **Contact form, website and app:** the topic "Choosing a plan" without an order number makes a lead. Everything else stays a support ticket.
- **Social media:** every new conversation starts as a lead, because we can't tell. One button, **Move to Support**, makes it a ticket. We ask for an email address first, because tickets are answered by email.

## Where enquiries come from

| Channel | What arrives | Before it is connected | Connected in |
|---|---|---|---|
| **Website and app** | Contact form, and a new "Ask about this plan" link on plan and destination pages | – | L1 |
| **Facebook** | Page messages (Messenger) | Staff press **Add lead** | L2 |
| **Instagram** | Direct messages | Staff press **Add lead** | L2 |
| **WhatsApp** | Messages to the business number | Staff press **Add lead** | L3 |
| **TikTok** | Direct messages | Staff press **Add lead** | L4 |
| **Phone, or in person** | – | Staff press **Add lead** | Always by hand |
| **Advert forms** (Facebook, Instagram, TikTok) | The form someone filled in | Staff press **Add lead** | L5, only if you advertise |

**Public comments are not included at first.** Staff answer them in the channel's app and invite the person to send a message, which then arrives as a lead. Answering a comment privately from our system needs a higher level of approval from Meta.

## What each company allows

Checked on 26 December 2026. Rules change, so check again before building each part.

| | Facebook and Instagram | WhatsApp | TikTok |
|---|---|---|---|
| **We can write first** | No | Only with a message Meta approved, to people who agreed | No |
| **Time to answer** | [24 hours](https://developers.facebook.com/documentation/business-messaging/messenger-platform/policy). A person may answer for [7 days](https://developers.facebook.com/documentation/development/features-reference/human-agent) with an extra approval | 24 hours, then only approved messages | [48 hours, up to 10 messages](https://respond.io/help/tiktok/tiktok-overview) * |
| **Cost** | We found no charge | [1,000 answers a month free for each number](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing), then charged for each message, since 1 October 2026 | Not confirmed |
| **Needs** | A Facebook Page, an Instagram professional account, a Meta developer app | A verified business, a phone number, a payment card for more than the free messages | A business account with [Advanced Access](https://respond.io/integrations/tiktok-business-messaging) *, perhaps through a partner |
| **Main doubt** | Meta's pages [say basic access is enough](https://developers.facebook.com/documentation/instagram-platform/overview) for your own accounts, but also [describe a review](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/app-review/apps-for-your-own-business). Plan for the review | The price of an extra message in Nepal | Whether Nepal is supported, and whether we can apply directly |

\* From companies that resell the connection. TikTok's own technical pages could not be read.

**WhatsApp number.** Use a new number that only Operations answers. One number can also work in the WhatsApp Business phone app and our system together, but [Meta's guide](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users) requires the company setting that up to be a Meta partner.

**Social media can be blocked in Nepal.** In September 2025 the government [blocked Facebook, Instagram and WhatsApp for some days](https://www.medianama.com/2025/09/223-nepal-banned-26-social-media-platforms/) because they had not registered. TikTok had. So the website form stays the main route, and staff ask each lead for an email address early.

## What staff see

**The list.** Tabs for New, Talking, Follow up today, Mine, Won and Lost. Each row shows the name, channel, first words, owner and how long they have waited. Filters for channel and owner. The menu and the dashboard show how many wait for an answer.

**One lead**

- The conversation, with the channel marked on each message
- Name, email, phone, destination, travel dates and phone model, filled in by staff as they learn them
- **Take it**, **Follow up on** a date, a staff note
- **Send a plan:** pick a plan, and its link goes into the answer. The link remembers the lead
- **Won**, **Lost** with a reason, **Spam**, **Move to Support**, **Same person as…**
- The time left to answer. When it has run out, the answer box closes and says what to do instead

**The report.** For each channel: enquiries, time to the first answer, how many bought, and sales. With CSV, like the other reports.

## The life of a lead

```mermaid
stateDiagram-v2
  direction LR
  [*] --> new
  new --> talking : first answer
  new --> spam
  talking --> won : an order is paid
  new --> won : an order is paid
  talking --> lost : staff give a reason
  new --> lost : staff give a reason
  talking --> support : moved to Support
  new --> support : moved to Support
  spam --> new : marked by mistake
  lost --> talking : writes again
  lost --> won : an order is paid
  won --> [*]
  support --> [*]
```

- **Won happens by itself** when a paid order came through the lead's plan link, or used the email address the person wrote from on the website. Staff can also connect an order by hand.
- **Writing again:** the message joins the open lead. After a finished lead it starts a new one, except for a lead lost in the last 30 days, which opens again.
- **A full refund** does not change the lead. The report subtracts it from sales.

## How it works

```mermaid
flowchart LR
  F[Website and app form] --> A[API]
  M[Facebook, Instagram, WhatsApp] -->|signed webhook| A
  T[TikTok] -->|signed webhook| A
  H[Staff: Add lead] --> A
  A --> D[(Leads and messages)]
  D --> O[Leads page in Operations]
  O -->|answer| Q[Worker]
  Q -->|same channel| M
  Q -->|same channel| T
  Q -->|email| C[Customer]
```

It copies what already works for payments and suppliers:

1. **One channel adapter per company,** in a new folder `apps/api/src/leads`: check the signature, read the event, send an answer, say how long we may still answer. The rest of the code does not know which company it is.
2. **Webhooks** go to `/v1/webhooks/channels/:code`. The API checks the signature on the raw body, stores the event once and answers at once. The worker does the rest. One call from Meta can hold several messages, so each message is also stored only once, by its own ID.
3. **Answers go through the outbox.** If the company does not say whether an answer arrived, we do not send it again by ourselves. Staff see "Not confirmed" and decide.
4. **Channels are off until staff switch them on** in Settings, and appear only when their keys are in the secrets manager. Local work uses a pretend channel.
5. **Alerts:** a channel's access has ended, webhooks stopped arriving, or a lead has waited longer than your target.
6. **Pictures and voice messages** show as "Sent a picture. Open it in Instagram" until there is file storage.

### API

| Route | Does | Permission |
|---|---|---|
| `POST /support` (exists) | Makes a lead or a ticket, by topic. The answer looks the same as today, with a reference | Public |
| `GET /ops/leads`, `GET /ops/leads/:id` | List and one lead | `leads.view` |
| `POST /ops/leads` | Add lead | `leads.edit` |
| `PATCH /ops/leads/:id` | Details, owner, status, follow-up date | `leads.edit` |
| `POST /ops/leads/:id/replies`, `/notes` | Answer, staff note | `leads.edit` |
| `POST /ops/leads/:id/ticket` | Move to Support | `leads.edit` and `support.edit` |
| `POST /ops/leads/:id/merge` | Same person as another lead | `leads.edit` |
| `GET /ops/reports/leads` | Report by channel | `leads.view`. Sales need `finance.view` |
| `GET` and `POST /webhooks/channels/:code` | The company's address check, and its events | Signature |

`POST /support` must recognise the topic by a fixed code, not by its English words. The website and app send only the words today, so both change with it.

### Roles

| Role | Leads |
|---|---|
| Super Administrator, Operations Manager, Marketing Manager | View and edit |
| Operations Staff, Customer Support | View and edit |
| Finance, Content | None |

Roles live in the database and the standard list is used only once, so the change needs a migration that adds the two permissions to existing roles.

### Database

```mermaid
erDiagram
  LEAD_CONTACT ||--o{ LEAD_IDENTITY : "writes from"
  LEAD_CONTACT ||--o{ LEAD : makes
  LEAD ||--o{ LEAD_MESSAGE : contains
  LEAD_IDENTITY |o--o{ LEAD_MESSAGE : sent
  STAFF_USER |o--o{ LEAD : "looks after"
  LEAD |o--o{ CUSTOMER_ORDER : "led to"
  LEAD |o--o| SUPPORT_TICKET : "moved to"
  CUSTOMER |o--o{ LEAD_CONTACT : "proved to be"

  LEAD_CONTACT { uuid id PK
    string name
    string email "lower case, not proved"
    string phone "not proved"
    uuid customer_id FK "set only when proved" }
  LEAD_IDENTITY { uuid id PK
    uuid contact_id FK
    string channel
    string account "our page or number"
    string external_id "their ID there" }
  LEAD { uuid id PK
    uuid contact_id FK
    string number UK "L-..."
    string status
    string source "first channel"
    string source_detail "page, plan or advert"
    string lost_reason
    string destination
    date travel_from
    uuid staff_id FK
    date follow_up_on
    timestamp last_customer_message_at
    timestamp first_answered_at
    string link_code UK "in the plan link" }
  LEAD_MESSAGE { uuid id PK
    uuid lead_id FK
    uuid identity_id FK "empty for notes"
    string channel
    string account "our page or number"
    string kind "customer, reply or note"
    string external_id "the company's message ID"
    string delivery "queued, sent, failed or unknown"
    string text
    timestamp at }
  CUSTOMER_ORDER { uuid lead_id FK "new" }
  SUPPORT_TICKET { uuid lead_id FK "new, unique" }
```

| Guarantee | How |
|---|---|
| A repeated webhook adds nothing | Unique `(channel, account, external_id)` on messages |
| One profile is one contact | Unique `(channel, account, external_id)` on `lead_identity` |
| Two messages at once don't make two leads | Partial unique index: one lead in `new` or `talking` per contact |

## Rules to keep

1. **A profile name proves nothing.** Staff never give order details, QR codes or activation codes in a chat. They send the "Find my order" link, which checks the email address.
2. **We never join two people by ourselves** because a typed email or phone number matches. The page suggests it, and a person decides.
3. **Asking a question is not a yes to offers.** Leads never enter customer groups or mailings unless they agree separately.
4. **The contact form still never says** whether an order, a ticket or a lead exists.
5. **Personal data has an end.** Leads that didn't buy are deleted after 12 months (proposal), and spam after 30 days. The stored webhook body is emptied once its messages are saved.
6. **Deleting an account also deletes the person's leads.** A person without an account can ask, and staff have a **Delete this person** button.
7. **Every change is in the audit log,** without the words of the conversation.
8. **The privacy policy must name these channels** before the first one is connected.

## Phases

| Phase | Delivers | Needs from outside | Done when |
|---|---|---|---|
| **L1. Leads in Operations** | Leads page, website and app enquiries, Add lead, plan links, automatic Won, dashboard count, report, roles, deletion | Nothing | Staff take an enquiry from the website to a paid test order, and add one from Instagram by hand |
| **L2. Facebook and Instagram** | Messages arrive and are answered in Operations | Public server, Meta developer app, business verification, probably Meta's review | A real message on each is answered from Operations |
| **L3. WhatsApp** | The same, and the number on the website and in the app | L2's verified business, a number, a payment card | The same |
| **L4. TikTok** | The same, directly or through a partner | TikTok's approval, and proof that Nepal is supported | The same, or a written decision to keep adding by hand |
| **L5. Advert forms** | Filled-in forms become leads | Running adverts, and Meta's `leads_retrieval` permission | A test form arrives |

L1 does not wait for anything and does not hold up the launch. If WhatsApp brings the most enquiries, L3 can come before L2.

**Tests.** A pretend Meta and a pretend TikTok, as with Airalo: wrong signature, the same message twice, several messages in one call, messages out of order, two at once, an answer after the time has run out, an answer that times out, access that ended. In a browser: the L1 journeys for each role.

**When L1 is built,** also update the [staff guide](12-staff-guide.md), the trial-day list and `openapi.json`, and remove "planned" from the [diagrams](archify/README.md#leads).

## Decisions for the business

| Decision | Our proposal |
|---|---|
| Who answers leads, and in which hours | Customer Support, with Marketing helping |
| How fast to answer | Within 1 hour in working hours. An alert after that |
| New WhatsApp number, or one you already use | A new number |
| Order of the channels | The one with the most enquiries today goes first |
| How long to keep leads that didn't buy | 12 months. Ask the lawyer |
| A ready-made shared inbox instead of L2 to L4 | No: it costs monthly and holds customer data elsewhere. Look again for TikTok only, if a partner is required |

## You can start now

These take the longest and need only you:

- [ ] Create or confirm the Facebook Page, Instagram professional account and TikTok business account, all owned by the company and not by one person
- [ ] Create a Meta business portfolio and start business verification with the company's papers
- [ ] Get a phone number for WhatsApp
- [ ] Ask TikTok if a business in Nepal can use its Business Messaging API, and if a partner is needed
- [ ] Count last month's enquiries on each channel, to choose the order

Keys go straight into the secrets manager, never into chat or email.
