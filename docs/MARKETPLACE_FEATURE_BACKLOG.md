# Marketplace feature backlog

Date: 2026-12-22. **For review; not approved.** Order and tests are in [MARKETPLACE_FEATURE_ROADMAP.md](MARKETPLACE_FEATURE_ROADMAP.md).

**IDs:** `MP-01` to `MP-43` are new and don't clash with `T-01` to `T-38`, `DEF-` or `O-` items. When you approve an item, give it the next free task ID (from T-39) in [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) and note its `MP-` ID.

## Already planned, not repeated

Acceptance criteria for these are in `docs/QA_FIX_PLAN.md` on branch `docs/qa-fix-plan` (T-38: in the implementation plan).

| ID | Task | Suggested priority | Size |
|---|---|---|---|
| T-25 | Rate limiting | P0 | M |
| T-26 | Guest cash-order abuse guard | P0 | S |
| T-27 | Password reset | P0 | M |
| T-29 | Mobile header | P0 | S |
| T-24 | Security headers | P1 | S |
| T-28 | Email verification | P1 | M |
| T-31 | Sitemap, robots and not-found pages | P1 | M |
| T-33 | Upload limits by role | P1 | S |
| T-38 | PayHere marketplace payments | P2 | L |

## P0: before public launch

### MP-01 — Policy pages and recorded consent

- **What:** Terms, privacy, returns, delivery and prohibited-items pages. Shops accept the seller terms, with version and date saved.
- **Today:** No such pages in `src/app`; nothing records acceptance.
- **Size:** M. **Depends on:** Owner text checked by a lawyer.
- **Technical:** New consent table. Pages can be static; the return window is read at request time.
- **Accepted when:**
  - All five pages are linked from the footer; terms, returns and privacy are also linked at checkout.
  - The returns page shows the return window from settings, not a typed number.
  - A new shop can't apply without accepting the current seller terms; version and time are saved.
  - Existing shops are asked to accept once, and again when the version changes.

### MP-02 — Contact the shop and get order help

- **What:** WhatsApp and call buttons on the order page and shop page, with the order number already written, plus a platform help contact.
- **Today:** Shops see the customer's phone, but customers see no shop contact.
- **Size:** S. **Depends on:** Shop agrees to show a business number.
- **Technical:** New `Vendor` contact field. Links use the wa.me format, so no WhatsApp API is needed.
- **Accepted when:**
  - A customer who can see an order can open WhatsApp to that shop with the order number in the message.
  - The number shown is a business number the shop chose, never its private account phone by default.
  - Every page has a way to reach acyncravers.lk.
  - No phone number is shown for demo shops.

### MP-03 — Suspend a shop and hide rentals

- **What:** An admin can suspend or restore a shop, and hide a rental, with a reason.
- **Today:** `SUSPENDED` exists in the schema but no action sets it; admin can hide products and reviews only.
- **Size:** M. **Depends on:** None.
- **Technical:** Reuse `visibleVendorWhere`, `recordAudit` and the product hide pattern.
- **Accepted when:**
  - Suspending hides the shop, products and rentals at once and stops new orders and bookings.
  - Open orders, returns and the ledger stay usable, so customers are not stranded.
  - Suspend, restore and rental hide need a reason and are written to the audit log.
  - The shop is told why.

## P1: first growth stage

### MP-04 — Shop logo and trust facts

- **What:** Logo, joined date, delivery area and return rules on the shop page.
- **Today:** `Vendor.logoUrl` exists but is never used; the page shows name, rating and description.
- **Size:** S. **Depends on:** Cloudinary keys.
- **Technical:** Column already exists.
- **Accepted when:**
  - A shop can upload and remove a logo and edit its description.
  - The shop page shows logo, member since, delivery fees and the return window.
  - Existing upload signing and ownership checks apply.

### MP-05 — Missing order messages

- **What:** Messages when a shop confirms and when it is delivered, with return and review links. Reminder to shops that haven't confirmed.
- **Today:** Messages exist for placed, shipped, cancelled and returns; none for confirmed or delivered.
- **Size:** S. **Depends on:** SMS and email keys.
- **Technical:** Extend `src/lib/notifications/`. Reminders need an hourly job; the current cron is daily.
- **Accepted when:**
  - Confirmed and delivered each send one message at most.
  - The delivered message gives the last day for a return.
  - A shop gets one reminder when an order waits longer than the set time.
  - A failed message never blocks the order.

### MP-06 — Photo reviews

- **What:** Up to 3 photos on a verified review.
- **Today:** Reviews are stars and text.
- **Size:** M. **Depends on:** Cloudinary keys, T-33.
- **Technical:** New review image table; separate upload folder.
- **Accepted when:**
  - Only a verified buyer can add photos, 3 at most.
  - Hiding a review hides its photos.
  - Photos load small first on mobile.

### MP-07 — Reviews from guest buyers

- **What:** A guest adds a past order to their account with order number and phone, then reviews it.
- **Today:** Reviews need `Order.customerId`, so guest orders can never be reviewed.
- **Size:** M. **Depends on:** T-25, T-27.
- **Technical:** Reuses the order lookup rule `phoneMatchesOrder`. Security-sensitive.
- **Accepted when:**
  - Order number and matching phone attach the order to the signed-in account.
  - An order that already has an account can't be taken over.
  - Wrong tries are limited and give one general message.
  - After attaching, a delivered item can be reviewed.

### MP-08 — Shop sales overview

- **What:** Sales, orders, average order, best sellers and cancelled orders for a period.
- **Today:** `/vendor/finance` has delivered totals for a period; no product or trend view.
- **Size:** M. **Depends on:** T-37 merged.
- **Technical:** Read-only queries. No visit tracking, so no conversion rate yet.
- **Accepted when:**
  - Totals equal the money report for the same period.
  - Shows best products, cancellations and returns.
  - A shop only sees its own data.
  - Readable at 360 px.

### MP-09 — Stock list and low-stock alerts

- **What:** Change stock for all options on one page, and get a daily alert when low.
- **Today:** Stock is changed one product at a time; no alerts.
- **Size:** M. **Depends on:** SMS and email keys for alerts.
- **Technical:** Save only if stock is unchanged since loading, or change by difference.
- **Accepted when:**
  - A shop edits many stock numbers and saves once.
  - A sale during editing is not overwritten.
  - One daily summary, not one message per item.
  - Each option can have its own low level.

### MP-10 — Shop holiday mode

- **What:** A shop pauses new orders until a date.
- **Today:** Only archiving each product, or leaving the plan to lapse.
- **Size:** S. **Depends on:** None.
- **Technical:** Add to `purchasableProductWhere`; plan time keeps running.
- **Accepted when:**
  - While paused, products stay visible but can't be bought, on the server too.
  - Rental requests are paused too.
  - Open orders, returns and commission continue.
  - Ends by itself on the chosen date.

### MP-11 — Shop performance measures

- **What:** Confirmation time, late shipping, shop cancellations, returns at fault and unpaid commission.
- **Today:** The data exists, but nothing adds it up.
- **Size:** M. **Depends on:** T-37 merged.
- **Technical:** Confirmation time needs a new `confirmedAt`; no true value exists for older orders.
- **Accepted when:**
  - Same figures for the shop and the admin.
  - Customer refusals are not counted against the shop.
  - No score is shown below a minimum number of orders.
  - No automatic penalty.

### MP-12 — Saved addresses

- **What:** Save, edit and choose delivery addresses.
- **Today:** `Address` table exists and checkout reads it, but nothing ever writes it.
- **Size:** S. **Depends on:** None.
- **Technical:** No schema change.
- **Accepted when:**
  - A signed-in customer can add, edit, delete and set a default address.
  - Checkout offers saved addresses, and saving a new one is optional.
  - Past orders keep the address they were placed with.

### MP-13 — Better search and filters

- **What:** Size, colour, in-stock and rating filters, best-match order, small spelling mistakes allowed.
- **Today:** Text match on name, description and shop; filters for category, shop and price.
- **Size:** M. **Depends on:** None.
- **Technical:** PostgreSQL trigram index; check Neon allows the extension.
- **Accepted when:**
  - Filters work together and stay in the link.
  - A one-letter mistake still finds the product.
  - Hidden and demo rules still apply.
  - Works without JavaScript as it does now.

### MP-14 — Related and recently viewed products

- **What:** Same category or shop on the product page, and items seen in this browser.
- **Today:** Neither exists.
- **Size:** S. **Depends on:** None.
- **Technical:** Browser storage, like the cart.
- **Accepted when:**
  - Related products are in stock and buyable.
  - Recently viewed stays in the browser and can be cleared.
  - No personal profile is stored.

### MP-15 — Shop for this event

- **What:** Admins link products and rentals to an event, shown on the event page.
- **Today:** Events have no link to products or rentals.
- **Size:** M. **Depends on:** None.
- **Technical:** Two link tables. Shops could suggest items later.
- **Accepted when:**
  - An admin can link and order products and rentals for an event.
  - Only public, buyable items show.
  - Ended events keep the page but drop the shopping section.
  - Product pages can show the upcoming event.

### MP-16 — Rental availability calendar

- **What:** Free and booked days before sending a request.
- **Today:** `availableQuantity` already works, but only after the request is sent.
- **Size:** S. **Depends on:** None.
- **Technical:** Read-only; no schema change.
- **Accepted when:**
  - Days without enough free items are marked.
  - Uses the same rule as booking.
  - Shows numbers only, never other customers' details.
  - Dates follow Sri Lanka time.

### MP-17 — Rental handover and deposit return

- **What:** Record handed out, returned, damage and how much deposit was given back.
- **Today:** Booking goes from confirmed to completed; the message says the deposit is settled directly with the shop.
- **Size:** M. **Depends on:** Owner rule on deposits.
- **Technical:** New statuses and fields. Keep out of the product ledger until the owner decides.
- **Accepted when:**
  - The shop records handover, return and deposit given back.
  - Keeping part of a deposit needs a reason.
  - The customer sees it and can ask for a review.
  - The site records money and doesn't claim to hold it.

### MP-18 — Courier tracking links

- **What:** Pick a courier from a list; the tracking number opens its tracking page.
- **Today:** Courier and number are plain text.
- **Size:** S. **Depends on:** Correct link for each courier.
- **Technical:** Settings list in code; check each link by hand.
- **Accepted when:**
  - Known couriers give a working link; others stay as text.
  - Old orders still show correctly.
  - Links open only addresses on our list.

### MP-19 — Order problem cases

- **What:** A case for 'not received', 'shop not answering' or a rejected return, with a time limit for the shop.
- **Today:** Admins review a return only after the shop rejects it.
- **Size:** M. **Depends on:** MP-01, MP-02.
- **Technical:** Must not write to the ledger directly.
- **Accepted when:**
  - A customer can open a case when the shop has not answered a return in the set time.
  - The shop's answer and the admin's decision are saved.
  - Refunds still go through the existing returns code.
  - The admin sees the oldest cases first.

### MP-20 — Report a product, shop or review

- **What:** Report button with a reason; admin list.
- **Today:** None.
- **Size:** S. **Depends on:** T-25, MP-03.
- **Technical:** New report table.
- **Accepted when:**
  - Anyone can report; reports are limited per visitor.
  - The admin can hide or dismiss, with an audit entry.
  - The reporter's identity is not shown to the shop.

### MP-21 — Monthly shop statement

- **What:** Monthly statement to print or download: sales, commission, coupons paid back, payments, balance.
- **Today:** The shop sees its ledger on screen; only admins have a CSV.
- **Size:** S. **Depends on:** T-37 merged.
- **Technical:** Read-only from the ledger; reuse `src/lib/finance/csv.ts`.
- **Accepted when:**
  - Opening balance plus entries equals closing balance.
  - Matches the admin report.
  - A shop can only download its own.

### MP-23 — Event search data and share buttons

- **What:** Event details for Google, and share by WhatsApp or link.
- **Today:** Products have search data; events don't. No share button.
- **Size:** S. **Depends on:** T-31.
- **Technical:** Escape text the way the product page does.
- **Accepted when:**
  - Google's test accepts an upcoming event.
  - Share works on phones without the share feature by copying the link.
  - No tracking scripts are added.

### MP-24 — Safer coupon limits

- **What:** Minimum spend, start date, once per customer and an LKR limit.
- **Today:** Percent or fixed amount, end date and total uses only.
- **Size:** M. **Depends on:** T-37 merged.
- **Technical:** Uses are given back on cancellation as now.
- **Accepted when:**
  - Each limit is checked on the server inside the checkout transaction.
  - Two orders at once can't pass the LKR limit.
  - Once per customer uses account or phone, and guests are told why.
  - Orders already placed keep their discount.

### MP-25 — Admin second sign-in step

- **What:** Authenticator code for admins, later for shops.
- **Today:** Password or Google sign-in only.
- **Size:** M. **Depends on:** T-27.
- **Technical:** Check on the server in `requireRole`, not only at sign-in.
- **Accepted when:**
  - An admin can't open `/admin` without the second step.
  - Recovery codes work once.
  - Resetting a password doesn't remove the step.

## P2: later

### MP-22 — Back-in-stock alerts

- **What:** Ask to be told when an option is back.
- **Today:** None; the wishlist only shows an item as unavailable.
- **Size:** M. **Depends on:** SMS and email keys, MP-09.
- **Technical:** Prefer email, because SMS costs money.
- **Accepted when:**
  - One message per request, then it ends.
  - Every email has a stop link.
  - No message for hidden or paused items.

### MP-26 — Product questions and answers

- **What:** Public questions answered by the shop.
- **Today:** None.
- **Size:** M. **Depends on:** T-25, MP-20.
- **Technical:** After MP-02 shows what people ask.
- **Accepted when:**
  - Only signed-in users ask, only the shop answers.
  - Admins can hide both.
  - Phone numbers and links are blocked.

### MP-27 — Sale prices and flash deals

- **What:** Sale price with start and end.
- **Today:** None; coupons only.
- **Size:** L. **Depends on:** MP-24.
- **Technical:** Touches price code everywhere; the total-changed check already helps.
- **Accepted when:**
  - Checkout uses the price at that moment on the server.
  - The old price shown was really charged before.
  - Commission is on the price paid.
  - Ends without a manual step.

### MP-28 — Event kits and bundles

- **What:** One shop sells a set, or rental gear, together.
- **Today:** None.
- **Size:** L. **Depends on:** MP-15, MP-27.
- **Technical:** Return money split is the hard part.
- **Accepted when:**
  - All parts come from one shop.
  - Stock is checked for every part.
  - Returning one part gives the correct share back.

### MP-29 — Organiser shops and event merchandise

- **What:** Organisers send events for approval and sell merchandise in their own shop.
- **Today:** Only admins add events; there is no link to a shop.
- **Size:** L. **Depends on:** MP-01, MP-15.
- **Technical:** Add an owner to `Event`; no ticket sales.
- **Accepted when:**
  - Nothing goes public without admin approval.
  - An organiser edits only their own events.
  - Merchandise uses the normal shop, plan and commission rules.
  - Tickets stay on the organiser's own link.

### MP-30 — Bulk product upload

- **What:** Add or change products from a spreadsheet.
- **Today:** One product at a time.
- **Size:** L. **Depends on:** MP-09.
- **Technical:** Images are harder than text; start with stock and price.
- **Accepted when:**
  - Shows every error by row before saving.
  - Plan limits apply.
  - Can't change another shop's products.

### MP-31 — Courier connection

- **What:** Book a parcel and update its status from the courier.
- **Today:** Typed by hand.
- **Size:** L. **Depends on:** MP-18, courier agreement.
- **Technical:** API access is by request; no public documents were found for most couriers.
- **Accepted when:**
  - The shop uses its own courier account.
  - A repeated or late update never moves an order backwards.
  - A courier update never records cash as received by the platform.

### MP-32 — Messages inside the site

- **What:** Chat linked to an order or product.
- **Today:** None.
- **Size:** L. **Depends on:** MP-02, MP-20.
- **Technical:** Build only if WhatsApp contact proves too weak.
- **Accepted when:**
  - Only the customer and that shop can read a chat; admins only for a case.
  - Limits and blocking work.
  - Unread messages send a reminder.

### MP-33 — Personalised items

- **What:** Name or text on a shirt, with rules set by the shop.
- **Today:** None.
- **Size:** M. **Depends on:** MP-01.
- **Technical:** Same item with different text must be separate cart lines.
- **Accepted when:**
  - Required text is checked on the server and saved with the order.
  - The shop sees it on the order.
  - Change-of-mind returns can be off, faulty items never.

### MP-34 — Sinhala and Tamil

- **What:** Main pages, checkout and messages in three languages.
- **Today:** English only.
- **Size:** L. **Depends on:** MP-01, a translator.
- **Technical:** Sinhala and Tamil SMS hold fewer letters, so they can cost more.
- **Accepted when:**
  - The language is remembered and stays in links.
  - Text fits at 360 px.
  - People, not only machines, check legal text.

### MP-35 — Saved searches and event reminders

- **What:** Alert for a new match, or before an event.
- **Today:** None.
- **Size:** M. **Depends on:** SMS and email keys, MP-13.
- **Technical:** Event reminders first.
- **Accepted when:**
  - The user picks how often.
  - Every message has a stop link.
  - No repeat for the same item.

### MP-36 — Personal recommendations

- **What:** Suggestions from orders and wishlist.
- **Today:** None.
- **Size:** M. **Depends on:** MP-14, MP-01.
- **Technical:** Simple rules first, no AI service.
- **Accepted when:**
  - Can be turned off.
  - Never shows hidden or sold-out items.

## P3: optional or unsuitable

### MP-37 — Points and referral rewards

- **What:** Points on orders and invites.
- **Today:** None.
- **Size:** XL. **Depends on:** T-26, T-38.
- **Technical:** Adds a second kind of money to the ledger.
- **Accepted when:**
  - Do not start before the owner sets a budget and who pays.

### MP-38 — Product comparison

- **What:** Compare items side by side.
- **Today:** None.
- **Size:** S. **Depends on:** MP-13.
- **Technical:** Products have no shared technical fields.
- **Accepted when:**
  - Revisit if technical gear becomes a main category.

### MP-39 — Make an offer

- **What:** Buyer suggests a price.
- **Today:** None.
- **Size:** M. **Depends on:** MP-32.
- **Technical:** Rental quotes cover the useful part.
- **Accepted when:**
  - Trial with rentals first, where quotes already exist.

### MP-40 — Auctions

- **What:** Bidding with an end time.
- **Today:** None.
- **Size:** XL. **Depends on:** T-38.
- **Technical:** A winner can simply refuse the parcel.
- **Accepted when:**
  - Not planned.

### MP-41 — Abandoned cart messages

- **What:** Reminder about items left in the cart.
- **Today:** The cart is only in the browser.
- **Size:** M. **Depends on:** MP-01, SMS and email keys.
- **Technical:** Needs a server cart.
- **Accepted when:**
  - Only with clear consent, one message at most.

### MP-42 — Featured shops

- **What:** Shop row on the home page.
- **Today:** Featured products exist; shops don't.
- **Size:** S. **Depends on:** MP-04, MP-11.
- **Technical:** Reuse the featured product rules.
- **Accepted when:**
  - Paid places are marked as such.

### MP-43 — Platform warehouse and delivery

- **What:** We store and send stock.
- **Today:** Shops send their own orders.
- **Size:** XL. **Depends on:** Company decision.
- **Technical:** Use couriers through MP-31.
- **Accepted when:**
  - Not planned.
