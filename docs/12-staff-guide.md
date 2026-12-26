# 12. Staff guide

For people who run SIMrayu day to day. No technical knowledge needed.

| Portal | For | Local address |
|---|---|---|
| **Operations** | Orders, money, support, plans, prices, staff | http://localhost:3001 |
| **CMS** ("Content") | The words on the website | http://localhost:3002 |

The green bar at the top tells you which system you are in. If it says "Test copy", no real money moves.

## Sign in

1. Enter your work email and the first password an administrator gave you.
2. The first time, scan the code with an authenticator app such as Google Authenticator, then enter the 6 digits.
3. Change your password: press your name at the top right.

After that, each sign-in asks for your password and a new code. **Lost your phone or password?** An administrator helps you under **Staff and roles**.

You see only the pages your role needs. If something is missing, ask an administrator.

## Every morning in Operations

1. **Dashboard:** read the alerts, then work through "Needs a person". Press "Mark as done" on an alert once it is handled. An alert that a payment company **is not answering** needs nothing from you: we keep asking, and it closes by itself.
2. **Bank transfers:** check each one against the bank statement.
3. **Refunds:** approve or decline requests.
4. **Support:** answer "To answer".

## When something goes wrong

| You see | What it means | What to do |
|---|---|---|
| **Fulfilment failed** | The customer paid, and the supplier refused | Open the order. Try the supplier again, or request a refund |
| **Unknown** at the supplier | The supplier didn't answer clearly. An eSIM may exist | **Ask the supplier first.** Press "Supplier has no such order" only when they confirm it. Then you can try again |
| **This payment needs a decision** | The amount or reference doesn't match | Accept it, or give the money back |
| **Ordering is paused** | The supplier has no credit or blocked us | Fix the cause, then resume under **Suppliers**. Paid orders wait and then continue |
| Customer can't find their QR code | | Open the order and press "Send eSIM email". You never see the QR code yourself |

## Money rules

- **Two people** are needed for every refund, and for any bank transfer that staff typed in. The system refuses if you try to approve your own.
- **A receipt picture is not proof.** Approve a transfer only when the money is on the bank statement.
- **Refunds:** within 30 days and before any data is used, unless we failed to deliver. The page shows these facts for you.
- **"To be sent by hand":** send the money first, then enter its reference. All eSewa refunds and part refunds for Khalti are sent this way.
- **Compare statements:** download the payment company's statement as CSV and compare it, best once a day. It lists what doesn't match and changes nothing.
- **Credit from the supplier** is separate from refunding the customer. Suppliers answer by email; record the answer under **Refunds**.

## Plans, prices and discounts

- **Pricing and rates:** type a new markup and see the effect before you save. No price goes below the lowest margin. Orders already placed keep their price.
- **Catalogue:** hide or show a plan, rename it, or set your own price for it.
- **Suppliers:** press "Update plans now" to fetch new plans. Match any new country, then add the plans you want. They start hidden.
- **Promotions:** create a discount code with a last day and a limit on uses.

## Friend codes

A customer shares a code. A friend saves on a first order, and later the customer gets a thank-you code by email.

- **Set the offer first,** under **Friend codes**, then switch it on. It is a promise to customers.
- **The thank-you waits** (30 days unless you change it), so a refunded order earns nothing.
- **Misuse,** such as a code on a coupon site: switch that one code off and write why.

## Customer groups

Under **Customer groups**, find customers by what they bought, when they last ordered and when they joined. Groups update by themselves. Guests are not counted.

- **"Download addresses" gives only people who agreed to offers.** Each download is saved in the audit log.
- **Put each person's own "stop" link in every offer.** It is in the file.
- **Download again before each mailing,** and delete the file afterwards. Someone may have stopped since.

## Support

Messages come from the website's contact form. If the order number doesn't belong to the sender's email, the page warns you: **don't share order details.** Your answer goes out by email, and a reply comes back to the same conversation. Use "Note for staff" for anything the customer shouldn't see.

## Writing for the website

1. Open the text, or press **New blog post**.
2. Write. Leave an empty line between paragraphs. Start a line with `##` for a heading.
3. **Save draft**, then **Send for review**.
4. A content manager presses **Publish**, or picks a time and presses **Schedule** (Nepal time).

- The website changes within about a minute.
- Editing a published page doesn't touch the website until you publish again.
- Every save is kept under **Past versions**, and any of them can come back.
- **Policies** can be published only with the name of the lawyer who approved that exact text. Until then the website shows a draft with a warning.
- **Homepage:** change the opening words, and hide or move sections.
- **Questions** and **Destination pages:** the order of questions and the words on a destination page change on the website at once, without review.

## Testimonials

Under **Testimonials** (CMS), you see what customers agreed to share. Only real customers count.

**From the feedback form:** a comment appears here by itself when the customer ticked the box. Check that it holds no phone number or other private detail, then press **Publish**.

**From an email or a message,** add it yourself:

1. Ask the customer in writing if we may show their words, a name and where they travelled. Keep their answer.
2. Enter the order number, **their exact words**, the name they agreed to and where their answer is kept.
3. A content manager checks it and presses **Publish**.

- **Never offer a reward for a good review.**
- The homepage section appears when three are published, and shows the newest six.
- **If a customer changes their mind,** press **Take down**, then **Remove**. The words are deleted for good.
- If the page says the homepage section is switched off, tick "What travellers say" on the homepage and publish it.

## Feedback

**Feedback** (CMS) lists every rating customers sent after a trip, with the average. **It is private** unless the "Testimonial" column says otherwise, so don't quote it elsewhere.

Customers reach the form from an email when their plan has ended, or from their order page once they have used the eSIM. Switch the email on or off in Operations, under **Settings**, **Feedback emails**. **Ask the lawyer before switching it on.**

## The phone app

**Banners** (CMS). Press **New app banner**. Give it a title and a short text. You can add the address of a picture we may use, and a page it opens, such as `/destinations/japan`. It appears on the app's Home screen after you publish it. **Take down** removes it.

**Featured plans** (Operations, Catalogue). A plan marked as featured also appears on the app's Home screen under "Picked by our team".

**Notice and oldest version** (Operations, Settings, Phone app). A notice shows at the top of Home until the customer closes it. **Raise the oldest version only when the newer one is in the store.** Customers on older versions can't open their eSIMs until they update.

**Deleted customers.** Customers can delete their account in the app or on the website. Their orders then say "Deleted customer", and their support messages are gone. This can't be undone.

## Who can do what

Default roles are in [document 3](03-architecture.md#default-roles). An administrator can change them under **Staff and roles**. When someone leaves, switch them off there the same day: they are signed out at once. Everything staff change is kept in the **Audit log**.

## Trial day

Phase 6 is finished when staff get through this without a developer:

- [ ] Two people sign in and set up two-factor sign-in
- [ ] Place a test order on the website and find it in Operations
- [ ] Approve a bank transfer
- [ ] Compare a statement
- [ ] Request a refund as one person, approve it as another
- [ ] Place an order with "Paid, plan is sold out" on the test payment page, then resolve it
- [ ] Send a message from the contact form, answer it, and reply to the answer
- [ ] Create a discount code and use it
- [ ] Get a friend code on the website, and buy with it as someone else
- [ ] Make a customer group and download its addresses
- [ ] Hide a plan, check the shop, show it again
- [ ] Write, review and publish a blog post, then take it down
- [ ] Change the homepage headline and put the old one back
- [ ] Export the month's report
