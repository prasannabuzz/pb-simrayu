# 10. Phase 2 prototype

The prototype was a customer website, an Operations portal and a CMS with sample data. **Since 24 December 2026 all three use the real backend** ([document 11](11-backend.md)); only the designs in the `preview` folder still use sample data. The website is built from Concept J, one of ten designs.

## Run it

| App | Command | Address |
|---|---|---|
| Website | `npm run dev:web` | http://localhost:3000 |
| Operations | `npm run dev:ops` | http://localhost:3001 |
| CMS | `npm run dev:cms` | http://localhost:3002 |
| Design index, all nineteen designs, and the earlier Operations and CMS | `npm run preview` | http://localhost:3003 |

The design index opens Concept A at `/concept-a`, Concept B at `/concept-b`, and so on to Concept S at `/concept-s`. The earlier Operations and CMS are at `/ops` and `/cms`. It also uses ports 3201 to 3221.

Run `npm install` once first. To check everything: `npm run build` and `npm run build:preview`, then `npm test`, `npm run check:pages` and `npm run check:flows` (the last two need Chrome).

## The website

- **Build new work in `apps/web`.** It started as a copy of Concept J on 23 December 2026. Its addresses have no `/concept-j`, and since 24 December 2026 it uses the real backend instead of sample data ([document 11](11-backend.md)).
- **Leave `preview/web/concept-j` as it is.** It records the design that was chosen.
- **`packages` is shared.** A change to shared components or page text there also shows in the preview designs. Sample data and prices there no longer affect the website.
- **Checks:** `npm run check:flows -- site` and `npm run check:pages -- web`. They need the services running (`npm run services`). Journeys that buy or sign in are in `scripts/site-flows.mjs`; the rest are shared with Concept J.
- Notes on Concept J below also apply to the website.
- **`packages/kit` holds the chosen look:** buttons, cards, dropdowns, background shapes and the portal frame. The website, Operations and the CMS use it, so a change there reaches all three. The preview folder does not use it.

## Operations and CMS

Redesigned on 24 December 2026 to match the website. The earlier versions are kept in `preview/ops` and `preview/cms`.

- **Same look as the website:** light top bar, search box, white cards with soft shadows, round buttons, SIMrayu's own dropdowns, and a dark panel for the most important number.
- **The menu stays down the side** because Operations has 15 pages. On phones there is a tab bar with four pages, and a Menu button opens the rest.
- **The search box is new.** In Operations it finds orders (by number, customer name or email) and pages. In the CMS it finds content and pages.
- **On phones and other narrow windows, each table row is a card,** so tables do not scroll sideways. A Sort button replaces the column headings.
- **The CMS now matches the website's content.** Homepage lists the website's real sections. Publishing there changes the website (Phase 6).
- Date and time fields still use the browser's own picker.
- **Checks:** `npm run check:flows -- portals`, `npm run check:flows -- before` (the earlier versions), and `npm run check:pages -- ops cms`.

## Website design concepts

| | Concept A: the shop | Concept B: the guide | Concept C: the map | Concept D: the window seat | Concept E: the chat | Concept F: the calendar | Concept G: the marketplace | Concept H: the mountain view | Concept I: the best of three | Concept J: the light one |
|---|---|---|---|---|---|---|---|---|---|---|
| Idea | Browse places and plan cards | Finish a sentence about the trip, get one suggested plan | Put your stops on a map from Kathmandu, then compare one eSIM for the whole trip with one for each place | Every place is a photo behind a plane window; more data raises the blind | Answer a few messages; the QR code arrives in the same chat | Mark the days away; each plan fills in the days it covers | A search on every page, then packages grouped by length | Mountains and photo cards, then plans as wide rows | B's sentence and suggested plan, on A's waves, with G's search box and white cards | Concept I on G's pale page, with A's phone check and no waves |
| Choosing a plan | Filters, cards, a page per plan | Six rising bars, details on the same page | Price lines that open, on the same page | Size buttons, or drag the blind, on the same page | Tap a size in a message, or answer two questions for a suggestion | A list beside the trip; days without data are ruled out | Radio rows under an illustration; the price stays at the bottom | Filter pills, then a page per plan | B's rising bars under G's drawing of the place, details below | Same as I |
| Checkout | One page | Three steps, one open at a time | One short form; the payment buttons are the last step | Same as C, beside a window that is almost shut | One question at a time in the chat, any answer can be changed | One form beside the days being paid for | Two cards beside an order summary | One card beside a photo and the total | B's three steps in cards, beside G's order summary | Same as I |
| Phone menu | Menu button | Bar at the bottom of the screen | Menu button | Menu button | Menu button | Menu button | Menu button; the search stays at the top | Bar at the bottom of the screen, and a menu button | Bar at the bottom of the screen; the search stays at the top | Same as I |
| Code | `preview/web/concept-a` | `preview/web/concept-b` | `preview/web/concept-c` | `preview/web/concept-d` | `preview/web/concept-e` | `preview/web/concept-f` | `preview/web/concept-g` | `preview/web/concept-h` | `preview/web/concept-i` | `preview/web/concept-j` |

- All ten use the same plans, prices, orders and page addresses. The bar at the top switches to the same page in the others.
- **Concept B's data estimates are ours:** 0.3 GB a day for maps and messages, 0.6 for social and browsing, 1.2 for video. They need checking before launch (`packages/mock-data/src/suggest.ts`).
- **Concept C's map shows land only, with no country borders,** so it takes no side on disputed ones. Outline: Natural Earth 1:50m (public domain). Dots mark one main city for each country (`preview/web/concept-c/lib/map.ts`). Everything on the map is also in the list beside it, for keyboard and screen reader use.
- **Concept C sells one eSIM at a time.** Separate eSIMs for a trip are bought one by one; there is no basket. Trip logic: `packages/mock-data/src/route.ts`.
- **Concept D's blind is a size cue, not a scale.** Each size raises it by a set step; Unlimited opens it fully and still shows its fair-use text. The size buttons do the same job for keyboard and screen reader use.
- **Concept D's photos** come from Unsplash under the Unsplash License: free for commercial use, credit not required (we credit them on the About page anyway). List and sources: `preview/web/concept-d/lib/photos.ts`. To replace one, put `<country code>.jpg` files in a folder and run `node scripts/photos.mjs <folder>`. The license covers the photo, not the building or people in it. **Before launch, check** the Kuwait Towers, Gardens by the Bay and Sydney Opera House photos, and people in the Doha photo, for commercial use.
- **To check one part only:** `npm run check:flows -- c` (or any of `a` to `j`, `site`, `portals` or `before`). The parts can run at the same time. Page checks take app names: `npm run check:pages -- concept-g`.
- **Concept E's chat is not an AI and not a person.** Replies are fixed, and the header says "Automatic replies". "Ask a person" opens the contact page. Its "Help me choose" uses the same data estimates as Concept B.
- **Concept F checks days, not data.** It suggests the cheapest plan that lasts the whole trip and shows the average data per day, but it does not judge whether that is enough. Trips can be up to 90 days. Plans whose days start on installation are marked to install on the day of travel. Logic: `packages/mock-data/src/trip-days.ts`.
- **Concept F keeps trip dates in the browser only.** If it is chosen, Phase 3 needs optional trip dates on an order, and the privacy policy must mention them.
- **Concepts G and H borrow a layout, nothing else.** The owner asked for designs similar to airalo.com (G) and esim.visacompassnepal.com (H). Only the arrangement of the pages follows them. The words, colours, logo, drawings and code are SIMrayu's own. Airalo is the planned first supplier and Visa Compass sells to the same customers, so if either is chosen, move it further from the original before launch.
- **Concept G's front page leads with the sample code FIRSTTRIP.** It works at checkout in the prototype. Replace it with a real offer, or with a plain heading, before launch.
- **Concept H's mountains are drawn by `scripts/mountains.mjs`,** not photographed, so they need no licence. They show no real peak. Its country photos are Concept D's, with the same credits and the same checks still to do before launch.
- **Concept I mixes A, B and G,** as the owner asked. From A: the dark green waves, the departures list, "What takes you abroad?" and the promises. From B: the trip sentence, the rising bars, the three-step checkout and the phone tab bar. From G: the search box on every page, the white cards, the drawings and the phone check. It leaves out G's large green panel and sample offer, so it looks less like airalo.com. It uses Concept B's data estimates, which still need checking, and no photos.
- **Concept J is Concept I with three changes the owner asked for.** The dark green top with waves is gone, and so are the dark menu bar and the footer wave. The phone check is Concept A's, on the front page and on its own page: search for a phone or pick it from lists, and say where it was bought. The background is Concept G's pale page with loose shapes, which are hidden on phones. Everything else works as in Concept I, including the data estimates that still need checking.
- **Concept J keeps its menu within reach when you scroll, as Concept G does.** Once the row of links scrolls away, a Menu button joins the top bar and opens the links, the currency switch and the account buttons in a side panel. On phones the search row stays, with the leaf and the Menu button beside it, and the tab bar is still at the bottom. The Figma copy shows this on the front page only.
- **Concept J has Sign out in the header**, where Sign in sits for guests, on every page. It is also in the menu panel. On phones under 360 px wide it is only in the panel. The other concepts keep it on the account page.
- **Concept J has its own sign in, sign up and forgot password forms** (`preview/web/concept-j/components/field.tsx`). The password box works here, unlike in the other concepts, with a button to show what was typed. Nothing typed in it is checked, sent or saved. The 8-character minimum is a proposal for Phase 3. The link in the reset email opens `/reset-password`, where someone chooses a new password. An expired or used link has its own message (`/reset-password?expired=1`). In the prototype, both open from the "Check your email" screen. How long a link lasts is a Phase 3 decision. The Figma copy has all of these screens.
- **Concept J has its own dropdowns** (`preview/web/concept-j/components/dropdown.tsx`), not the browser's. Places show a flag and lowest price. On a phone the list opens as a sheet from the bottom. The arrow keys, typing a name, Enter, Escape and Tab all work. The other concepts still use the browser's dropdowns.
- **Concept K is Concept J in the colours and logo of brand guidelines v3.0 (Rhododendron)**, made to try another colour theme. Layout, words and journeys are the same. All its colours are at the top of `preview/web/concept-k/app/globals.css`; the drawings have their own in `components/scene.tsx`. Its logo files are in `brand/trials/v3-rhododendron`. Green is kept for the logo, plants in the drawings, and things that are done, connected or left to use.
- **Concept L is Concept J in the colours and logo of brand guidelines v4.0 (Indigo Dusk)**, made in the same way as Concept K, with its logo files in `brand/trials/v4-indigo-dusk`. The Buy button on dark panels is Apricot, because Indigo hardly shows on Ink.
- **Concept M is Concept J in the colours and logo of brand guidelines v6.0 (Ocean Coral)**, made in the same way, with its logo files in `brand/trials/v6-ocean-coral`. The Buy button on dark panels is Coral. Secondary text is `#50677a`, slightly darker than the guide's Slate, which is too light to read on Foam.
- **Concept N is Concept J with neutral pages and the logo's own greens (Forest and Emerald) as accents.** The owner found J to M each overpowered by one colour. Pages, panels and dark sections are neutral. Forest is for buttons, links and the chosen size, Emerald for things that are done or left to use, and the brand's Lime, which is not in the logo, for the Buy button on dark panels. The drawings use natural colours. It keeps the official logo files in `brand/logo`.
- **Concept O is an exact copy of Concept J with natural colours in the drawings.** Only `components/scene.tsx` differs, and it uses the same drawing colours as Concept N. The page, panels, buttons, logo and background shapes are Concept J's.
- **Concept P combines Concepts N and O.** From N: the near-white page, warm grey for large panels, and the pale blue and sand background shapes. From O: deep green headings and dark panels, the green buttons, and the natural drawings. Mint is kept for small things that can be pressed or that show a state, such as plan sizes, tabs and data left.
- **Concept Q is a second try at Concept N's idea, with more life.** Pages stay neutral, and Forest and Emerald from the logo still mark actions and progress. Large panels are pale sky, small controls are cream, and the Buy button and accents are the yellow of the sun in the drawings. That yellow is not in the brand guidelines.
- **Concept R is Concept Q without its pale yellows**, which the owner did not like. Small controls are a cool light grey, the page is a cooler white, and the sand background shapes are a pale leaf green. The sky panels, the logo's greens, the drawings and the yellow Buy button are Concept Q's.
- **Concept S is Concept J with new colours and an illustrated footer.** The owner asked for a footer like airalo.com's, where the logo is very large and has people in it. Only that idea is borrowed. The logo's outlines are the official white file's, and the travellers, the Himalayan monal, the rhododendrons and the mountains are our own drawing (`preview/web/concept-s/components/signpost.tsx`). Airalo is the planned first supplier, so decide whether the likeness is acceptable before launch. The greens are Concept J's, the pages are pale sky, the accent is marigold, which is not in the brand guidelines, and the drawings are Concept O's. The policy links moved to a row under the logo. It has no "Apply Theme" button, because a theme changes colours only and the footer is a layout change.
- **Concepts J to R can be used on the website with one button.** On the design index, "Apply Theme" writes the letter to `apps/web/theme.json` and copies the logo that belongs to it. A website running with `npm run dev:web` changes at once. Customers see it after `theme.json` is committed and released, so switching back works the same way. The button works only on the computer that runs the preview.
- **The website's themes are in `apps/web/app/themes.css`.** They change colours, drawings and logo, not layout or words. New website code should use colour names by job, such as `bg-panel`, `text-haze` and `bg-good-soft` (`packages/kit/src/theme.css`), so it follows every theme. `npm run check:pages -- web` checks reading contrast in all nine.
- **The mobile app follows the same `theme.json`**, so it always matches the website. An app running with `npm run dev:mobile` changes by itself. The app icon and launch screen, which differ only in K, L and M, change when the app is built again. Customers get a new theme with an app update, so the website can change some days before their app does. After changing `apps/web/app/themes.css`, run `npm run assets -w @simrayu/mobile`; a test fails if this is forgotten, and also checks reading contrast in all nine.
- **Operations, the CMS and emails do not follow the theme.** With K, L or M the website and app have a different logo from them.
- To refresh the pictures on the index: `npm run build:preview`, `npm run shots`, then `npm run build:preview` again.

## What is real and what is sample

This describes the designs in the `preview` folder.

| Real | Sample |
|---|---|
| Logo, colours, fonts | Plans, costs, prices, network names |
| Price calculation and limits (document 7) | Orders, customers, tickets, sales figures |
| Order states and labels (document 8) | Payment and supplier results: you choose them on the test payment page |
| Country and region names | QR codes: they contain a plain "not a real eSIM" message |

- Website orders are saved only in the browser that made them. Operations and CMS changes disappear on reload.
- The previews do not share data. An order placed in one does not appear in the earlier Operations.
- Roles are shown but not enforced in the earlier Operations and CMS.
- Policies are layout drafts, not legal text.

## Decisions made while building

- **Nepal is not sold as a destination** until the telecom authority question is answered (document 9).
- **Reviews are an empty placeholder.** No invented testimonials.
- **Bank cards are shown as not available yet.** Stripe and PayPal do not appear.
- **Prices are shown as final, with tax included.** This follows the suggestion in document 9 and still needs an accountant's confirmation.
- **Khalti, eSewa and bank transfer charge in NPR,** even when the customer browses in USD. Checkout shows both amounts.
- Red, amber and blue status colours are proposals. The brand guide does not define any.

## Code layout

| Folder | Contents |
|---|---|
| `apps/web` | Website |
| `apps/ops`, `apps/cms` | Operations and CMS |
| `packages/kit` | The chosen design's parts, shared by the website, Operations and CMS |
| `preview/ops`, `preview/cms` | Earlier Operations and CMS |
| `preview/index` | Design index |
| `preview/web/concept-a` to `preview/web/concept-s` | The nineteen designs |
| `packages/storefront` | Page text shared by the website and all designs; orders and currency for the designs |
| `packages/ui` | Shared brand theme and components |
| `packages/mock-data` | Sample data, price calculation, order states, tests |
| `scripts` | Logo copying, starting the designs, index pictures, photo sizes and the two browser checks |

## Figma copy

File: https://www.figma.com/design/FcCemVidfBLKOF72xfT3vJ (imported 2026-12-22).

Editable layers, not pictures: text in Outfit and Inter, vector logos and icons. It is a snapshot, so later code changes do not update it. The code prototype stays the reference. The website screens in this file are Concept A, and its Operations and CMS screens are the earlier design; the current ones have their own files, below. Concepts B, D, G, H, I and J have their own files, below. Concepts C, E and F are not in Figma.

| Figma page | Desktop | Phone |
|---|---|---|
| Customer website | 37 | 38 |
| Operations portal | 17 | 18 |
| CMS | 11 | 12 |

- **Click-through:** each page has a desktop and a phone starting point for Present mode. Links were checked in the file: none are broken and none jump between desktop and phone.
- **Colours:** the brand colours and the proposed status colours are variables in "SIMrayu colours". Matching colours on all three pages use them.
- **Components:** website header and footer, desktop and phone, to the left of the website screens. The signed-in Account header on desktop is separate because its content differs.

Limits:

- Links only move between screens. Filters, the NPR/USD switch, form fields and tabs without their own screen do nothing.
- Choosing Bank transfer on Checkout opens the bank transfer screen directly. In the code prototype you choose it and then pay.
- "Plan: India unlimited" is in the file but no link leads to it.
- Buttons, cards, form fields and the Operations and CMS menus are plain layers, not components.
- The currency switch outline is set on each header copy, so change it there as well as in the component.

### Operations and CMS, current design

Imported 2026-12-24, one file each: editable layers, a snapshot of `apps/ops` and `apps/cms` before Phase 6. The look is the same, but Phase 6 added sign-in, Settings and supplier pages, and removed Testimonials and Media, so the files are behind the code.

| Portal | File | Desktop | Phone |
|---|---|---|---|
| Operations | https://www.figma.com/design/kNXLpe9WkuN3RtIgUwPUrH | 55 | 56 |
| CMS | https://www.figma.com/design/9ANFJPtvN4oFAFRTGfNN7C | 44 | 45 |

- **Screens:** every page in the menu, plus search results, open lists, confirm boxes, mistakes and finished actions. Phones also have the open menu.
- **Click-through:** each file has a desktop and a phone starting point. Links were checked: none are broken, none jump between desktop and phone, and every screen can be reached from the first page.
- **Shared parts:** headers, side menus and phone tab bars that appear on two or more screens are components, to the left of the screens, one per state.
- **Colours:** "SIMrayu colours" variables, with the same names as the other files. Faint lines in the shared headers use plain pine with transparency instead.

Limits:

- Nobody can type in Figma. Clicking an empty field opens the filled-in screen where there is one; the search box opens one sample search.
- Orders SR-26412, 26411, 26410, 26407 and 26406 have their own screens. Other orders do nothing when clicked.
- Each open list has at most one choice that leads to a result. Most sorting, page and export buttons do nothing.
- Finished actions are shown on their own screen only: the counts and lists on other screens do not change afterwards.
- Buttons, cards and form fields are plain layers, not components. The small flags are pictures.

### Concepts B, D, G, H, I and J

Imported 2026-12-23, one file each. Same approach as above: editable layers, a snapshot of the code.

| Concept | File | Desktop | Phone |
|---|---|---|---|
| B, the guide | https://www.figma.com/design/BT7J3HL504SNjH7ScxoUJv | 47 | 47 |
| D, the window seat | https://www.figma.com/design/IOLdJmuqgaweeq4TVoUsDD | 46 | 47 |
| G, the marketplace | https://www.figma.com/design/GTZ9szUwVeXeVfYwwDKPJb | 52 | 52 |
| H, the mountain view | https://www.figma.com/design/Dg13niFUuTPjmFlSvdSE1l | 48 | 49 |
| I, the best of three | https://www.figma.com/design/rPmDBPEbvAW4VI25I4a3jz | 51 | 50 |
| J, the light one | https://www.figma.com/design/TxiZVFzqHmajSxOlkwgkML | 72 | 71 |

- **Click-through:** each file has a "Desktop website" and a "Phone website" starting point. Links were checked: none are broken, none jump between desktop and phone, and every screen can be reached from Home.
- **Shared parts:** headers, footers and phone tab bars that appear on two or more screens are components, to the left of the screens. There is one per state, such as each highlighted menu item. Parts used once stay on their screen.
- **Colours:** "SIMrayu colours" variables, with the same names in each file. Each file has its own set, so a change in one does not reach the others.

Limits:

- Only screens in the file are linked. Most countries have no screen of their own, so they do nothing when clicked.
- Filters, the NPR/USD switch, form fields, fold-out questions and Concept H's moving photos do nothing.
- Tab bars and the "Buy" bars that stay at the bottom of the site's window sit at the end of the page in Figma.
- Concept J has eight extra screens at each size: seven open dropdowns and the phone search. Picking another choice does not change the page: on desktop only the current choice closes the list, on phones any row does. The exception is the phone check, where Apple, then iPhone 15, leads to the answer. "Where was it bought?" and the dropdowns on the plan pages do not open.
- Concept J's forms are shown as separate screens: empty, with mistakes, filled in and finished. In Figma nobody can type: clicking an empty field opens the filled-in screen. The show-password button does nothing.
- Concept J's scrolled top bar and open menu are drawn for the front page only, at each size. Scrolling in Figma does not bring the Menu button in, so these screens have their own starting points: "Desktop menu after scrolling" and "Phone menu after scrolling".
- In Concepts G, I and J, the faint lines in the shared headers use plain pine with transparency, not the colour variable, because the variable made them solid in the copies.
- In Concepts B, I and J, choosing Bank transfer opens its screen directly and skips the confirm step.
- Concepts D and H contain the Unsplash photos, so the photo check before launch covers these files too.
