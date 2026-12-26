# 14. Mobile app: design

The brand comes from [document 1](01-brand-and-design.md) and the guidelines PDF. The look comes from the website (Concept J): Mist background, white rounded cards, heavy Outfit headings. The app keeps these and changes how you move around.

## Three ideas

1. **Before you buy, the app is a shop. After, it is a travel tool.** With an eSIM on the account, Home opens with that eSIM and its next step.
2. **The trip sentence.** "I'm going to **Thailand** for **a week**, mostly for **maps and messages**." On the website the words open lists. In the app they open sheets from the bottom, within reach of a thumb.
3. **Rising bars mean progress or data left.** The logo's bars show the data on an eSIM and the steps of an order. Always with words or a number beside them.

## Tokens

Colours are generated from `brand/tokens.css`, so there is one source.

| Role | Colour |
|---|---|
| Background, cards | Mist, white |
| Text, quiet text, headings | Ink, `#48635A`, Pine |
| Main button | Forest with white, pressed: Pine |
| Button on dark | Lime with Pine |
| Chosen item | Mint with Pine |
| Problem, warning, information | Proposed values in the token file. Still need the brand owner's approval |

White on Emerald is for large text only. Colour is never the only sign of a status.

| Text | Font | Size / line |
|---|---|---|
| Display | Outfit ExtraBold | 34 / 38 |
| Title | Outfit ExtraBold | 26 / 30 |
| Heading | Outfit Bold | 20 / 25 |
| Body | Inter Regular | 16 / 24 |
| Label, button | Inter Semibold | 16 / 22 |
| Small | Inter Regular | 14 / 20 |

- **Space:** 4, 8, 12, 16, 24, 32, 48. Screen edge 20.
- **Corners:** card 20, input 14, sheet 28, button fully round.
- **Shadow:** one, soft, for cards. Sheets sit on a dimmed screen.
- **Large text:** all text grows with the phone's setting. Headings stop at one and a half times, and things side by side then go under each other.
- **Touch:** at least 48 by 48. The main button of a buying screen stays at the bottom, and hides while the keyboard is open.
- **Movement:** 150 to 250 ms. None when the phone asks for less movement. A light tap is felt when something is added or done, never for errors alone.
- **Light only at launch.** The brand guide has no dark version yet.
- **App icon:** Pine. **Launch screen:** the icon alone on Pine, as on page 17 of the guide.

## Finding your way

```mermaid
flowchart TB
  L[Launch] --> F{First time?}
  F -->|yes| O[Onboarding, can be skipped] --> H
  F -->|no| H
  subgraph Tabs
    H[Home]
    E[Explore]
    M[My eSIMs]
    R[Orders]
    P[Profile]
  end
  H --> D[Place and its plans]
  E --> D
  D --> V[Plan details]
  D --> X[Compare] --> V
  V --> C[Checkout]
  C --> PAY[Payment sheet] --> S[Order progress]
  S --> I[Install guide]
  M --> ES[eSIM details] --> I
  ES --> T[Top up] --> C
  R --> S
  P --> A[Account, currency, messages, help]
```

- Tabs use the system's own tab bar. Each tab remembers where you were.
- Help is an icon at the top of Home. Messages join it in M6. Help is also on every order and eSIM.
- Buying needs no account. My eSIMs and Orders offer "Sign in" and "Find an order" to guests. Orders placed on this phone appear while their key works ([guest orders](13-mobile-architecture.md#guest-orders)).
- Checkout and installing cover the tabs, so nobody leaves by accident. Leaving asks nothing if nothing is lost.

## Buying

```mermaid
flowchart TB
  T[Trip or search] --> P[Choose a plan] --> Q{Phone supported?}
  Q -->|no| N[Explain why]
  Q -->|not sure| U["How to check<br/>dial *#06#"] --> C
  Q -->|yes| C["Checkout<br/>guest or signed in"]
  C --> H{"Price still held?<br/>15 minutes"}
  H -->|no| NP[Show the new price] -->|agree| C
  H -->|yes| S["Payment sheet<br/>secure browser"]
  S -->|closed or paid| V{Verified by the server?}
  V -->|not paid| S
  V -->|pending| W["We're checking your payment<br/>do not pay again"] --> V
  V -->|yes| G[Getting it ready]
  G -->|slow| L[Your payment is safe] --> G
  G -->|delivered| R[eSIM is ready] --> I[Install guide]
```

## Screens

| Screen | Contains | When something is missing |
|---|---|---|
| **Onboarding** | Three pages: find a plan, install it, stay connected. Skip, sign in, start | The four pages asked for are joined into three, to keep it short |
| **Home** | Current eSIM and next step; trip sentence with a suggested plan; popular places; several countries; offers; recent places; help | Parts and their order come from the CMS. No offers: the part is not there |
| **Explore** | Search with suggestions as you type; Popular, One country, Several countries | "A plan for several countries may still cover it" |
| **Place** | Drawing, flag, plans as cards, filters, Compare | Filters that match no plan offer "Clear filters" |
| **Plan** | Data, days, price, network, when days start, calls and texts, hotspot, top-up, refund rule, phone check | "Not confirmed" where the supplier did not say |
| **Compare** | Up to three plans side by side | |
| **Phone check** | This phone first, found by itself; then search; carrier lock | "Not on our list yet", and how to check with *#06# |
| **Checkout** | Contact details, code, price, way to pay, two confirmations | Price ran out: shows the new price before paying |
| **Order progress** | One line from payment to landing, as on the website | Slow: "Your payment is safe. You can close the app" |
| **My eSIMs** | Cards with bars and status; All, Ready, Active, Ended | "Ended" joins expired and used up. Each card says which |
| **eSIM** | Data left, days left, time of the figure, Install, Top up, Help | Actions that cannot work are not shown |
| **Install** | Steps below | |
| **Orders** | Number, place, amount, payment and delivery status; receipt; refund request | |
| **Profile** | Details, currency, offer emails, password, friend code, policies, delete account | Messages come in M6, and unlocking with face or finger in M7 |
| **Help** | Questions, install fixes, contact with the order filled in | WhatsApp appears when a number exists |

Loading shows the shape of the coming content. Every failure says what happened, whether money moved, and what to do next.

## Installing, step by step

One question on each screen, with rising bars for progress.

1. **Your phone.** "iPhone 15 supports eSIM." If unsure, how to check.
2. **Wi-Fi.** Checked by the app. Warns, but does not stop.
3. **When.** "This plan's days start when you connect abroad" or "wait until just before you travel".
4. **Install.** The large button is "Install on this phone". Below it: "Enter it by hand" and "Use another screen". **The QR code is never the first choice, because a phone cannot scan its own screen.**
5. **Did it install?** Yes, or "I need help" with fixes.
6. **When you land.** Choose the eSIM for mobile data and switch on roaming for that line only. This page works offline and can be opened again from the eSIM.

```mermaid
flowchart TB
  A[Your phone] --> B["Wi-Fi<br/>warns, never stops"] --> C[When to install]
  C --> D["Get the codes<br/>marks the order as delivered"]
  D -->|first choice| E[On this phone]
  D --> F[Enter it by hand]
  D --> G["Use another screen<br/>QR code"]
  E --> H{Did it install?}
  F --> H
  G --> H
  H -->|yes| L["When you land<br/>data and roaming on"] --> M["Active<br/>supplier reports use"]
  H -->|no| X[Fixes for this phone] -->|still stuck| Y[Contact us]
```

Steps differ for iPhone, Samsung, Pixel and other Android phones. Their exact menu names must be checked on real phones.

## Words

Plain, warm, next step first. The website's wording is reused.

| Say | Not |
|---|---|
| Your eSIM is ready | Provisioning complete |
| You have 2 GB left | Allowance nearly exhausted |
| We're checking your payment. Please don't pay again | Payment pending |

"Global connectivity. Nepali roots." is internal and never appears.

## Test data

Sandbox and mock orders carry **Test** on the order, the eSIM, the receipt and the QR code. A bar at the top of every screen says **Test shop** while the app uses an API on somebody's computer.

## Accessibility

- Works with VoiceOver and TalkBack, and with text at twice the size.
- Bars, flags and drawings have words beside them or are hidden from screen readers.
- Status changes on the order screen are read aloud.

## Different from the request

| Asked for | Proposed | Why |
|---|---|---|
| Destination photos | The website's own drawings | Photos need rights checked ([progress](PROGRESS.md)), and drawings load fast |
| Four onboarding pages | Three | You also asked for a short one |
| Filter "4G/5G" everywhere | Shown only when confirmed | You asked for no inaccurate details |
| Status "Installed" | "You installed it" | The app cannot see it |
