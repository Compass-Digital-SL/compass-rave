# Marketplace benchmark report

Date: 2026-12-22. Investigation only: no application code, database or live setting was changed.
Next steps are in [MARKETPLACE_FEATURE_ROADMAP.md](MARKETPLACE_FEATURE_ROADMAP.md); acceptance criteria are in [MARKETPLACE_FEATURE_BACKLOG.md](MARKETPLACE_FEATURE_BACKLOG.md).

## 1. Executive summary

- **The order and money core is strong.** Split orders, delivery fees, cash records, commission, returns and an append-only ledger all exist. Of 79 features compared, 29 are available, 17 partly available and 33 not available. 13 of the available ones are only on branch `claude/sweet-pascal-y0fc38`, not on Production.
- **Trust and safety are the gap to close before launch.** There are no policy pages, no way for a customer to contact a shop, no limits on fake orders or sign-in tries, no password reset, and no way to suspend a shop.
- **After launch, help shops sell.** Stock tools, sales figures, holiday mode, guest reviews and order messages matter more than flash deals or points.
- **Events and rentals are what general marketplaces don't focus on.** Linking products and rentals to an event is the best feature that is our own.
- **Don't copy payment protection from other platforms.** Shopee and eBay can promise refunds because the buyer pays through them. With cash on delivery, we don't hold the money.

### Urgent: Preview probably still uses the Production database

- The public Preview address runs a build from 1 December 2026. Its product and variant IDs are the same as Production's.
- The Vercel settings now show no database for Preview, but a build keeps the settings it was made with. So the old build probably still connects to Production.
- A database copy could also have the same IDs, so this is likely, not proven. No write test was made.
- **Until it is replaced or protected, treat any order or change made on Preview as real.** This is owner task O-1 in the QA fix plan.

## 2. How this was done

- **Our site:** read the schema, migrations, pages, server code and tests on the branch, and opened `/shop` and one product page on Production and Preview. Phone layouts were not re-tested; those findings come from the 2026-12-01 audit.
- **Other marketplaces:** web searches limited mostly to their official sites. **Their pages could not be opened directly from this environment**, so evidence is the text the search returned. Open the link before relying on a number.
- **"Not verified" means we found no evidence, not that the platform lacks the feature.** We never write "Not available" for another platform.
- **Shopee evidence is from Singapore** and Amazon, eBay and Etsy evidence is mostly from their US pages. Shopee, Amazon and Etsy seller programmes, fulfilment and payment protection should not be assumed to work in Sri Lanka.
- **Daraz evidence is thin.** Its Sri Lankan seller tools are not described on pages we could find. D9 and D10 are third-party sources and count only as "Partially available".

## 3. What each marketplace teaches us

| Marketplace | Useful for us | Not for us |
|---|---|---|
| Amazon | Contact the seller first, then the platform steps in ([A1](https://www.amazon.com/gp/help/customer/display.html?nodeId=GQ37ZCNECJKTFYQV)). Verified reviews ([A2](https://www.amazon.com/gp/help/customer/display.html?nodeId=G8UYX7LALQC8V9KA)). Low-stock alerts ([A5](https://sell.amazon.com/learn/inventory-management)). Clear seller targets ([A11](https://sell.amazon.com/blog/how-to-sell-groceries-amazon)) | Own warehouses ([A6](https://sell.amazon.com/blog/fba-inventory)) |
| Daraz | Closest local example: weekly settlement after delivery and commission by category ([D1](https://www.daraz.lk/sell-on-daraz/), [D2](https://pages.daraz.lk/wow/i/lk/help/marketplace-commission-structure?hybrid=1)). Return rules that differ by item ([D4](https://www.daraz.lk/return-policy/)). Vouchers ([D6](https://www.daraz.lk/vouchers-services/)) | Its scale and own logistics; its return pages also disagree on 7 or 14 days, which shows why one clear rule matters |
| Shopee | Evidence from both sides in a dispute ([S3](https://seller.shopee.sg/edu/article/24808)). Holiday mode ([S6](https://seller.shopee.sg/edu/article/11)). Downloadable statements ([S16](https://seller.shopee.sg/edu/article/6829)). Report button ([S15](https://help.shopee.sg/portal/4/article/76727)) | Held payment ([S1](https://help.shopee.sg/portal/4/article/77354-Shopee%20Guarantee%20Period)) and coins ([S11](https://help.shopee.sg/portal/4/article/76769-%5BShopee-Coins%5D-What-is-Shopee-Coins)) |
| Etsy | Personalised items ([E1](https://help.etsy.com/hc/en-us/articles/360000344528-How-to-Offer-Personalized-Listings)). A case after 48 hours ([E9](https://help.etsy.com/hc/en-us/articles/5745586898199-How-to-Open-a-Case)). A badge for good service ([E3](https://help.etsy.com/hc/en-us/articles/4403058372503-What-is-the-Star-Seller-Badge)). Photo reviews ([E7](https://help.etsy.com/hc/en-us/articles/115013197687-How-to-Leave-a-Review-on-Etsy)) | Its card-based purchase protection |
| eBay | Saved searches ([B2](https://www.ebay.com/help/buying/search-tips/saved-searches?id=4051)). Bulk upload ([B7](https://www.ebay.com/sellercenter/listings/ebay-bulk-listing-tools)). Separate reports for sales and costs ([B11](https://export.ebay.com/en/services-tools/seller-hub/monitoring-your-business-in-seller-hub/)) | Auctions ([B4](https://www.ebay.com/help/buying/bidding/bidding?id=4003)) and binding offers ([B3](https://www.ebay.com/help/selling/listings/selling-buy-now/adding-best-offer-listing?id=4144)), because a cash buyer can refuse the parcel |

## 4. Comparison matrix

Codes such as A1 link to the source list in section 10. "(branch)" means built and tested, but not on Production.

### A. Buyer experience

| Feature | Amazon | Daraz | Shopee | Etsy | eBay | Async Ravers | Priority |
|---|---|---|---|---|---|---|---|
| Search | Available [A3](https://www.aboutamazon.com/news/retail/how-to-use-amazon-shopping-ai-assistant) | Not verified | Not verified | Available [E4](https://help.etsy.com/hc/en-us/articles/115015774268-How-to-Use-Etsy-Stats-for-Your-Shop) | Available [B2](https://www.ebay.com/help/buying/search-tips/saved-searches?id=4051) | Partially available | P1 MP-13 |
| Filters and sorting | Not verified | Not verified | Not verified | Not verified | Not verified | Partially available | P1 MP-13 |
| Product comparison | Available [A3](https://www.aboutamazon.com/news/retail/how-to-use-amazon-shopping-ai-assistant) | Not verified | Not verified | Not verified | Not verified | Not available | P3 MP-38 |
| Wishlist | Available [A8](https://www.amazon.com/gp/help/customer/display.html?nodeId=GW8M2CA96DDRRD7F) | Not verified | Available [S13](https://help.shopee.sg/portal/4/article/76564-%5BNew-to-Shopee%5D-What-happens-when-I-like-a-product) | Not verified | Available [B1](https://www.ebay.com/help/buying/search-tips/watchlist?id=4046) | Available | — |
| Saved searches | Not verified | Not verified | Not verified | Not verified | Available [B2](https://www.ebay.com/help/buying/search-tips/saved-searches?id=4051) | Not available | P2 MP-35 |
| Personal recommendations | Available [A8](https://www.amazon.com/gp/help/customer/display.html?nodeId=GW8M2CA96DDRRD7F) | Not verified | Not verified | Not verified | Not verified | Not available | P2 MP-36 |
| Recently viewed products | Available [A8](https://www.amazon.com/gp/help/customer/display.html?nodeId=GW8M2CA96DDRRD7F) | Not verified | Not verified | Not verified | Not verified | Not available | P1 MP-14 |
| Product questions | Not verified | Not verified | Not verified | Not verified | Not verified | Not available | P2 MP-26 |
| Buyer-seller contact or chat | Available [A1](https://www.amazon.com/gp/help/customer/display.html?nodeId=GQ37ZCNECJKTFYQV) | Partially available [D9](https://apify.com/mrdoe/daraz-product-review-seller-scraper) | Available [S4](https://seller.shopee.sg/edu/article/20335/improve-chat-response-rate) | Available [E2](https://help.etsy.com/hc/en-us/articles/115015440167-How-to-Request-a-Personalized-or-Custom-Item) | Available [B10](https://www.ebay.com/help/buying/returns-items-not-received-refunds-buyers/ask-ebay-step-help-buyers?id=4701) | Not available | P0 MP-02, P2 MP-32 |
| Several delivery addresses | Available [A8](https://www.amazon.com/gp/help/customer/display.html?nodeId=GW8M2CA96DDRRD7F) | Not verified | Available [S14](https://help.shopee.sg/portal/4/article/76615) | Not verified | Not verified | Partially available | P1 MP-12 |
| Purchase history | Available [A9](https://www.amazon.com/gp/help/customer/display.html?nodeId=GENAFPTNLHV7ZACW) | Not verified | Available [S3](https://seller.shopee.sg/edu/article/24808) | Available [E9](https://help.etsy.com/hc/en-us/articles/5745586898199-How-to-Open-a-Case) | Not verified | Available | — |
| Order cancellation | Not verified | Available [D8](https://buyer-helpcenter.daraz.lk/s/helpcenter/) | Available [S20](https://seller.shopee.sg/edu/article/6860) | Not verified | Not verified | Available (branch) | — |
| Order notifications | Not verified | Not verified | Not verified | Not verified | Not verified | Partially available | P1 MP-05 |
| Photo or video reviews | Available [A2](https://www.amazon.com/gp/help/customer/display.html?nodeId=G8UYX7LALQC8V9KA) | Not verified | Available [S12](https://help.shopee.sg/portal/4/article/76455-%5BProduct-Ratings%5D-How-do-I-rate-and-review-a-product) | Available [E7](https://help.etsy.com/hc/en-us/articles/115013197687-How-to-Leave-a-Review-on-Etsy) | Partially available [B9](https://www.ebay.com/help/default/default/default?id=4007) | Not available | P1 MP-06 |
| Back-in-stock alerts | Not verified | Not verified | Not verified | Not verified | Not verified | Not available | P2 MP-22 |
| Guest checkout | Not verified | Not verified | Not verified | Not verified | Available [B14](https://www.ebay.com/help/default/default/get-help-bought-guest?id=4065) | Available | — |
| Custom or personalised items | Not verified | Not verified | Not verified | Available [E1](https://help.etsy.com/hc/en-us/articles/360000344528-How-to-Offer-Personalized-Listings) | Not verified | Not available | P2 MP-33 |
| Make an offer | Not verified | Not verified | Not verified | Not verified | Available [B3](https://www.ebay.com/help/selling/listings/selling-buy-now/adding-best-offer-listing?id=4144) | Not available | P3 MP-39 |
| Auctions | Not verified | Not verified | Not verified | Not verified | Available [B4](https://www.ebay.com/help/buying/bidding/bidding?id=4003) | Not available | P3 MP-40 |
| Sinhala and Tamil | Not verified | Not verified | Not verified | Not verified | Not verified | Not available | P2 MP-34 |

### B. Vendor experience

| Feature | Amazon | Daraz | Shopee | Etsy | eBay | Async Ravers | Priority |
|---|---|---|---|---|---|---|---|
| Sales analytics | Partially available [A4](https://sell.amazon.com/blog/seller-promotions) | Not verified | Available [S17](https://seller.shopee.sg/edu/article/6954/marketing-tools) | Available [E4](https://help.etsy.com/hc/en-us/articles/115015774268-How-to-Use-Etsy-Stats-for-Your-Shop) | Available [B11](https://export.ebay.com/en/services-tools/seller-hub/monitoring-your-business-in-seller-hub/) | Partially available | P1 MP-08 |
| Revenue reports | Not verified | Not verified | Available [S16](https://seller.shopee.sg/edu/article/6829) | Available [E4](https://help.etsy.com/hc/en-us/articles/115015774268-How-to-Use-Etsy-Stats-for-Your-Shop) | Available [B11](https://export.ebay.com/en/services-tools/seller-hub/monitoring-your-business-in-seller-hub/) | Available (branch) | — |
| Commission reports | Not verified | Not verified | Not verified | Not verified | Available [B11](https://export.ebay.com/en/services-tools/seller-hub/monitoring-your-business-in-seller-hub/) | Available (branch) | — |
| Payout statements | Not verified | Not verified | Available [S16](https://seller.shopee.sg/edu/article/6829) | Available [E5](https://help.etsy.com/hc/en-us/articles/360035753053-How-Do-I-Download-My-Etsy-Data) | Not verified | Partially available | P1 MP-21 |
| Inventory management | Available [A5](https://sell.amazon.com/learn/inventory-management) | Not verified | Partially available [S7](https://seller.shopee.sg/edu/article/1267) | Not verified | Available [B7](https://www.ebay.com/sellercenter/listings/ebay-bulk-listing-tools) | Partially available | P1 MP-09 |
| Low-stock alerts | Available [A5](https://sell.amazon.com/learn/inventory-management) | Not verified | Not verified | Not verified | Not verified | Not available | P1 MP-09 |
| Bulk product upload | Not verified | Not verified | Available [S7](https://seller.shopee.sg/edu/article/1267) | Not verified | Available [B7](https://www.ebay.com/sellercenter/listings/ebay-bulk-listing-tools) | Not available | P2 MP-30 |
| Product options (size, colour) | Not verified | Not verified | Not verified | Not verified | Not verified | Available | — |
| Promotional campaigns | Available [A4](https://sell.amazon.com/blog/seller-promotions) | Available [D7](https://www.daraz.lk/flash-sale) | Available [S9](https://seller.shopee.sg/edu/article/672) | Available [E11](https://help.etsy.com/hc/en-us/articles/10603291042967-Newly-Crafted-Etsy-Updates-for-Your-Shop) | Available [B11](https://export.ebay.com/en/services-tools/seller-hub/monitoring-your-business-in-seller-hub/) | Not available | P2 MP-27 |
| Coupons | Available [A4](https://sell.amazon.com/blog/seller-promotions) | Available [D6](https://www.daraz.lk/vouchers-services/) | Available [S10](https://seller.shopee.sg/edu/article/2526/vouchers) | Partially available [E11](https://help.etsy.com/hc/en-us/articles/10603291042967-Newly-Crafted-Etsy-Updates-for-Your-Shop) | Available [B11](https://export.ebay.com/en/services-tools/seller-hub/monitoring-your-business-in-seller-hub/) | Available | P1 MP-24 |
| Shop customisation | Not verified | Not verified | Available [S17](https://seller.shopee.sg/edu/article/6954/marketing-tools) | Not verified | Not verified | Partially available | P1 MP-04 |
| Order management | Not verified | Not verified | Not verified | Not verified | Available [B6](https://www.ebay.com/help/selling/selling-tools/seller-hub?id=4095) | Available | — |
| Return and refund handling | Not verified | Not verified | Available [S3](https://seller.shopee.sg/edu/article/24808) | Not verified | Available [B13](https://www.ebay.com/help/returns-refunds) | Available (branch) | — |
| Shop performance measures | Available [A11](https://sell.amazon.com/blog/how-to-sell-groceries-amazon) | Partially available [D9](https://apify.com/mrdoe/daraz-product-review-seller-scraper) | Available [S5](https://seller.shopee.sg/edu/article/93) | Available [E3](https://help.etsy.com/hc/en-us/articles/4403058372503-What-is-the-Star-Seller-Badge) | Available [B8](https://www.ebay.com/help/policies/selling-policies/seller-standards-policy?id=4347) | Not available | P1 MP-11 |
| Holiday mode | Available [A12](https://sellercentral.amazon.com/seller-forums/discussions/t/cc712ec8-09e3-48d9-a999-53e861734f19) | Not verified | Available [S6](https://seller.shopee.sg/edu/article/11) | Available [E6](https://help.etsy.com/hc/en-us/articles/360000336327-How-to-Manage-Your-Shop-In-Case-of-Emergency) | Available [B12](https://pages.ebay.com/seller-store-info/index.html) | Not available | P1 MP-10 |

### C. Trust, safety and operations

| Feature | Amazon | Daraz | Shopee | Etsy | eBay | Async Ravers | Priority |
|---|---|---|---|---|---|---|---|
| Verified purchase reviews | Available [A2](https://www.amazon.com/gp/help/customer/display.html?nodeId=G8UYX7LALQC8V9KA) | Not verified | Not verified | Not verified | Not verified | Available | P1 MP-07 |
| Seller verification | Not verified | Not verified | Not verified | Not verified | Not verified | Available | — |
| Buyer protection | Available [A1](https://www.amazon.com/gp/help/customer/display.html?nodeId=GQ37ZCNECJKTFYQV) | Partially available [D4](https://www.daraz.lk/return-policy/) | Available [S1](https://help.shopee.sg/portal/4/article/77354-Shopee%20Guarantee%20Period) | Available [E8](https://help.etsy.com/hc/en-us/articles/7471925990807-Etsy-s-Purchase-Protection-Program) | Available [B5](https://www.ebay.com/help/policies/ebay-money-back-guarantee-policy/ebay-money-back-guarantee-policy?id=4210) | Partially available | P0 MP-01, P1 MP-19 |
| Return management | Available [A7](https://www.amazon.com/gp/help/customer/display.html?nodeId=GKM69DUUYKQWKWX7) | Available [D4](https://www.daraz.lk/return-policy/) | Available [S2](https://help.shopee.sg/portal/4/article/77152-Refunds-and-Return-Policy) | Available [E12](https://help.etsy.com/hc/en-us/articles/115015440807-How-to-Return-or-Exchange-an-Item-on-Etsy) | Available [B13](https://www.ebay.com/help/returns-refunds) | Available (branch) | — |
| Refund management | Available [A1](https://www.amazon.com/gp/help/customer/display.html?nodeId=GQ37ZCNECJKTFYQV) | Available [D3](https://pages.daraz.lk/wow/i/lk/help/returns-refunds-faq?hybrid=1) | Available [S2](https://help.shopee.sg/portal/4/article/77152-Refunds-and-Return-Policy) | Available [E8](https://help.etsy.com/hc/en-us/articles/7471925990807-Etsy-s-Purchase-Protection-Program) | Available [B5](https://www.ebay.com/help/policies/ebay-money-back-guarantee-policy/ebay-money-back-guarantee-policy?id=4210) | Available (branch) | — |
| Dispute resolution | Available [A1](https://www.amazon.com/gp/help/customer/display.html?nodeId=GQ37ZCNECJKTFYQV) | Not verified | Available [S3](https://seller.shopee.sg/edu/article/24808) | Available [E9](https://help.etsy.com/hc/en-us/articles/5745586898199-How-to-Open-a-Case) | Available [B10](https://www.ebay.com/help/buying/returns-items-not-received-refunds-buyers/ask-ebay-step-help-buyers?id=4701) | Partially available | P1 MP-19 |
| Fraud and suspicious-order checks | Not verified | Not verified | Not verified | Not verified | Not verified | Not available | P0 T-26 |
| Rate limiting | Not verified | Not verified | Not verified | Not verified | Not verified | Not available | P0 T-25 |
| Abuse reporting | Not verified | Not verified | Available [S15](https://help.shopee.sg/portal/4/article/76727) | Partially available [E10](https://help.etsy.com/hc/en-us/articles/360000442208-How-to-Report-a-Review) | Not verified | Not available | P1 MP-20 |
| Admin moderation | Not verified | Not verified | Not verified | Not verified | Not verified | Partially available | P0 MP-03 |
| Audit log | Not verified | Not verified | Not verified | Not verified | Not verified | Available | — |
| Account security | Available [A10](https://www.amazon.com/gp/help/customer/display.html?nodeId=TMmdiAyib3Uq4SCdLm) | Not verified | Not verified | Not verified | Not verified | Partially available | P0 T-27, P1 T-28, P1 MP-25 |
| Policy pages | Available [A7](https://www.amazon.com/gp/help/customer/display.html?nodeId=GKM69DUUYKQWKWX7) | Available [D4](https://www.daraz.lk/return-policy/) | Available [S18](https://help.shopee.sg/portal/4/article/77151) | Available [E8](https://help.etsy.com/hc/en-us/articles/7471925990807-Etsy-s-Purchase-Protection-Program) | Available [B5](https://www.ebay.com/help/policies/ebay-money-back-guarantee-policy/ebay-money-back-guarantee-policy?id=4210) | Not available | P0 MP-01 |

### D. Checkout, delivery and finance

| Feature | Amazon | Daraz | Shopee | Etsy | eBay | Async Ravers | Priority |
|---|---|---|---|---|---|---|---|
| Delivery fee before checkout | Not verified | Not verified | Not verified | Not verified | Not verified | Available (branch) | — |
| Cart from several shops, split into shop orders | Not verified | Not verified | Not verified | Not verified | Not verified | Available | — |
| Cash on delivery | Not verified | Available [D7](https://www.daraz.lk/flash-sale) | Not verified | Not verified | Not verified | Available | — |
| Cash collection tracking | Not verified | Not verified | Not verified | Not verified | Not verified | Available (branch) | — |
| Platform commission | Not verified | Available [D2](https://pages.daraz.lk/wow/i/lk/help/marketplace-commission-structure?hybrid=1) | Not verified | Not verified | Not verified | Available (branch) | — |
| Vendor payout ledger | Not verified | Partially available [D1](https://www.daraz.lk/sell-on-daraz/) | Available [S16](https://seller.shopee.sg/edu/article/6829) | Partially available [E5](https://help.etsy.com/hc/en-us/articles/360035753053-How-Do-I-Download-My-Etsy-Data) | Not verified | Available (branch) | — |
| Refund reconciliation and partial refunds | Not verified | Not verified | Not verified | Not verified | Not verified | Available (branch) | — |
| Who pays for a coupon | Not verified | Not verified | Not verified | Not verified | Not verified | Available (branch) | — |
| Delivery tracking | Available [A9](https://www.amazon.com/gp/help/customer/display.html?nodeId=GENAFPTNLHV7ZACW) | Available [D8](https://buyer-helpcenter.daraz.lk/s/helpcenter/) | Available [S19](https://help.shopee.sg/portal/4/article/76709) | Not verified | Available [B14](https://www.ebay.com/help/default/default/get-help-bought-guest?id=4065) | Partially available | P1 MP-18, P2 MP-31 |
| Shipment status updates | Available [A9](https://www.amazon.com/gp/help/customer/display.html?nodeId=GENAFPTNLHV7ZACW) | Not verified | Not verified | Not verified | Not verified | Available | — |
| Payment reconciliation | Not verified | Not verified | Not verified | Not verified | Not verified | Available (branch) | — |
| Card payment held for the buyer | Not verified | Not verified | Available [S1](https://help.shopee.sg/portal/4/article/77354-Shopee%20Guarantee%20Period) | Not verified | Not verified | Not available | P2 T-38 |

### E. Marketing and growth

| Feature | Amazon | Daraz | Shopee | Etsy | eBay | Async Ravers | Priority |
|---|---|---|---|---|---|---|---|
| Flash deals | Available [A4](https://sell.amazon.com/blog/seller-promotions) | Available [D7](https://www.daraz.lk/flash-sale) | Available [S9](https://seller.shopee.sg/edu/article/672) | Not verified | Partially available [B11](https://export.ebay.com/en/services-tools/seller-hub/monitoring-your-business-in-seller-hub/) | Not available | P2 MP-27 |
| Featured products | Not verified | Not verified | Not verified | Not verified | Not verified | Available | — |
| Featured shops | Not verified | Not verified | Not verified | Not verified | Not verified | Not available | P3 MP-42 |
| Bundle offers | Not verified | Partially available [D10](https://darazsellerhelp.blogspot.com/) | Available [S8](https://seller.shopee.sg/edu/article/7062/about-bundle-deal) | Not verified | Partially available [B11](https://export.ebay.com/en/services-tools/seller-hub/monitoring-your-business-in-seller-hub/) | Not available | P2 MP-28 |
| Referral rewards | Not verified | Not verified | Not verified | Not verified | Not verified | Not available | P3 MP-37 |
| Loyalty points | Not verified | Not verified | Available [S11](https://help.shopee.sg/portal/4/article/76769-%5BShopee-Coins%5D-What-is-Shopee-Coins) | Not verified | Not verified | Not available | P3 MP-37 |
| Abandoned cart messages | Not verified | Not verified | Not verified | Not verified | Not verified | Not available | P3 MP-41 |
| Related products | Available [A3](https://www.aboutamazon.com/news/retail/how-to-use-amazon-shopping-ai-assistant) | Not verified | Available [S13](https://help.shopee.sg/portal/4/article/76564-%5BNew-to-Shopee%5D-What-happens-when-I-like-a-product) | Not verified | Not verified | Not available | P1 MP-14 |
| SEO titles and descriptions | Not verified | Not verified | Not verified | Not verified | Not verified | Available | — |
| Structured data | Not verified | Not verified | Not verified | Not verified | Not verified | Partially available | P1 MP-23 |
| Sitemap | Not verified | Not verified | Not verified | Not verified | Not verified | Not available | P1 T-31 |
| Social sharing | Not verified | Not verified | Not verified | Not verified | Not verified | Partially available | P1 MP-23 |

### F. Events and rentals

| Feature | Amazon | Daraz | Shopee | Etsy | eBay | Async Ravers | Priority |
|---|---|---|---|---|---|---|---|
| Event listings | Not verified | Not verified | Not verified | Not verified | Not verified | Available | — |
| Products and rentals for an event | Not verified | Not verified | Not verified | Not verified | Not verified | Not available | P1 MP-15 |
| Event kits with rentals | Not verified | Not verified | Not verified | Not verified | Not verified | Not available | P2 MP-28 |
| Organiser shops and merchandise | Not verified | Not verified | Not verified | Not verified | Not verified | Not available | P2 MP-29 |
| Rental requests and quotes | Not verified | Not verified | Not verified | Not verified | Not verified | Available | — |
| Rental availability calendar | Not verified | Not verified | Not verified | Not verified | Not verified | Partially available | P1 MP-16 |
| Rental deposits and return tracking | Not verified | Not verified | Not verified | Not verified | Not verified | Partially available | P1 MP-17 |

## 5. Code evidence for Async Ravers

| Feature | Status | Evidence |
|---|---|---|
| Search | Partially available | `src/lib/storefront/catalog.ts`: text match only |
| Filters and sorting | Partially available | Same file: category, shop, price; 4 sort orders |
| Product comparison | Not available | No code |
| Wishlist | Available | `src/lib/wishlist/` |
| Saved searches | Not available | No code |
| Personal recommendations | Not available | No code |
| Recently viewed products | Not available | No code |
| Product questions | Not available | No code |
| Buyer-seller contact or chat | Not available | Customers see no shop contact |
| Several delivery addresses | Partially available | `Address` is read in `src/app/checkout/page.tsx`, never written |
| Purchase history | Available | `src/app/orders/page.tsx` |
| Order cancellation | Available (branch) | `src/lib/orders/actions.ts` |
| Order notifications | Partially available | `src/lib/notifications/`: no confirmed or delivered message; live keys not set |
| Photo or video reviews | Not available | `Review` has stars and text |
| Back-in-stock alerts | Not available | No code |
| Guest checkout | Available | `src/lib/checkout/` |
| Custom or personalised items | Not available | No code |
| Make an offer | Not available | Rental quotes only |
| Auctions | Not available | No code |
| Sinhala and Tamil | Not available | `lang="en"` in `src/app/layout.tsx` |
| Sales analytics | Partially available | `src/app/vendor/finance/page.tsx`: totals only |
| Revenue reports | Available (branch) | `src/lib/finance/reports.ts` |
| Commission reports | Available (branch) | Same file; admin CSV |
| Payout statements | Partially available | Ledger on screen, no shop download |
| Inventory management | Partially available | Stock per option, inside each product form |
| Low-stock alerts | Not available | Buyers see a note at 5 or fewer; shops get nothing |
| Bulk product upload | Not available | No code |
| Product options (size, colour) | Available | `ProductVariant` |
| Promotional campaigns | Not available | No sale price |
| Coupons | Available | `src/lib/coupons/` |
| Shop customisation | Partially available | `logoUrl` is never used |
| Order management | Available | `src/app/vendor/orders/` |
| Return and refund handling | Available (branch) | `src/lib/returns/` |
| Shop performance measures | Not available | No code |
| Holiday mode | Not available | No code |
| Verified purchase reviews | Available | `src/lib/reviews/rules.ts` |
| Seller verification | Available | NIC or BR documents and admin approval, `src/lib/vendors/` |
| Buyer protection | Partially available | Returns with admin review; no written promise, no held money |
| Return management | Available (branch) | `src/lib/returns/` |
| Refund management | Available (branch) | Paid outside the site and recorded |
| Dispute resolution | Partially available | Only after a shop rejects a return |
| Fraud and suspicious-order checks | Not available | No code |
| Rate limiting | Not available | No code |
| Abuse reporting | Not available | No code |
| Admin moderation | Partially available | `src/lib/admin/actions.ts`: products and reviews, not shops or rentals |
| Audit log | Available | `src/lib/admin/audit.ts` |
| Account security | Partially available | Hashed passwords and role checks; no reset, email check or second step |
| Policy pages | Not available | None in `src/app` |
| Delivery fee before checkout | Available (branch) | `src/lib/delivery/rules.ts` |
| Cart from several shops, split into shop orders | Available | `src/lib/checkout/server.ts` |
| Cash on delivery | Available | Same file |
| Cash collection tracking | Available (branch) | `src/lib/finance/server.ts` |
| Platform commission | Available (branch) | `src/lib/finance/rules.ts`: 5% default |
| Vendor payout ledger | Available (branch) | `VendorLedgerEntry`, append-only |
| Refund reconciliation and partial refunds | Available (branch) | `src/lib/finance/` |
| Who pays for a coupon | Available (branch) | `docs/COD_LAUNCH_PLAN.md` section 4 |
| Delivery tracking | Partially available | Courier and number as text |
| Shipment status updates | Available | Set by the shop, `src/lib/orders/rules.ts` |
| Payment reconciliation | Available (branch) | `src/app/admin/finance/` |
| Card payment held for the buyer | Not available | Card checkout is locked |
| Flash deals | Not available | No code |
| Featured products | Available | `src/lib/products/rules.ts` |
| Featured shops | Not available | No code |
| Bundle offers | Not available | No code |
| Referral rewards | Not available | No code |
| Loyalty points | Not available | No code |
| Abandoned cart messages | Not available | Cart is in the browser, `src/lib/cart/` |
| Related products | Not available | No code |
| SEO titles and descriptions | Available | `generateMetadata` on shop, product, category, rental and event pages |
| Structured data | Partially available | Products only |
| Sitemap | Not available | No `sitemap.ts` or `robots.ts` |
| Social sharing | Partially available | Preview images yes, share button no |
| Event listings | Available | `src/lib/events/`, admin only |
| Products and rentals for an event | Not available | No link in the schema |
| Event kits with rentals | Not available | No code |
| Organiser shops and merchandise | Not available | No code |
| Rental requests and quotes | Available | `src/lib/bookings/` |
| Rental availability calendar | Partially available | Checked only when a request is sent |
| Rental deposits and return tracking | Partially available | Deposit agreed and received; return not recorded |

## 6. Confirmed gaps and their value

These are new items. Work already planned in the QA fix plan (T-25, T-26, T-27 and others) is in the roadmap and not repeated here. Sizes: S about one sitting, M one or two, L must be split first, XL a project.

| ID | Feature and what it does | Seen at | Buyers | Shops | Admins | Suits Sri Lanka? | Size | Depends on |
|---|---|---|---|---|---|---|---|---|
| P0 MP-01 | **Policy pages and recorded consent.** Terms, privacy, returns, delivery and prohibited-items pages. Shops accept the seller terms, with version and date saved | Shopee [S2](https://help.shopee.sg/portal/4/article/77152-Refunds-and-Return-Policy) [S18](https://help.shopee.sg/portal/4/article/77151), Etsy [E8](https://help.etsy.com/hc/en-us/articles/7471925990807-Etsy-s-Purchase-Protection-Program), Daraz [D4](https://www.daraz.lk/return-policy/) | Know their rights before paying | Clear rules, including the 5% commission | A written basis for decisions | Needed: [L1](https://caa.gov.lk/web/images/Direction/English/sec10/91_E.pdf) asks for clear terms, [L3](https://www.ft.lk/front-page/Data-protection-compliance-regime-takes-effect-on-1-Jan-2027/44-795776) starts 1 January 2027 | M | Owner text checked by a lawyer |
| P0 MP-02 | **Contact the shop and get order help.** WhatsApp and call buttons on the order page and shop page, with the order number already written, plus a platform help contact | Etsy [E2](https://help.etsy.com/hc/en-us/articles/115015440167-How-to-Request-a-Personalized-or-Custom-Item), Shopee [S4](https://seller.shopee.sg/edu/article/20335/improve-chat-response-rate), Amazon [A1](https://www.amazon.com/gp/help/customer/display.html?nodeId=GQ37ZCNECJKTFYQV) | Reach the shop without searching for a number | Fewer refused parcels | Fewer messages sent to the wrong place | Strong: WhatsApp is widely used ([L6](https://www.dailymirror.lk/print/business-news/Sri-Lankas-digital-engagement-hits-new-high-as-data-consumption-climbs-by-double-digits/273-329156), [L10](https://faq.whatsapp.com/5913398998672934/)) | S | Shop agrees to show a business number |
| P0 MP-03 | **Suspend a shop and hide rentals.** An admin can suspend or restore a shop, and hide a rental, with a reason | Shopee [S5](https://seller.shopee.sg/edu/article/93) (penalties) | Protected from bad shops | Clear reason and a way back | Can act the same day | Needed | M | None |
| P1 MP-04 | **Shop logo and trust facts.** Logo, joined date, delivery area and return rules on the shop page | Shopee [S17](https://seller.shopee.sg/edu/article/6954/marketing-tools), Daraz [D9](https://apify.com/mrdoe/daraz-product-review-seller-scraper) | Easier to judge a new shop | Own identity | Fewer questions | Strong | S | Cloudinary keys |
| P1 MP-05 | **Missing order messages.** Messages when a shop confirms and when it is delivered, with return and review links. Reminder to shops that haven't confirmed | Shopee [S19](https://help.shopee.sg/portal/4/article/76709) | Know what is happening | Fewer calls, fewer refused parcels | Fewer stuck orders | Strong, but each SMS costs money | S | SMS and email keys |
| P1 MP-06 | **Photo reviews.** Up to 3 photos on a verified review | Amazon [A2](https://www.amazon.com/gp/help/customer/display.html?nodeId=G8UYX7LALQC8V9KA), Shopee [S12](https://help.shopee.sg/portal/4/article/76455-%5BProduct-Ratings%5D-How-do-I-rate-and-review-a-product), Etsy [E7](https://help.etsy.com/hc/en-us/articles/115013197687-How-to-Leave-a-Review-on-Etsy), eBay [B9](https://www.ebay.com/help/default/default/default?id=4007) | See the real item | Proof of quality | Photos can be hidden with the review | Strong. Video uses more data, so leave it for later | M | Cloudinary keys, T-33 |
| P1 MP-07 | **Reviews from guest buyers.** A guest adds a past order to their account with order number and phone, then reviews it | None verified | Their voice counts, and their orders are in one place | More reviews early on | Still verified purchases only | Strong: guest cash orders are a main path | M | T-25, T-27 |
| P1 MP-08 | **Shop sales overview.** Sales, orders, average order, best sellers and cancelled orders for a period | Etsy [E4](https://help.etsy.com/hc/en-us/articles/115015774268-How-to-Use-Etsy-Stats-for-Your-Shop), eBay [B11](https://export.ebay.com/en/services-tools/seller-hub/monitoring-your-business-in-seller-hub/), Shopee [S17](https://seller.shopee.sg/edu/article/6954/marketing-tools) | Better stocked shops | See what sells | Same figures for support | Strong | M | T-37 merged |
| P1 MP-09 | **Stock list and low-stock alerts.** Change stock for all options on one page, and get a daily alert when low | Amazon [A5](https://sell.amazon.com/learn/inventory-management) | Fewer cancelled orders | Quick updates from a phone | Fewer complaints | Strong: shops also sell elsewhere | M | SMS and email keys for alerts |
| P1 MP-10 | **Shop holiday mode.** A shop pauses new orders until a date | Shopee [S6](https://seller.shopee.sg/edu/article/11), Etsy [E6](https://help.etsy.com/hc/en-us/articles/360000336327-How-to-Manage-Your-Shop-In-Case-of-Emergency), Amazon [A12](https://sellercentral.amazon.com/seller-forums/discussions/t/cc712ec8-09e3-48d9-a999-53e861734f19), eBay [B12](https://pages.ebay.com/seller-store-info/index.html) | No orders to a closed shop | Rest without bad ratings | Fewer late orders | Strong: Avurudu, Vesak, event season | S | None |
| P1 MP-11 | **Shop performance measures.** Confirmation time, late shipping, shop cancellations, returns at fault and unpaid commission | Amazon [A11](https://sell.amazon.com/blog/how-to-sell-groceries-amazon), Shopee [S5](https://seller.shopee.sg/edu/article/93), Etsy [E3](https://help.etsy.com/hc/en-us/articles/4403058372503-What-is-the-Star-Seller-Badge), eBay [B8](https://www.ebay.com/help/policies/selling-policies/seller-standards-policy?id=4347) | More reliable shops | Know what to improve | Find problem shops early | Strong. Show to admins and the shop first; badges later | M | T-37 merged |
| P1 MP-12 | **Saved addresses.** Save, edit and choose delivery addresses | Amazon [A8](https://www.amazon.com/gp/help/customer/display.html?nodeId=GW8M2CA96DDRRD7F), Shopee [S14](https://help.shopee.sg/portal/4/article/76615) | Faster checkout | Fewer wrong addresses | Fewer support cases | Strong | S | None |
| P1 MP-13 | **Better search and filters.** Size, colour, in-stock and rating filters, best-match order, small spelling mistakes allowed | eBay [B2](https://www.ebay.com/help/buying/search-tips/saved-searches?id=4051), Etsy [E4](https://help.etsy.com/hc/en-us/articles/115015774268-How-to-Use-Etsy-Stats-for-Your-Shop) | Find things faster | Found more often | See searches with no result | Strong. Add local spellings by hand | M | None |
| P1 MP-14 | **Related and recently viewed products.** Same category or shop on the product page, and items seen in this browser | Amazon [A8](https://www.amazon.com/gp/help/customer/display.html?nodeId=GW8M2CA96DDRRD7F), Shopee [S13](https://help.shopee.sg/portal/4/article/76564-%5BNew-to-Shopee%5D-What-happens-when-I-like-a-product) | Keep looking without going back | More views | No work | Strong | S | None |
| P1 MP-15 | **Shop for this event.** Admins link products and rentals to an event, shown on the event page | None: our own idea | Everything for the night in one place | Seen at the right moment | Reason for organisers to list with us | Strong | M | None |
| P1 MP-16 | **Rental availability calendar.** Free and booked days before sending a request | None verified | No wasted requests | Fewer declines | None | Strong | S | None |
| P1 MP-17 | **Rental handover and deposit return.** Record handed out, returned, damage and how much deposit was given back | None verified | Proof when a deposit is kept | Proof of damage | Facts for a dispute | Strong: deposits are often cash | M | Owner rule on deposits |
| P1 MP-18 | **Courier tracking links.** Pick a courier from a list; the tracking number opens its tracking page | Amazon [A9](https://www.amazon.com/gp/help/customer/display.html?nodeId=GENAFPTNLHV7ZACW), Shopee [S19](https://help.shopee.sg/portal/4/article/76709) | One tap to the parcel | Fewer 'where is it' calls | Clean courier names | Strong | S | Correct link for each courier |
| P1 MP-19 | **Order problem cases.** A case for 'not received', 'shop not answering' or a rejected return, with a time limit for the shop | Etsy [E9](https://help.etsy.com/hc/en-us/articles/5745586898199-How-to-Open-a-Case), eBay [B10](https://www.ebay.com/help/buying/returns-items-not-received-refunds-buyers/ask-ebay-step-help-buyers?id=4701), Shopee [S3](https://seller.shopee.sg/edu/article/24808), Amazon [A1](https://www.amazon.com/gp/help/customer/display.html?nodeId=GQ37ZCNECJKTFYQV) | Help beyond returns | Can answer with proof | One list with ages | Needed. With cash we can't hold the money, so no refund promise | M | MP-01, MP-02 |
| P1 MP-20 | **Report a product, shop or review.** Report button with a reason; admin list | Shopee [S15](https://help.shopee.sg/portal/4/article/76727), Etsy [E10](https://help.etsy.com/hc/en-us/articles/360000442208-How-to-Report-a-Review) | Can warn us | Protected from copies | Finds problems early | Needed: fakes and unsafe items | S | T-25, MP-03 |
| P1 MP-21 | **Monthly shop statement.** Monthly statement to print or download: sales, commission, coupons paid back, payments, balance | Shopee [S16](https://seller.shopee.sg/edu/article/6829), Etsy [E5](https://help.etsy.com/hc/en-us/articles/360035753053-How-Do-I-Download-My-Etsy-Data) | None | For their accounts and bank | Fewer balance questions | Strong | S | T-37 merged |
| P2 MP-22 | **Back-in-stock alerts.** Ask to be told when an option is back | None verified | Don't miss it | Sees demand | None | Good | M | SMS and email keys, MP-09 |
| P1 MP-23 | **Event search data and share buttons.** Event details for Google, and share by WhatsApp or link | Google [L11](https://developers.google.com/search/docs/appearance/structured-data/event) | Find events, share easily | Free reach | Free visits | Strong | S | T-31 |
| P1 MP-24 | **Safer coupon limits.** Minimum spend, start date, once per customer and an LKR limit | Amazon [A4](https://sell.amazon.com/blog/seller-promotions), Shopee [S10](https://seller.shopee.sg/edu/article/2526/vouchers) | Clear conditions | Controlled cost | Platform coupons can't overspend | Strong. We pay for platform coupons | M | T-37 merged |
| P1 MP-25 | **Admin second sign-in step.** Authenticator code for admins, later for shops | Amazon [A10](https://www.amazon.com/gp/help/customer/display.html?nodeId=TMmdiAyib3Uq4SCdLm) | Safer data | Can use it later | A stolen password is not enough | Strong. An app costs nothing per use | M | T-27 |
| P2 MP-26 | **Product questions and answers.** Public questions answered by the shop | None verified (old Amazon pages only) | Answers before buying | Answer once | Can hide | Good | M | T-25, MP-20 |
| P2 MP-27 | **Sale prices and flash deals.** Sale price with start and end | Shopee [S9](https://seller.shopee.sg/edu/article/672), Daraz [D7](https://www.daraz.lk/flash-sale), Amazon [A4](https://sell.amazon.com/blog/seller-promotions) | Real savings | Event-season sales | Can check false discounts | Good | L | MP-24 |
| P2 MP-28 | **Event kits and bundles.** One shop sells a set, or rental gear, together | Shopee [S8](https://seller.shopee.sg/edu/article/7062/about-bundle-deal), Daraz [D10](https://darazsellerhelp.blogspot.com/) | One tap for a full outfit | Larger orders | None | Strong for events | L | MP-15, MP-27 |
| P2 MP-29 | **Organiser shops and event merchandise.** Organisers send events for approval and sell merchandise in their own shop | None: our own idea | Official merchandise | New income | Less typing | Strong | L | MP-01, MP-15 |
| P2 MP-30 | **Bulk product upload.** Add or change products from a spreadsheet | Shopee [S7](https://seller.shopee.sg/edu/article/1267), eBay [B7](https://www.ebay.com/sellercenter/listings/ebay-bulk-listing-tools) | More choice | Saves hours | None | Useful when shops have many items | L | MP-09 |
| P2 MP-31 | **Courier connection.** Book a parcel and update its status from the courier | None verified; Sri Lankan couriers [L7](https://wordpress.org/plugins/koombiyo-delivery/) [L8](https://apps.shopify.com/farder-express-v2?locale=ko) | Live status | No retyping | Cash records can be compared | Good, one courier first | L | MP-18, courier agreement |
| P2 MP-32 | **Messages inside the site.** Chat linked to an order or product | Shopee [S4](https://seller.shopee.sg/edu/article/20335/improve-chat-response-rate), Etsy [E2](https://help.etsy.com/hc/en-us/articles/115015440167-How-to-Request-a-Personalized-or-Custom-Item) | Everything in one place | Quick answers | Proof for cases | Medium: WhatsApp already does most of this | L | MP-02, MP-20 |
| P2 MP-33 | **Personalised items.** Name or text on a shirt, with rules set by the shop | Etsy [E1](https://help.etsy.com/hc/en-us/articles/360000344528-How-to-Offer-Personalized-Listings) [E2](https://help.etsy.com/hc/en-us/articles/115015440167-How-to-Request-a-Personalized-or-Custom-Item) | Unique items | Higher prices | None | Strong for festival wear | M | MP-01 |
| P2 MP-34 | **Sinhala and Tamil.** Main pages, checkout and messages in three languages | None verified | Can shop in their language | Reach more people | More text to keep up | Strong. Start with checkout, policies and SMS | L | MP-01, a translator |
| P2 MP-35 | **Saved searches and event reminders.** Alert for a new match, or before an event | eBay [B2](https://www.ebay.com/help/buying/search-tips/saved-searches?id=4051) | Don't miss out | Reach interested people | None | Good | M | SMS and email keys, MP-13 |
| P2 MP-36 | **Personal recommendations.** Suggestions from orders and wishlist | Amazon [A8](https://www.amazon.com/gp/help/customer/display.html?nodeId=GW8M2CA96DDRRD7F) | Useful ideas | More sales | None | Later: too little data today | M | MP-14, MP-01 |
| P3 MP-37 | **Points and referral rewards.** Points on orders and invites | Shopee [S11](https://help.shopee.sg/portal/4/article/76769-%5BShopee-Coins%5D-What-is-Shopee-Coins) | Savings | Return visits | New cost and fraud risk | Weak now: 5% commission leaves little to give | XL | T-26, T-38 |
| P3 MP-38 | **Product comparison.** Compare items side by side | Amazon [A3](https://www.aboutamazon.com/news/retail/how-to-use-amazon-shopping-ai-assistant) | Little use for clothing and glow gear | Little | None | Weak | S | MP-13 |
| P3 MP-39 | **Make an offer.** Buyer suggests a price | eBay [B3](https://www.ebay.com/help/selling/listings/selling-buy-now/adding-best-offer-listing?id=4144) | May save | May sell old stock | More disputes | Mixed: people bargain, but cash orders have no binding payment | M | MP-32 |
| P3 MP-40 | **Auctions.** Bidding with an end time | eBay [B4](https://www.ebay.com/help/buying/bidding/bidding?id=4003) | Rare items | Rare | Heavy to police | Unsuitable with cash on delivery | XL | T-38 |
| P3 MP-41 | **Abandoned cart messages.** Reminder about items left in the cart | None verified | Reminder | Some extra sales | Needs consent | Weak now: guests give no contact until checkout | M | MP-01, SMS and email keys |
| P3 MP-42 | **Featured shops.** Shop row on the home page | None verified | Discover shops | Can be a plan benefit | Picks them | Later, with more shops | S | MP-04, MP-11 |
| P3 MP-43 | **Platform warehouse and delivery.** We store and send stock | Amazon [A6](https://sell.amazon.com/blog/fba-inventory) | Faster | Less work | Large cost | Unsuitable at this size | XL | Company decision |

## 7. Sri Lankan suitability

| Requirement | Today | Advice |
|---|---|---|
| LKR | Used everywhere, stored in cents | Keep |
| Cash on delivery | Built, with cash records | Limit fake orders first (T-25, T-26). Never promise refunds from money we don't hold |
| Bank transfer | Shops pay plans and commission by transfer | Set `PLATFORM_BANK_DETAILS` |
| Card payment | Locked | Keep locked until PayHere answers in writing. We found no split-payment feature in its public pages ([L9](https://support.payhere.lk/general-questions)) |
| Couriers | Shop types courier and number | Start with tracking links (MP-18). Koombiyo and Fardar have store plugins ([L7](https://wordpress.org/plugins/koombiyo-delivery/), [L8](https://apps.shopify.com/farder-express-v2?locale=ko)); API access is by request |
| Districts | Fee per district | Keep. Check that shops set realistic outstation fees |
| Languages | English only | Checkout, policies and SMS first (MP-34) |
| Phones | Pages are responsive, but the audit found the signed-in menu can't be reached at 360 px | Fix T-29 before launch. The country has 29.8 million mobile connections ([L5](https://datareportal.com/reports/digital-2027-sri-lanka)) |
| WhatsApp | Not used | Click-to-chat links are enough for now ([L6](https://www.dailymirror.lk/print/business-news/Sri-Lankas-digital-engagement-hits-new-high-as-data-consumption-climbs-by-double-digits/273-329156), [L10](https://faq.whatsapp.com/5913398998672934/)) |
| Shop onboarding | NIC or BR documents and admin approval | Add accepted seller terms (MP-01) and Cloudinary keys |

### Rules to check with a lawyer

- **Online selling:** Direction 91 of the Consumer Affairs Authority covers online sellers and platform operators ([L1](https://caa.gov.lk/web/images/Direction/English/sec10/91_E.pdf)). The extracts we saw mention clear terms for cancellation, returns, refunds and warranties, fair reviews, and an accessible way for customers to communicate. A press summary adds business identity and contact details ([L2](https://www.sundaytimes.lk/260726/news/online-shoppers-demand-sellers-come-clean-650393.html)). We did not read the full text.
- **Personal data:** key parts of the Personal Data Protection Act start on 1 January 2027 ([L3](https://www.ft.lk/front-page/Data-protection-compliance-regime-takes-effect-on-1-Jan-2027/44-795776)), ten days after this report. Some parts, including penalties, had no date in November ([L4](https://www.dailymirror.lk/breaking-news/Legal-experts-flag-unique-compliance-landscape-in-staggered-PDPA-rollout/108-346685)). We store NIC documents, addresses and phone numbers, so a privacy notice should not wait.

## 8. Events and rentals: our advantage

We did not find evidence of these at the five marketplaces, but we did not search each one deeply for them.

| Idea | Today | Item |
|---|---|---|
| Products and rentals on an event page | No link | MP-15 |
| Rental calendar | Checked only after a request | MP-16 |
| Deposit and return record | Not recorded after handover | MP-17 |
| Suggestions based on an event | None | Starts with MP-15, later MP-36 |
| Event kits with rental gear | None | MP-28 |
| Organiser shops and merchandise | Admin posts all events | MP-29 |

Tickets should stay on the organiser's own link. Selling them means holding other people's money, which is the same open question as PayHere.

## 9. The 10 features to add next

Ordered by value. The build order is at the end of this section. Items marked T- are already planned; they are here because they matter more than anything new.

### 1. Policy pages and recorded consent — MP-01, P0

- **Why it matters:** Customers and shops need written rules, and a consumer directive asks for clear terms (see section 7).
- **Inspired by:** Shopee [S2](https://help.shopee.sg/portal/4/article/77152-Refunds-and-Return-Policy) [S18](https://help.shopee.sg/portal/4/article/77151), Etsy [E8](https://help.etsy.com/hc/en-us/articles/7471925990807-Etsy-s-Purchase-Protection-Program), Daraz [D4](https://www.daraz.lk/return-policy/)
- **What we lack:** No such pages in `src/app`; nothing records acceptance.
- **How it should work:** Draft the five pages, get them checked, then record each shop's consent.
- **Effort:** M. **Depends on:** Owner text checked by a lawyer.
- **Accepted when:**
  - All five pages are linked from the footer; terms, returns and privacy are also linked at checkout.
  - The returns page shows the return window from settings, not a typed number.
  - A new shop can't apply without accepting the current seller terms; version and time are saved.
  - Existing shops are asked to accept once, and again when the version changes.

### 2. Rate limiting (with T-26, fake order limits) — T-25, P0

- **Why it matters:** Anyone can try passwords or guess orders without limit.
- **Inspired by:** None verified: platforms don't publish these limits
- **What we lack:** No limit code exists in `src/`.
- **How it should work:** Count tries in our own database and pause after too many, with a clear message. T-26 goes with it: limit open guest cash orders per phone number.
- **Effort:** M + S. **Depends on:** None (owner decision D1; our advice is Postgres).
- **Accepted when:**
  - The 6th wrong password within 15 minutes for one email is refused, then works again later.
  - Calling the sign-in address directly is limited too.
  - Order lookup and coupon checks are limited per visitor.
  - A correct sign-in is not blocked by another person's traffic on the same mobile network.
  - A guest phone number can't hold more than the set number of open cash orders.
  - A blocked order takes no stock and no coupon use.
  - The customer sees why and how to continue.

### 3. Password reset — T-27, P0

- **Why it matters:** A locked-out shop can't see its orders.
- **Inspired by:** Common practice; Amazon shows wider account security ([A10](https://www.amazon.com/gp/help/customer/display.html?nodeId=TMmdiAyib3Uq4SCdLm))
- **What we lack:** No reset page or code exists.
- **How it should work:** Email a link that works once and ends after a short time. The answer is the same whether the account exists or not.
- **Effort:** M. **Depends on:** T-25, email keys.
- **Accepted when:**
  - The link works once and expires.
  - Unknown emails get the same answer.
  - Old sessions end after a reset.
  - Requests are limited by T-25.

### 4. Contact the shop and get order help — MP-02, P0

- **Why it matters:** Most problems end with one message to the shop.
- **Inspired by:** Etsy [E2](https://help.etsy.com/hc/en-us/articles/115015440167-How-to-Request-a-Personalized-or-Custom-Item), Shopee [S4](https://seller.shopee.sg/edu/article/20335/improve-chat-response-rate), Amazon [A1](https://www.amazon.com/gp/help/customer/display.html?nodeId=GQ37ZCNECJKTFYQV)
- **What we lack:** Shops see the customer's phone, but customers see no shop contact.
- **How it should work:** A WhatsApp button on the order, with the order number already written.
- **Effort:** S. **Depends on:** Shop agrees to show a business number.
- **Accepted when:**
  - A customer who can see an order can open WhatsApp to that shop with the order number in the message.
  - The number shown is a business number the shop chose, never its private account phone by default.
  - Every page has a way to reach acyncravers.lk.
  - No phone number is shown for demo shops.

### 5. Suspend a shop and hide rentals — MP-03, P0

- **Why it matters:** One bad shop can hurt trust in all of them.
- **Inspired by:** Shopee [S5](https://seller.shopee.sg/edu/article/93) (penalties)
- **What we lack:** `SUSPENDED` exists in the schema but no action sets it; admin can hide products and reviews only.
- **How it should work:** An admin suspends the shop with a reason. New orders stop, while open orders and returns continue.
- **Effort:** M. **Depends on:** None.
- **Accepted when:**
  - Suspending hides the shop, products and rentals at once and stops new orders and bookings.
  - Open orders, returns and the ledger stay usable, so customers are not stranded.
  - Suspend, restore and rental hide need a reason and are written to the audit log.
  - The shop is told why.

### 6. Missing order messages — MP-05, P1

- **Why it matters:** Silence after ordering leads to calls and refused parcels.
- **Inspired by:** Shopee [S19](https://help.shopee.sg/portal/4/article/76709)
- **What we lack:** Messages exist for placed, shipped, cancelled and returns; none for confirmed or delivered.
- **How it should work:** Short messages on confirmed and delivered, plus a reminder to slow shops.
- **Effort:** S. **Depends on:** SMS and email keys.
- **Accepted when:**
  - Confirmed and delivered each send one message at most.
  - The delivered message gives the last day for a return.
  - A shop gets one reminder when an order waits longer than the set time.
  - A failed message never blocks the order.

### 7. Shop for this event — MP-15, P1

- **Why it matters:** It gives people a reason to choose us over a general marketplace.
- **Inspired by:** None: our own idea
- **What we lack:** Events have no link to products or rentals.
- **How it should work:** An admin picks outfits, glow gear and rentals for each event page.
- **Effort:** M. **Depends on:** None.
- **Accepted when:**
  - An admin can link and order products and rentals for an event.
  - Only public, buyable items show.
  - Ended events keep the page but drop the shopping section.
  - Product pages can show the upcoming event.

### 8. Reviews from guest buyers — MP-07, P1

- **Why it matters:** New shops need reviews, and many cash buyers will be guests.
- **Inspired by:** None verified
- **What we lack:** Reviews need `Order.customerId`, so guest orders can never be reviewed.
- **How it should work:** A guest adds the order to an account with order number and phone, then reviews it.
- **Effort:** M. **Depends on:** T-25, T-27.
- **Accepted when:**
  - Order number and matching phone attach the order to the signed-in account.
  - An order that already has an account can't be taken over.
  - Wrong tries are limited and give one general message.
  - After attaching, a delivered item can be reviewed.

### 9. Stock list and low-stock alerts — MP-09, P1

- **Why it matters:** Wrong stock leads to cancelled orders.
- **Inspired by:** Amazon [A5](https://sell.amazon.com/learn/inventory-management)
- **What we lack:** Stock is changed one product at a time; no alerts.
- **How it should work:** One list to change all stock, and one daily low-stock message.
- **Effort:** M. **Depends on:** SMS and email keys for alerts.
- **Accepted when:**
  - A shop edits many stock numbers and saves once.
  - A sale during editing is not overwritten.
  - One daily summary, not one message per item.
  - Each option can have its own low level.

### 10. Rental availability calendar — MP-16, P1

- **Why it matters:** People book by date, so show dates first.
- **Inspired by:** None verified
- **What we lack:** `availableQuantity` already works, but only after the request is sent.
- **How it should work:** A calendar on the rental page that uses the existing booking rule.
- **Effort:** S. **Depends on:** None.
- **Accepted when:**
  - Days without enough free items are marked.
  - Uses the same rule as booking.
  - Shows numbers only, never other customers' details.
  - Dates follow Sri Lanka time.

### Best sequence

1. **Make the base safe:** separate Preview, set the missing Production keys, merge T-37 after your review.
2. **Launch blockers:** T-25 with T-26, T-27, T-29, MP-01, MP-02, MP-03.
3. **First weeks after launch:** MP-05, MP-15, MP-07, MP-09, MP-16.
4. Then the rest of P1 in the roadmap order.

Start writing the policy text now, because it needs a lawyer and not code.

## 10. Sources

Checked by search on 2026-12-22. Many pages show no date.


**Amazon**

- A1: [A-to-z Guarantee: buyers contact the seller first, then can claim a refund for non-delivery, damage or a refused return](https://www.amazon.com/gp/help/customer/display.html?nodeId=GQ37ZCNECJKTFYQV)
- A2: [Verified Purchase label; reviews with text, image or video](https://www.amazon.com/gp/help/customer/display.html?nodeId=G8UYX7LALQC8V9KA)
- A3: [Compare similar products, also from search results](https://www.aboutamazon.com/news/retail/how-to-use-amazon-shopping-ai-assistant)
- A4: [Seller coupons and time-limited deals, each with a dashboard](https://sell.amazon.com/blog/seller-promotions)
- A5: [Inventory dashboard, low-stock alerts, demand planning](https://sell.amazon.com/learn/inventory-management)
- A6: [Fulfilment by Amazon: stock held in Amazon's centres](https://sell.amazon.com/blog/fba-inventory)
- A7: [Most items returnable within 30 days](https://www.amazon.com/gp/help/customer/display.html?nodeId=GKM69DUUYKQWKWX7)
- A8: [Account area with lists, addresses, recommendations and browsing history](https://www.amazon.com/gp/help/customer/display.html?nodeId=GW8M2CA96DDRRD7F)
- A9: [Track a package from Your Orders](https://www.amazon.com/gp/help/customer/display.html?nodeId=GENAFPTNLHV7ZACW)
- A10: [Two-step verification by text message or app](https://www.amazon.com/gp/help/customer/display.html?nodeId=TMmdiAyib3Uq4SCdLm)
- A11: [Seller targets: order defects under 1%, cancellations under 2.5%, late shipments under 4%](https://sell.amazon.com/blog/how-to-sell-groceries-amazon)
- A12: [Seller vacation mode (forum post, not a policy page)](https://sellercentral.amazon.com/seller-forums/discussions/t/cc712ec8-09e3-48d9-a999-53e861734f19)

**Daraz**

- D1: [Selling on Daraz Sri Lanka: weekly settlement of delivered orders, commission taken from each order](https://www.daraz.lk/sell-on-daraz/)
- D2: [Commission by category, for example 4% on some mobiles and 16.20% on several accessory categories (undated)](https://pages.daraz.lk/wow/i/lk/help/marketplace-commission-structure?hybrid=1)
- D3: [Returns FAQ: no returns after 7 days](https://pages.daraz.lk/wow/i/lk/help/returns-refunds-faq?hybrid=1)
- D4: [Returns policy: 14 days in one version, 7 days for non-Mall items in another. Change of mind only in some categories](https://www.daraz.lk/return-policy/)
- D5: [Warranty policy: claims go to the seller or brand service centre](https://pages.daraz.lk/wow/i/lk/help/warranty-policy?hybrid=1)
- D6: [Voucher codes for shoppers](https://www.daraz.lk/vouchers-services/)
- D7: [Flash sale page mentioning cash on delivery (title dated 2023)](https://www.daraz.lk/flash-sale)
- D8: [Buyer help centre: tracking, cancellation and returns tools](https://buyer-helpcenter.daraz.lk/s/helpcenter/)
- D9: [Third party, not Daraz: lists positive rating, ship-on-time and chat response figures on seller pages](https://apify.com/mrdoe/daraz-product-review-seller-scraper)
- D10: [Third party, not Daraz (2020-2021): seller vouchers and bundles](https://darazsellerhelp.blogspot.com/)

**Shopee**

- S1: [Shopee Guarantee: payment held until the buyer confirms receipt or the period ends](https://help.shopee.sg/portal/4/article/77354-Shopee%20Guarantee%20Period)
- S2: [Refunds and returns policy](https://help.shopee.sg/portal/4/article/77152-Refunds-and-Return-Policy)
- S3: [Sellers can dispute a return; Shopee reviews evidence from both sides](https://seller.shopee.sg/edu/article/24808)
- S4: [Chat response rate: replies within 12 hours, measured over 30 days](https://seller.shopee.sg/edu/article/20335/improve-chat-response-rate)
- S5: [Seller penalty points](https://seller.shopee.sg/edu/article/93)
- S6: [Vacation mode stops new orders; existing orders must still ship](https://seller.shopee.sg/edu/article/11)
- S7: [Mass upload with a template](https://seller.shopee.sg/edu/article/1267)
- S8: [Bundle deals](https://seller.shopee.sg/edu/article/7062/about-bundle-deal)
- S9: [A shop's own flash deals](https://seller.shopee.sg/edu/article/672)
- S10: [Shop and product vouchers](https://seller.shopee.sg/edu/article/2526/vouchers)
- S11: [Shopee Coins: spent on later orders, and they expire](https://help.shopee.sg/portal/4/article/76769-%5BShopee-Coins%5D-What-is-Shopee-Coins)
- S12: [Reviews with text, images and video](https://help.shopee.sg/portal/4/article/76455-%5BProduct-Ratings%5D-How-do-I-rate-and-review-a-product)
- S13: [Liked products list, filter by availability, find similar](https://help.shopee.sg/portal/4/article/76564-%5BNew-to-Shopee%5D-What-happens-when-I-like-a-product)
- S14: [Up to 10 saved addresses](https://help.shopee.sg/portal/4/article/76615)
- S15: [Report this product](https://help.shopee.sg/portal/4/article/76727)
- S16: [Income statements to download, up to 24 months](https://seller.shopee.sg/edu/article/6829)
- S17: [Marketing tools, shop decoration and Business Insights](https://seller.shopee.sg/edu/article/6954/marketing-tools)
- S18: [Prohibited and restricted items policy](https://help.shopee.sg/portal/4/article/77151)
- S19: [What to do when an order is late](https://help.shopee.sg/portal/4/article/76709)
- S20: [Order cancellations](https://seller.shopee.sg/edu/article/6860)

**Etsy**

- E1: [Up to 5 custom fields per listing: text, options or file upload](https://help.etsy.com/hc/en-us/articles/360000344528-How-to-Offer-Personalized-Listings)
- E2: [Buyers request a custom item through Messages](https://help.etsy.com/hc/en-us/articles/115015440167-How-to-Request-a-Personalized-or-Custom-Item)
- E3: [Star Seller badge: replies, on-time shipping, rating](https://help.etsy.com/hc/en-us/articles/4403058372503-What-is-the-Star-Seller-Badge)
- E4: [Shop stats: visits, orders, conversion, revenue, search terms](https://help.etsy.com/hc/en-us/articles/115015774268-How-to-Use-Etsy-Stats-for-Your-Shop)
- E5: [Monthly statements and order history as CSV](https://help.etsy.com/hc/en-us/articles/360035753053-How-Do-I-Download-My-Etsy-Data)
- E6: [Vacation mode with an auto-reply](https://help.etsy.com/hc/en-us/articles/360000336327-How-to-Manage-Your-Shop-In-Case-of-Emergency)
- E7: [Reviews with photo or video](https://help.etsy.com/hc/en-us/articles/115013197687-How-to-Leave-a-Review-on-Etsy)
- E8: [Purchase protection: not delivered, damaged, late or not as described](https://help.etsy.com/hc/en-us/articles/7471925990807-Etsy-s-Purchase-Protection-Program)
- E9: [Contact the seller first, open a case after 48 hours](https://help.etsy.com/hc/en-us/articles/5745586898199-How-to-Open-a-Case)
- E10: [Report a review, its photo or video](https://help.etsy.com/hc/en-us/articles/360000442208-How-to-Report-a-Review)
- E11: [Sales, discounts and targeted offers with results](https://help.etsy.com/hc/en-us/articles/10603291042967-Newly-Crafted-Etsy-Updates-for-Your-Shop)
- E12: [Returns and exchanges](https://help.etsy.com/hc/en-us/articles/115015440807-How-to-Return-or-Exchange-an-Item-on-Etsy)

**eBay**

- B1: [Watchlist with alerts](https://www.ebay.com/help/buying/search-tips/watchlist?id=4046)
- B2: [Saved searches with email alerts for new matches](https://www.ebay.com/help/buying/search-tips/saved-searches?id=4051)
- B3: [Best Offer: seller accepts, counters or declines](https://www.ebay.com/help/selling/listings/selling-buy-now/adding-best-offer-listing?id=4144)
- B4: [Auctions with automatic bidding](https://www.ebay.com/help/buying/bidding/bidding?id=4003)
- B5: [Money Back Guarantee; the buyer must have paid through eBay checkout](https://www.ebay.com/help/policies/ebay-money-back-guarantee-policy/ebay-money-back-guarantee-policy?id=4210)
- B6: [Seller Hub](https://www.ebay.com/help/selling/selling-tools/seller-hub?id=4095)
- B7: [Bulk listing by CSV or spreadsheet](https://www.ebay.com/sellercenter/listings/ebay-bulk-listing-tools)
- B8: [Seller standards](https://www.ebay.com/help/policies/selling-policies/seller-standards-policy?id=4347)
- B9: [Feedback with comments and pictures](https://www.ebay.com/help/default/default/default?id=4007)
- B10: [eBay steps in after 3 business days](https://www.ebay.com/help/buying/returns-items-not-received-refunds-buyers/ask-ebay-step-help-buyers?id=4701)
- B11: [Sales, cost and traffic reports; coupons, sale events, volume pricing](https://export.ebay.com/en/services-tools/seller-hub/monitoring-your-business-in-seller-hub/)
- B12: [Time Away setting](https://pages.ebay.com/seller-store-info/index.html)
- B13: [Returns and refunds help](https://www.ebay.com/help/returns-refunds)
- B14: [Help and tracking for guest buyers](https://www.ebay.com/help/default/default/get-help-bought-guest?id=4065)

**Sri Lanka and technical**

- L1: [Consumer Affairs Authority Direction 91 (Gazette 2332/15, 17 May 2023) for online sellers and platform operators](https://caa.gov.lk/web/images/Direction/English/sec10/91_E.pdf)
- L2: [Press summary: business identity, contact details, delivery charges, return procedures](https://www.sundaytimes.lk/260726/news/online-shoppers-demand-sellers-come-clean-650393.html)
- L3: [Key parts of the Personal Data Protection Act start on 1 January 2027](https://www.ft.lk/front-page/Data-protection-compliance-regime-takes-effect-on-1-Jan-2027/44-795776)
- L4: [Some parts of the Act, including penalties, had no start date as of November 2026](https://www.dailymirror.lk/breaking-news/Legal-experts-flag-unique-compliance-landscape-in-staggered-PDPA-rollout/108-346685)
- L5: [29.8 million mobile connections and 14.9 million internet users, late 2026](https://datareportal.com/reports/digital-2027-sri-lanka)
- L6: [Press figure: over 15.7 million WhatsApp users, September 2025](https://www.dailymirror.lk/print/business-news/Sri-Lankas-digital-engagement-hits-new-high-as-data-consumption-climbs-by-double-digits/273-329156)
- L7: [Koombiyo plugin: waybills, tracking, pickup, one account per vendor. API access is given on request](https://wordpress.org/plugins/koombiyo-delivery/)
- L8: [Fardar Express app: order transfer and status](https://apps.shopify.com/farder-express-v2?locale=ko)
- L9: [PayHere help. No split-settlement or marketplace feature was found in our search](https://support.payhere.lk/general-questions)
- L10: [WhatsApp click-to-chat links with a ready-written message](https://faq.whatsapp.com/5913398998672934/)
- L11: [What Google needs to show events in search](https://developers.google.com/search/docs/appearance/structured-data/event)
