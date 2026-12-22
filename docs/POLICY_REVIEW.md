# Policy pages: what to decide before launch (MP-01)

The six pages under `/policies/` are **drafts**. They describe how the site works today. They are not legal advice, and no lawyer has checked them. Each open point shows on the page as **[To confirm: …]**.

## You decide
| # | Question | Page |
|---|---|---|
| 1 | Registered business name, registration number and address | Terms, Privacy |
| 2 | Who answers questions about personal data | Privacy |
| 3 | Minimum age to order, rent or open a shop | Terms |
| 4 | How soon a shop must confirm and send an order; usual delivery times | Delivery, Seller terms |
| 5 | Who pays to send items back; how fast shops must answer and refund | Returns |
| 6 | Rentals: late, lost or damaged gear; cancelling a confirmed booking | Terms |
| 7 | How often shops settle, what happens if they pay late, notice before raising commission | Seller terms |
| 8 | Plan fee refunds when a shop leaves or is suspended | Seller terms |
| 9 | How long orders, accounts, shop documents and rejected applications are kept (nothing is deleted automatically today) | Privacy |
| 10 | Which outside services are in use at launch, and where they keep data | Privacy |

## Ask the lawyer
1. **Direction 91** of the Consumer Affairs Authority ([Gazette 2332/15](https://caa.gov.lk/web/images/Direction/English/sec10/91_E.pdf), 17 May 2023) covers online sellers and platforms. **We could not open the official text**, so the drafts were not checked against it. Ask what must be shown about you and each shop, whether customers get a cooling-off period to cancel, any time limits for refunds, and whether the pages are needed in Sinhala and Tamil.
2. What acyncravers.lk is responsible for when a shop sells something faulty or doesn't deliver; limits of liability; how disputes are settled.
3. **Personal Data Protection Act** (key parts start on 1 January 2027): the legal ground for each use, NIC photos, data kept abroad, time to answer requests, how customers complain.
4. The prohibited items list: is it complete and correct?
5. Whether the tick box and the saved version and date are enough proof that a shop accepted the terms.

## Making the text final
1. Edit the pages in `src/app/policies/` and `src/components/policies/seller-terms.tsx`, and remove every `<ToConfirm>`.
2. Change `SELLER_TERMS_VERSION` in `src/lib/policies/rules.ts` from `draft-1` to the start date, for example `2027-01-15`. The draft notices disappear. A test fails if any open point is left.
3. Every shop is then asked to accept the final version, even if it accepted the draft.

Do this **before** the pages go live. Change the version again whenever the meaning of the seller terms changes.
