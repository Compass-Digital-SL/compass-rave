# PayHere marketplace payments — findings and questions (Phase 2)

> Status 2026-12-22: **not confirmed.** Live card payments stay locked in code (`LIVE_CARD_PAYMENTS_APPROVED = false` in `src/lib/payhere/config.ts`).
> PayHere's own sites could not be opened from the environment this was written in. Everything under "Findings" comes from web search results and third-party pages. Treat it as leads to check, not facts.

## 1. Findings (unconfirmed)
| Topic | What was found | Source type |
|---|---|---|
| Are marketplaces allowed at all? | One hosting company's comparison reportedly says PayHere does **not** accept multi-vendor marketplaces, drop-shipping or donations | Third party: websitehosting.lk, payment gateways page |
| Split payments | Two comparison sites say PayHere has them; no PayHere page was found that describes them | Third party |
| Approval | A public GitHub issue on another project advises getting PayHere's explicit approval for a marketplace first | Third party |
| Partial refunds | Search results for the Refund API page describe an amount field for partial refunds; an older Refund Process page says full refunds only | PayHere support pages, seen as search excerpts only |
| Holding funds | Terms reportedly say PayHere "does not hold any of your funds" | PayHere legal page, seen as an excerpt only |
| Payout time | About 2 working days | Third party |

Note: `payhere.co` is a different company. Sri Lanka's PayHere is `payhere.lk`.

**Main risk:** if marketplaces are not accepted, taking card payments for other shops on one merchant account could get the account suspended. Ask question 1 first.

## 2. What the code does today
Card checkout takes one payment for the whole order into **one platform merchant account**. Shops get nothing automatically, and card orders post nothing to the shop ledger. So it must not go live as it is, whichever model PayHere confirms.

## 3. Possible models
| Model | How money moves | Work needed here | Depends on |
|---|---|---|---|
| A. Platform account, manual payouts | Customer → platform → shops by bank transfer | Post card sales, fees, refunds and chargebacks to the ledger that COD already uses | PayHere allowing it in writing; legal/tax advice on holding shops' money |
| B. Split settlement | PayHere pays each shop and the platform | Store a PayHere ID per shop; send the split; reconcile it | PayHere supporting splits |
| C. One merchant account per shop | Customer → each shop | Encrypted keys per shop; one payment per shop in a mixed cart; commission billed as with COD | Every shop having its own approved account |
| D. No card payments | COD only | None | — |

Working preference: **B** if it exists, else **A** with written approval. C makes a customer with a two-shop cart pay twice.

## 4. Questions to send to PayHere
Ready to copy:

> Hello PayHere team,
>
> We run acyncravers.lk, an online marketplace in Sri Lanka. Independent shops sell party and event products. A customer can buy from several shops in one order. We plan to charge shops a commission. Please answer in writing:
>
> **Collecting payments for several independent vendors**
> 1. Does PayHere accept multi-vendor marketplaces? If so, under which merchant category, plan and agreement?
> 2. Which documents do you need from us, and from each vendor?
> 3. Are any products or services on our site not allowed (for example event tickets, or rental deposits)?
>
> **Split settlements**
> 4. Can one payment be split between several vendors and our commission? If so, please send the API documentation.
> 5. Can the split be different for each order, and include delivery fees that go fully to the vendor?
> 6. Who pays your transaction fee in a split: the platform, the vendor, or shared?
> 7. Can a vendor's share be held until delivery is confirmed?
>
> **One platform merchant account**
> 8. May we collect on one merchant account for several vendors and pay them ourselves by bank transfer?
> 9. If so, do we need any extra licence, agreement or limit, including anything from the Central Bank of Sri Lanka?
> 10. Whose name appears on the customer's bank statement, and who is the merchant of record?
>
> **Individual vendor accounts**
> 11. Does each vendor need its own PayHere merchant account? Can individuals without a business registration get one?
> 12. Can we onboard vendors by API or a partner programme, and start payments for them without storing their merchant secrets?
> 13. How would a customer pay once for an order from two vendors?
>
> **Refunds and partial refunds**
> 14. Do you support partial refunds, and several partial refunds on one payment? By API, portal, or both? Is there a time limit?
> 15. Are your transaction fees returned on a refund?
> 16. In a split payment, whose balance does a refund come from? What if the vendor was already paid?
> 17. Who is responsible for chargebacks, how are we told, and what is the fee?
> 18. Do refunds and chargebacks send a signed server notification?
>
> **Settlement and reconciliation**
> 19. What are the settlement times, minimum amounts, reserves and fees for our plan?
> 20. Can we get a settlement report by API or CSV that links each payout to payment IDs, our order IDs, fees and refunds?
> 21. Can we test marketplace payments, partial refunds and chargebacks in the sandbox?
> 22. The Refund and Subscription APIs need approved server IP addresses. Our hosting has no fixed IP. What do you suggest?
>
> **Vendor subscriptions**
> 23. Vendors also pay us a monthly plan fee. Can we take that as a normal recurring payment on our own account now, separately from marketplace sales?

## 5. Before live cards can be switched on
- [ ] PayHere's written answers to 1, 4, 8, 11, 14, 17 and 20 are saved with the business records.
- [ ] The owner picks a model; an accountant or lawyer has checked holding vendor money, tax and invoices.
- [ ] Card sales, gateway fees, refunds and chargebacks post to the vendor ledger and show in the admin reports.
- [ ] Returns work for card orders (today they are COD only).
- [ ] The whole flow is tested in the PayHere sandbox, including a wrong signature and a repeated notification.
- [ ] The owner approves; only then does `LIVE_CARD_PAYMENTS_APPROVED` change, in a reviewed commit.
