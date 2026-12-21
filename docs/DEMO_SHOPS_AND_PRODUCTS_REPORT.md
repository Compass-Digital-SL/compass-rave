# Demo shops and products: preparation report

Branch: `demo-shops-prep`, with every change uncommitted. Last updated: 2026-12-21.

> **Status: ready for owner review. Nothing has touched Production.** No Production database read or write has happened. No Cloudinary upload, no deploy, no commit. Everything below was built and tested against the local development database (`localhost/acyncravers`).

## Summary

| Item | Status |
|---|---|
| 3 demo shops, clearly labelled "(Demo)" | Created locally; Production pending approval |
| 30 products (10 per shop), with real reuse-licensed photos | Imported locally; Production pending approval |
| 3 new categories | Created locally; Production pending approval |
| Demo-shop mechanism (`Vendor.isDemo`) | Implemented and tested; needs deploy and a migration in Production |
| Checkout protection for demo products | Implemented; unit-tested and verified end to end locally |
| Photo replacements (smart watch, sneakers, artificial plant) | Done |
| Cloudinary credentials | **Not configured.** Blocks the Production import (owner adds them in Vercel) |
| Tests, lint, typecheck, build | All pass (60 files, 578 tests) |

## Why a code change was needed (demo status)

The app had **no** complimentary, demo or admin-granted subscription status. A shop was publicly visible only when it was `APPROVED` **and** had a live paid subscription (`ACTIVE`/`PAST_DUE` within the 3-day grace period). Making the demo shops visible would have meant inventing a subscription with no payment behind it, which you ruled out. So the minimal change is an explicit, auditable flag:

- **`Vendor.isDemo`**: a boolean that defaults to `false`. Migration `20261220192537_vendor_is_demo` adds one column with a default. It is additive, so existing rows are unchanged.
- **Visibility** (`src/lib/subscriptions/rules.ts`): a vendor is visible if it is `APPROVED` **and** either `isDemo = true` or it has a live subscription. Real vendors follow exactly the same rule as before.
- **No subscription, payment, NIC/BR document or verification record** exists for the demo shops. Each one is a `VENDOR` user with no password (it can't sign in), a `.invalid` email address that can't receive mail, and an `APPROVED` vendor with `isDemo = true`. The first audit row is `vendor.demo_create`; a shop converted from the earlier script version gets `vendor.demo_convert` instead.
- The listing limit for demo shops is fixed at 20, the same as Basic, inside the import script. Demo shops have no featured slots, so they never appear in Featured.

## Checkout protection

Demo products can be **browsed** but never **bought**. Protection works at three levels.

1. **Server (the authoritative check).** `purchasableProductWhere` is the visible-product rule plus `vendor.isDemo = false`. `src/lib/checkout/server.ts` uses it in both places that matter:
   - loading the cart's variants, for quotes and orders;
   - the conditional stock decrement inside the order transaction.

   So a demo variant is reported as `unavailable`, and no order or stock change can happen. That holds even if someone edits localStorage or calls the server action directly.
2. **Rentals.** `visibleRentalWhere` excludes demo vendors, so a demo shop has no bookable rentals. Today it has none at all.
3. **UI.**
   - Product pages show a **"Showcase item — not for sale."** notice instead of the stock line and **Add to cart**.
   - Shop pages show **"Demo shop — showcase only."**.
   - Cards and headings carry a pink **Demo** badge.
   - Demo shop and product pages are `noindex`, and their JSON-LD has no `offers`, so search engines aren't told they're for sale.

Setting stock to zero was **not** used: the stock of real-looking products stays as listed. Protection relies on the server check, not on stock.

Other places a product is used were checked:
- **Reviews** need a delivered purchase, so demo products can't be reviewed.
- **Wishlist** works and is harmless.
- **The subscription-expiry cron** only touches live subscriptions, so it ignores demo shops.
- **Admin dashboard** "visible vendors/products" counts **include** the demo shops.

### Verified locally (2026-12-21)

| Check | Result |
|---|---|
| Unit tests: `purchasableProductWhere`, checkout load and stock-decrement filters, quote of a demo item → `unavailable`, VariantPicker demo mode | Pass |
| Demo variant in the cart (localStorage) | Cart shows "An item is no longer available", not priced |
| Checkout with only a demo item: Place order is disabled in the UI | Disabled |
| Same, with the button force-enabled and the form submitted to the server | Server replied `"An item in your cart is no longer available."` (`kind: "unavailable"`). **0 orders created**, and demo stock stayed at 10 |
| Genuine product (temporary local test shop) checkout | Order `ACR-261221-RJC8ST` placed; stock 5 → 3. Genuine checkout is unaffected |
| Genuine product page | Add to cart present, indexable, JSON-LD offers present |
| Order items referencing any demo product | 0 |

## Categories

Existing categories are untouched. Slugs were checked before creating anything, and the script skips any slug that already exists.

| Name | Slug | Local result |
|---|---|---|
| Electronics & Gadgets | `electronics-gadgets` | created (sortOrder 7) |
| Fashion & Apparel | `fashion-apparel` | created (sortOrder 8) |
| Home & Living | `home-living` | created (sortOrder 9) |

Urban Style also uses the existing **T-shirts** (2 products) and **Sunglasses** (1 product) categories.

## Shops (records to create)

| Shop | Slug | Login email (not deliverable) | Status | isDemo | Subscription |
|---|---|---|---|---|---|
| TechNova Gadgets (Demo) | `technova-gadgets` | `technova@demo.acyncravers.invalid` | APPROVED | true | none |
| Urban Style LK (Demo) | `urban-style-lk` | `urbanstyle@demo.acyncravers.invalid` | APPROVED | true | none |
| HomeNest Living (Demo) | `homenest-living` | `homenest@demo.acyncravers.invalid` | APPROVED | true | none |

Each description ends with: *"Demo shop: a showcase created by the Async Ravers team to demonstrate the marketplace. It is not an independent or verified seller and does not fulfil orders."* No phone number, address, NIC, BR, bank or payment data is stored.

## Products (30 records, demonstration prices)

All are `ACTIVE`, with one photo each. Every description ends with *"Demo listing: this shop is a showcase created to demonstrate Async Ravers and does not fulfil orders. Price is a demonstration price."* Source CSVs: `shop-import/technova.csv`, `urban-style.csv`, `homenest.csv`. The `shop-import/` folder is gitignored.

### TechNova Gadgets (Demo) — `/shop/technova-gadgets` (10 products)

| # | Product | Category | Price (LKR) | Options × stock | Total stock | Photo |
|---|---|---|---:|---|---:|---|
| 1 | Wireless Bluetooth Earbuds | Electronics & Gadgets | 6,990 | Black ×25, White ×15 | 40 | [wireless-earbuds.jpg](https://unsplash.com/photos/black-and-blue-bluetooth-earbuds-qt9_OfTaaeY) |
| 2 | Portable Bluetooth Speaker | Electronics & Gadgets | 8,490 | Grey ×12, Black ×10 | 22 | [bluetooth-speaker.jpg](https://unsplash.com/photos/oval-grey-portable-speaker-on-white-surface--WB52caEpmI) |
| 3 | Smart Watch | Electronics & Gadgets | 12,990 | Black ×10, Silver ×6 | 16 | [smart-watch.jpg](https://unsplash.com/photos/a-close-up-of-a-smart-watch-on-a-table-28fl492HCZc) |
| 4 | Wireless Mouse | Electronics & Gadgets | 2,490 | Black ×30, Grey ×20 | 50 | [wireless-mouse.jpg](https://unsplash.com/photos/closeup-photo-of-gray-and-black-cordless-mouse-ZtxED1cpB1E) |
| 5 | Mechanical Keyboard | Electronics & Gadgets | 14,990 | Blue switches / White ×8, Red switches / White ×6 | 14 | [mechanical-keyboard.jpg](https://unsplash.com/photos/close-up-of-a-white-mechanical-keyboard-with-blue-switches-XNLdEeILUqw) |
| 6 | USB-C Fast Charger 65W | Electronics & Gadgets | 5,490 | White ×40 | 40 | [usb-c-charger.jpg](https://unsplash.com/photos/a-close-up-of-a-cell-phone-charger-on-a-table-1A_MMH9w-Sc) |
| 7 | Power Bank | Electronics & Gadgets | 5,990 | 10000 mAh / White ×20, 20000 mAh / White ×12 (LKR 8,990) | 32 | [power-bank.jpg](https://unsplash.com/photos/white-power-bank-with-three-charging-cables-7JbgHNq4h4k) |
| 8 | Phone Tripod Stand | Electronics & Gadgets | 3,990 | Black ×20 | 20 | [phone-tripod.jpg](https://unsplash.com/photos/a-black-tripod-with-a-phone-holder-attachment-9mhXJWEdQ44) |
| 9 | LED Ring Light | Electronics & Gadgets | 4,990 | 10 inch / White ×15, 18 inch with stand / White ×6 (LKR 11,990) | 21 | [ring-light.jpg](https://unsplash.com/photos/a-close-up-of-a-ring-light-on-a-table-nVPJXQBmg7I) |
| 10 | Gaming Headset | Electronics & Gadgets | 9,990 | Black ×12 | 12 | [gaming-headset.jpg](https://unsplash.com/photos/young-woman-wearing-gaming-headset-and-orange-glasses-6FQjSzj3aik) |

### Urban Style LK (Demo) — `/shop/urban-style-lk` (10 products)

| # | Product | Category | Price (LKR) | Options × stock | Total stock | Photo |
|---|---|---|---:|---|---:|---|
| 1 | Men's Casual T-Shirt | T-shirts | 1,990 | M / White ×15, L / White ×15, XL / White ×10, M / Black ×15, L / Black ×15, XL / Black ×10 | 80 | [mens-tshirt.jpg](https://unsplash.com/photos/white-crew-neck-t-shirt-acn5ERAeSb4) |
| 2 | Women's Oversized T-Shirt | T-shirts | 2,490 | S / White ×10, M / White ×12, L / White ×8, S / Black ×10, M / Black ×12, L / Black ×8 | 60 | [womens-oversized-tshirt.jpg](https://unsplash.com/photos/woman-in-white-crew-neck-t-shirt-FTrGeAy0RW4) |
| 3 | Unisex Hoodie | Fashion & Apparel | 4,990 | M / Grey ×10, L / Grey ×10, XL / Grey ×8, XXL / Grey ×5 (LKR 5,290) | 33 | [unisex-hoodie.jpg](https://unsplash.com/photos/man-wearing-grey-pullover-hoodie-a_KC8ocB650) |
| 4 | Men's Casual Shirt | Fashion & Apparel | 3,990 | M / Maroon check ×8, L / Maroon check ×8, XL / Maroon check ×6, M / Blue check ×8, L / Blue check ×8, XL / Blue check ×6 | 44 | [mens-casual-shirt.jpg](https://unsplash.com/photos/two-mens-shirts-sitting-on-top-of-a-table-BIX4J-w2nRI) |
| 5 | Women's Handbag | Fashion & Apparel | 7,990 | Tan ×8, Dark brown ×6 | 14 | [womens-handbag.jpg](https://unsplash.com/photos/a-brown-leather-handbag-on-a-white-background-zxPo13geJ5U) |
| 6 | Classic Sunglasses | Sunglasses | 2,990 | Black ×25 | 25 | [classic-sunglasses.jpg](https://unsplash.com/photos/black-framed-sunglasses-on-white-surface-lSl94SZHRgA) |
| 7 | Casual Sneakers | Fashion & Apparel | 7,490 | 39 / White / Beige ×5, 40 / White / Beige ×6, 41 / White / Beige ×8, 42 / White / Beige ×8, 43 / White / Beige ×6, 44 / White / Beige ×4 | 37 | [casual-sneakers.jpg](https://unsplash.com/photos/a-pair-of-white-and-brown-shoes-on-a-table-t4g1gctAaKk) |
| 8 | Women's Wrist Watch | Fashion & Apparel | 6,490 | Silver / Pink dial ×10 | 10 | [womens-wrist-watch.jpg](https://unsplash.com/photos/watch-with-pink-face-on-wrist-Ig0LCC9PFpU) |
| 9 | Leather Wallet | Fashion & Apparel | 2,990 | Tan ×20, Black ×15 | 35 | [leather-wallet.jpg](https://unsplash.com/photos/brown-leather-bifold-wallet-on-white-table-LBKDJI8Ernw) |
| 10 | Fashion Backpack | Fashion & Apparel | 5,990 | Burgundy ×10, Black ×8 | 18 | [fashion-backpack.jpg](https://unsplash.com/photos/brown-leather-backpack-on-white-surface-3o-X8WJOP5E) |

### HomeNest Living (Demo) — `/shop/homenest-living` (10 products)

| # | Product | Category | Price (LKR) | Options × stock | Total stock | Photo |
|---|---|---|---:|---|---:|---|
| 1 | Decorative Table Lamp | Home & Living | 6,490 | Cream / Beige shade ×8 | 8 | [table-lamp.jpg](https://unsplash.com/photos/a-white-table-lamp-sitting-on-top-of-a-wooden-table-AgU9-qsNc1Y) |
| 2 | Ceramic Coffee Mug Set | Home & Living | 3,490 | Set of 3 / Pastel mix ×15 | 15 | [coffee-mug-set.jpg](https://unsplash.com/photos/three-colorful-mugs-with-gold-handles-on-a-white-surface-3JjcN7zm1xg) |
| 3 | Stainless Steel Water Bottle | Home & Living | 2,490 | 750 ml / Coral ×12, 750 ml / Mint ×12, 750 ml / Lilac ×10 | 34 | [water-bottle.jpg](https://unsplash.com/photos/three-colorful-metal-water-bottles-6gLya_-tnP8) |
| 4 | Decorative Flower Vase | Home & Living | 2,290 | White ×15 | 15 | [flower-vase.jpg](https://unsplash.com/photos/red-tulips-in-white-ceramic-vase-62saZ_T5AP0) |
| 5 | Soft Cushion Set | Home & Living | 3,990 | Set of 2 / Mustard & Cream ×12 | 12 | [cushion-set.jpg](https://unsplash.com/photos/three-assorted-color-throw-pillows-on-black-sofa-GWFFvub7Y1U) |
| 6 | Wall Clock | Home & Living | 3,290 | 30 cm / White ×14 | 14 | [wall-clock.jpg](https://unsplash.com/photos/round-analog-wall-clock-pointing-at-1009-L0xOtAnv94Y) |
| 7 | Kitchen Storage Containers | Home & Living | 3,990 | Set of 3 / White ×12 | 12 | [storage-containers.jpg](https://unsplash.com/photos/white-canisters-labeled-sugar-tea-and-coffee-on-shelf-HDJ1HjKSu_U) |
| 8 | Bedsheet Set | Home & Living | 5,990 | Double / White ×10, King / White ×8 (LKR 6,990) | 18 | [bedsheet-set.jpg](https://unsplash.com/photos/a-neatly-made-bed-with-white-linens-and-pillows-ooDvIpnXkwo) |
| 9 | Desk Organizer | Home & Living | 2,790 | White ×15 | 15 | [desk-organizer.jpg](https://unsplash.com/photos/white-office-organizer-with-files-on-desk-V-OCHNjTLAU) |
| 10 | Artificial Indoor Plant | Home & Living | 2,990 | Small (20 cm) / Green ×20, Medium (35 cm) / Green ×10 (LKR 4,490) | 30 | [indoor-plant.jpg](https://unsplash.com/photos/green-leaf-plant-in-white-pot-4PMVNJeI3XU) |

Total products: 30

## Images

- **30 photos** from Unsplash under the free Unsplash License (commercial use allowed, no attribution required, though it is recorded anyway). They are stored at 1600 px wide in `shop-import/photos/`. Sources, photographers' pages and notes are in `shop-import/IMAGE_SOURCES.md`.
- **Replaced on 2026-12-21:**
  - **Smart Watch**: now a round, generic smartwatch with no logo (`28fl492HCZc`).
  - **Casual Sneakers**: now plain white and beige leather sneakers with no logo (`t4g1gctAaKk`). The variant colour changed to "White / Beige" to match.
  - **Artificial Indoor Plant**: now an actual artificial plant (`4PMVNJeI3XU`). Unsplash titles it "Artificial eucalyptus plant in white pot", and the photographer states the plants are fake.
  - Alternatives that were rejected showed Apple, Nike, Converse, Puma, Lacoste, Veja or Saint Laurent branding.
- **Upload status: not uploaded.** Cloudinary is not configured anywhere: no `CLOUDINARY_*` variables exist locally or in Vercel. Local QA served the photos from `public/demo-local/`, which is listed in `.git/info/exclude` and never committed, using the import script's local-only `--local-photo-base` option. That option refuses any non-local database.
- Browser check: all 30 images load (HTTP 200, `image/jpeg`) through the Next.js image optimizer.

## Code changes (uncommitted, on `demo-shops-prep`)

| Area | Files |
|---|---|
| Schema and migration | `prisma/schema.prisma`, `prisma/migrations/20261220192537_vendor_is_demo/` |
| Visibility and purchase rules | `src/lib/subscriptions/rules.ts`, `src/lib/checkout/server.ts`, `src/lib/rentals/rules.ts`, `src/lib/storefront/queries.ts` |
| UI | `src/components/storefront/demo-notice.tsx` (new), `product-card.tsx`, `variant-picker.tsx`, `src/app/shop/[vendorSlug]/page.tsx`, `src/app/shop/[vendorSlug]/[productSlug]/page.tsx` |
| Tests | `rules.test.ts` (subscriptions, rentals), `server.test.ts`, `queries.test.ts`, `variant-picker.test.tsx` |
| Scripts | `scripts/create-demo-shops.ts` (new); `scripts/import-products.ts` (owner's untracked script, extended with `--csv`, `--local-photo-base` and `--confirm-db`, and with demo-shop listing limits) |

Both scripts are dry runs by default, print `Target database: <host>/<db>` first, and refuse to write to a non-local database unless `--confirm-db <host>/<db>` matches exactly.

## Local test results (2026-12-21)

| Check | Result |
|---|---|
| `npm test` | 60 files, **578 passed** |
| `npm run lint` | clean |
| `npm run typecheck` | pass |
| `npm run build` | pass |
| `create-demo-shops` dry run → apply → re-run | converted the 3 earlier shops: `isDemo` set, and 3 payment-less subscriptions cancelled (none had payments). Re-run makes no changes |
| `import-products` dry run → import (×3) → re-run | 10 + 10 + 10 created; re-run skips all 30 |
| Database vs CSV | all 30 match on category, price, every option and its stock, and image |
| Browser: all 30 product pages | name, shop, category, price, all options, image, demo notice, **no Add to cart**, `noindex`, no JSON-LD offer: **30/30 OK** |
| Browser: 3 shop pages | demo notice, badge, 10 products each, `noindex` |
| Browser: `/shop`, the 3 category filters, search ("sneakers", "watch"), home "New arrivals" | demo products listed with a Demo badge |
| Mobile (375 px): shop and product page | layout OK |
| Dev server errors | none |

## Production import plan (do not run until approved)

Order matters: **the code must be live before the import.** The currently deployed code requires a paid subscription, so the demo shops would stay hidden. More importantly, it does not block checkout for `isDemo` vendors.

1. **Owner:** add `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` to Vercel → Production. Never paste them in chat or commit them.
2. **Owner approves, then:** commit this branch (excluding secrets, `shop-import/` and `public/demo-local/`), merge it to `main` and deploy.
3. **Migration:** `npx prisma migrate deploy` against Production applies only `20261220192537_vendor_is_demo` (one additive column with a default). Check `prisma migrate status` first to confirm it is the only pending migration. The order of steps 2 and 3 depends on how this project normally runs migrations; the build script does not run them.
4. **Identify the target database:** with Production env pulled to a gitignored local file (`vercel env pull --environment=production`), each script prints `Target database: <neon-host>/<db>` before doing anything. **You confirm that host/db** before any write.
5. **Dry runs against Production (read-only):**
   - `npx tsx scripts/create-demo-shops.ts --add-categories` lists which categories exist and which would be created, and the 3 shops it would create.
   - `npx tsx scripts/import-products.ts --vendor <slug> --csv <file> --dry-run` for each shop checks every category name and the listing limits.

   You review the output.
6. **Writes, after your second approval:**
   - `npx tsx scripts/create-demo-shops.ts --add-categories --apply --confirm-db <host>/<db>`
   - then `npx tsx scripts/import-products.ts --vendor <slug> --csv <file> --confirm-db <host>/<db>` for each of the 3 shops. This uploads 30 photos to Cloudinary (`acyncravers/products/…`) and creates 30 ACTIVE products.
   - `--draft` is available if you'd rather publish after a visual check.
7. **Verify on the live site:** 3 shop pages, 30 product pages, no Add to cart, and a server-side refusal of a demo item.

**What Production will gain:**
- 3 `User` rows (VENDOR, no password, `.invalid` email);
- 3 `Vendor` rows (APPROVED, `isDemo = true`);
- 0 subscriptions and 0 payments;
- up to 3 `Category` rows (only slugs that don't already exist);
- 30 `Product` rows with 67 `ProductVariant` rows and 30 `ProductImage` rows (Cloudinary URLs);
- audit rows for the shop and category creation.

Nothing is deleted or reset. No existing row is modified, except a demo shop created by an earlier script version, if one exists. That is not the case in Production, where nothing has ever run.

## Remaining requirements and decisions

1. **Cloudinary credentials** in Vercel Production (owner).
2. **Approve this report.** That covers the `isDemo` approach, the checkout protection, the photos and the plan above.
3. **Approve commit, merge and deploy** of the code changes, and say how Production migrations are run.
4. **Confirm the Production database host/db** printed by the dry runs, then approve the writes.
5. Decide: publish as ACTIVE directly, or import as DRAFT and switch on after a visual check.
6. Note: admin dashboard counts of visible vendors and products will include the 3 demo shops.

## Local state left in place (per your instruction)

- **Local DB `acyncravers`:**
  - the 3 demo shops, 30 products and 3 categories;
  - the 3 cancelled payment-less subscriptions from the first script version;
  - audit rows.
- **Temporary QA fixture, also in the local DB:**
  - "QA Real Shop (temp)": user `qa_real_user`, vendor `qa_real_vendor`, an ACTIVE BANK subscription with no payment (local only), product `qa-real-glow-stick`;
  - local test order `ACR-261221-RJC8ST`.
  - It exists only to prove genuine checkout still works. Remove it when local QA is closed.
- **`.env`** (gitignored): local `DATABASE_URL`, a random local `AUTH_SECRET`, `NOTIFICATIONS_MODE=test`. It contains no Production values.
- **`public/demo-local/`:** copies of the 30 photos for local display. Excluded from git via `.git/info/exclude`.
