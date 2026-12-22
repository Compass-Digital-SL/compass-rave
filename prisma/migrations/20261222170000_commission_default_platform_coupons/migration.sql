-- Launch commission is 5%. Only the default changes: a rate an admin saved, and the rate on placed orders, stay as they are.
ALTER TABLE "PlatformSettings" ALTER COLUMN "commissionBps" SET DEFAULT 500;

-- Platform-funded coupons are paid back to the shop through the ledger.
ALTER TYPE "LedgerEntryType" ADD VALUE 'COUPON_CREDIT';
ALTER TYPE "LedgerEntryType" ADD VALUE 'COUPON_CREDIT_REVERSAL';
ALTER TABLE "VendorOrder" ADD COLUMN "platformDiscountCents" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "VendorOrder" ADD CONSTRAINT "VendorOrder_platform_discount" CHECK ("platformDiscountCents" BETWEEN 0 AND "discountCents");
