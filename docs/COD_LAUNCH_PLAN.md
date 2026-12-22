# COD-first launch — audit and implementation plan (T-37)

> Owner decision 2026-12-22: launch on cash on delivery; card payments stay off until PayHere confirms a marketplace model
> ([PAYHERE_MARKETPLACE_QUESTIONS.md](PAYHERE_MARKETPLACE_QUESTIONS.md)). Results: [COD_LAUNCH_QA_REPORT.md](COD_LAUNCH_QA_REPORT.md).

## 1. Audit (before this work)
| Area | Found | Gap |
|---|---|---|
| Vendor-wise orders | One `Order` + one `VendorOrder` per shop, with item snapshots | No commission, cash or refund fields |
| Commission | None (REQUIREMENTS said "no commission") | Everything |
| COD cash | One admin button per whole order, "Mark COD payment collected" | No record of who took the cash, how much, or per shop |
| Payouts / balances | None; vendor bank details are collected but unused | Everything |
| Cancellation | Shop only, before shipping. Unpaid card orders by the customer | No customer or admin cancel, no reason, refused parcels had no way out of "Shipped", coupon use not returned |
| Refunds / returns | `REFUNDED` exists but nothing sets it | Everything |
| Delivery fee | Constant 0, "Arranged by each shop" | Everything |
| Reports | Counts on the dashboard | Everything |
| Card payments | On whenever the merchant ID and secret are set; money goes to one platform account | No off switch, no way to pass money to shops |

## 2. Who holds the money (COD)
| `codCollector` | Who takes the cash | Who ends up holding it | What is then owed |
|---|---|---|---|
| `VENDOR` | The shop or its rider | The shop | Shop owes the platform the commission |
| `VENDOR_COURIER` | The shop's courier | The courier, then the shop | Shop owes the platform the commission |
| `PLATFORM` | The platform's courier account | The platform, **once an admin records receiving it** | Platform owes the shop the cash minus commission |

- The shop picks `VENDOR` or `VENDOR_COURIER` when shipping. Only an admin can set `PLATFORM`.
- Commission is earned when a part is **delivered**, whoever holds the cash. Cash reaches the ledger only for `PLATFORM`, and only for the amount recorded.
- The ledger is append-only. Balance above 0 = platform owes shop; below 0 = shop owes platform.
- Settlement: the shop transfers what it owes to `PLATFORM_BANK_DETAILS`, or the platform pays the shop. An admin records it with the bank reference.

## 3. Rules
- **Commission** = rate × (items − coupon share), rounded to the cent. Never on delivery. The rate is fixed on each order at checkout. Launch default **5%** (owner, 2026-12-22): the shop keeps 95% of the items after coupon, plus all of the delivery fee. An admin can change the rate at `/admin/finance`, or set one for a single shop; both apply to new orders only. Cancelled parts are never charged.
- **Refunds and commission** = a partial refund gives back commission in proportion to the item value refunded. Refunding everything the customer paid gives back all of it, even if they had paid short. Every change is a new ledger entry.
- **Coupons**: see section 4.
- **Delivery fee** = the shop's flat fee, or its fee for the customer's district; free above the shop's threshold (item subtotal before coupon). A shop with no fee set can't take orders. If the total changes while the customer is checking out, the order is refused and re-quoted.
- **Cancel** = customer, shop or admin before shipping; shop or admin after shipping only as "delivery failed, parcel is back". Restores stock, and the coupon use when the whole order is cancelled.
- **Returns** = delivered COD parts, within 7 days by default (admin setting). Request → approve/reject → received → refunded. A rejection can be escalated to an admin. Refunds are paid outside the site and recorded with who paid, how and the reference. They can't exceed the cash recorded, and they reverse commission in proportion.
- **Order payment status** is derived: `PAID` when every delivered part's cash is recorded in full, `REFUNDED` when all of it is refunded.

## 4. Who pays for a coupon
| | Platform-funded | Vendor-funded |
|---|---|---|
| Created at | `/admin/coupons` (no shop on the coupon) | `/vendor/coupons` (belongs to one shop) |
| Discounts | Every shop part in the cart | Only that shop's part |
| Who pays for it | acyncravers.lk | That shop |
| Commission | On the discounted item subtotal | On the discounted item subtotal |
| Ledger on delivery | `COMMISSION` (−) and `COUPON_CREDIT` (+ the full discount) | `COMMISSION` (−) only |
| On a refund | Commission given back and coupon credit taken back, in the same proportion | Commission given back |
| Cancelled | Nothing posted | Nothing posted |

Example: one item of LKR 1,000, a 10% coupon, delivery LKR 300, 5% commission, and the shop collects the cash.

| | No coupon | Platform-funded | Vendor-funded |
|---|---|---|---|
| Customer pays | 1,300 | 1,200 | 1,200 |
| Commission | 50 | 45 | 45 |
| Coupon paid back to the shop | — | 100 | — |
| Shop ends up with (delivery included) | 1,250 | **1,255** | 1,155 |
| Platform ends up with | +50 | −55 | +45 |

- The platform's part of the discount is fixed on each shop part at checkout (`VendorOrder.platformDiscountCents`), so later coupon changes don't affect placed orders.
- The shop gets LKR 5 more with a platform coupon than with none, because commission is taken on the discounted subtotal and the whole discount is paid back.
- **A platform coupon costs the platform more than its commission once the discount is above about 5%.** Give platform coupons a use limit and an end date.
- The credit first lowers what the shop owes. If the balance goes above 0, the platform owes the shop a payout.

## 5. Build order and dependencies
| Step | Work | Needs |
|---|---|---|
| A | Additive migration `cod_accounting` (new tables, nullable columns, checks, ledger trigger) | — |
| B | Card payment lock | — |
| C | Delivery fees: settings, quote, product page, cart, checkout | A |
| D | Commission snapshot at checkout | A, C |
| E | Order cancellation; delivery posts commission | A, D |
| F | COD cash records, derived payment status | E |
| G | Ledger, payouts, settlements, adjustments | A, E, F |
| H | Returns and refunds | F, G |
| I | Reconciliation, reports, CSV | F–H |
| J | Real-database tests, E2E, QA report | all |

## 6. Deploy notes (nothing deployed)
1. Run `prisma migrate deploy` before promoting the code. It adds only; no existing row is changed.
2. Every shop must set a delivery fee before it can take orders again.
3. New orders are charged 5% from the moment the code is live. Tell shops first.
4. Preview has no database setting now (checked 2026-12-22), but its current build is from 1 December and shows the same product IDs as Production, so it probably still uses the Production database. Give Preview its own database and redeploy it before testing there. Full list: launch blockers in [COD_LAUNCH_QA_REPORT.md](COD_LAUNCH_QA_REPORT.md).
5. Orders placed before T-37 have no commission and post nothing to the ledger. Old "PAID" orders keep their status.
