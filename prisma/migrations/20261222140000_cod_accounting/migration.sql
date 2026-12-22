-- CreateEnum
CREATE TYPE "CancelledBy" AS ENUM ('CUSTOMER', 'VENDOR', 'ADMIN');

-- CreateEnum
CREATE TYPE "CodCollector" AS ENUM ('VENDOR', 'VENDOR_COURIER', 'PLATFORM');

-- CreateEnum
CREATE TYPE "LedgerEntryType" AS ENUM ('COMMISSION', 'COMMISSION_REVERSAL', 'COD_RECEIVED', 'PLATFORM_REFUND', 'PAYOUT', 'VENDOR_PAYMENT', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "ReturnType" AS ENUM ('RETURN', 'REFUND_ONLY');

-- CreateEnum
CREATE TYPE "ReturnReason" AS ENUM ('DAMAGED', 'WRONG_ITEM', 'NOT_AS_DESCRIBED', 'MISSING_ITEM', 'CHANGED_MIND', 'OTHER');

-- CreateEnum
CREATE TYPE "ReturnStatus" AS ENUM ('REQUESTED', 'APPROVED', 'RECEIVED', 'REFUNDED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RefundPayer" AS ENUM ('VENDOR', 'PLATFORM');

-- CreateEnum
CREATE TYPE "RefundMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'OTHER');

-- AlterTable
ALTER TABLE "Vendor" ADD COLUMN     "commissionBps" INTEGER,
ADD COLUMN     "deliveryFeeCents" INTEGER,
ADD COLUMN     "freeDeliveryOverCents" INTEGER;

-- AlterTable
ALTER TABLE "VendorOrder" ADD COLUMN     "cancelReason" TEXT,
ADD COLUMN     "cancelledBy" "CancelledBy",
ADD COLUMN     "codCollectedAt" TIMESTAMP(3),
ADD COLUMN     "codCollectedCents" INTEGER,
ADD COLUMN     "codCollector" "CodCollector",
ADD COLUMN     "codNote" TEXT,
ADD COLUMN     "codRecordedBy" TEXT,
ADD COLUMN     "commissionBps" INTEGER,
ADD COLUMN     "commissionCents" INTEGER;

-- CreateTable
CREATE TABLE "VendorDeliveryRate" (
    "id" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "feeCents" INTEGER NOT NULL,

    CONSTRAINT "VendorDeliveryRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformSettings" (
    "id" TEXT NOT NULL DEFAULT 'platform',
    "commissionBps" INTEGER NOT NULL DEFAULT 0,
    "returnWindowDays" INTEGER NOT NULL DEFAULT 7,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VendorLedgerEntry" (
    "id" TEXT NOT NULL,
    "vendorId" TEXT NOT NULL,
    "vendorOrderId" TEXT,
    "returnRequestId" TEXT,
    "type" "LedgerEntryType" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "reference" TEXT,
    "note" TEXT,
    "createdByEmail" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VendorLedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReturnRequest" (
    "id" TEXT NOT NULL,
    "requestNumber" TEXT NOT NULL,
    "vendorOrderId" TEXT NOT NULL,
    "type" "ReturnType" NOT NULL,
    "reason" "ReturnReason" NOT NULL,
    "details" TEXT,
    "status" "ReturnStatus" NOT NULL DEFAULT 'REQUESTED',
    "itemsCents" INTEGER NOT NULL,
    "requestedCents" INTEGER NOT NULL,
    "approvedCents" INTEGER,
    "decisionNote" TEXT,
    "decidedBy" TEXT,
    "decidedAt" TIMESTAMP(3),
    "escalatedAt" TIMESTAMP(3),
    "escalationNote" TEXT,
    "receivedAt" TIMESTAMP(3),
    "restocked" BOOLEAN NOT NULL DEFAULT false,
    "refundPayer" "RefundPayer",
    "refundMethod" "RefundMethod",
    "refundReference" TEXT,
    "refundedBy" TEXT,
    "refundedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReturnRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReturnItem" (
    "id" TEXT NOT NULL,
    "returnRequestId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "ReturnItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "VendorDeliveryRate_vendorId_district_key" ON "VendorDeliveryRate"("vendorId", "district");

-- CreateIndex
CREATE UNIQUE INDEX "VendorLedgerEntry_key_key" ON "VendorLedgerEntry"("key");

-- CreateIndex
CREATE INDEX "VendorLedgerEntry_vendorId_createdAt_idx" ON "VendorLedgerEntry"("vendorId", "createdAt");

-- CreateIndex
CREATE INDEX "VendorLedgerEntry_vendorOrderId_idx" ON "VendorLedgerEntry"("vendorOrderId");

-- CreateIndex
CREATE INDEX "VendorLedgerEntry_createdAt_idx" ON "VendorLedgerEntry"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ReturnRequest_requestNumber_key" ON "ReturnRequest"("requestNumber");

-- CreateIndex
CREATE INDEX "ReturnRequest_vendorOrderId_idx" ON "ReturnRequest"("vendorOrderId");

-- CreateIndex
CREATE INDEX "ReturnRequest_status_createdAt_idx" ON "ReturnRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ReturnItem_orderItemId_idx" ON "ReturnItem"("orderItemId");

-- CreateIndex
CREATE UNIQUE INDEX "ReturnItem_returnRequestId_orderItemId_key" ON "ReturnItem"("returnRequestId", "orderItemId");

-- CreateIndex
CREATE INDEX "VendorOrder_deliveredAt_idx" ON "VendorOrder"("deliveredAt");

-- AddForeignKey
ALTER TABLE "VendorDeliveryRate" ADD CONSTRAINT "VendorDeliveryRate_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VendorLedgerEntry" ADD CONSTRAINT "VendorLedgerEntry_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "Vendor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VendorLedgerEntry" ADD CONSTRAINT "VendorLedgerEntry_vendorOrderId_fkey" FOREIGN KEY ("vendorOrderId") REFERENCES "VendorOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VendorLedgerEntry" ADD CONSTRAINT "VendorLedgerEntry_returnRequestId_fkey" FOREIGN KEY ("returnRequestId") REFERENCES "ReturnRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReturnRequest" ADD CONSTRAINT "ReturnRequest_vendorOrderId_fkey" FOREIGN KEY ("vendorOrderId") REFERENCES "VendorOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReturnItem" ADD CONSTRAINT "ReturnItem_returnRequestId_fkey" FOREIGN KEY ("returnRequestId") REFERENCES "ReturnRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReturnItem" ADD CONSTRAINT "ReturnItem_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- The vendor ledger is append-only: corrections are new ADJUSTMENT rows, never edits.
CREATE FUNCTION "vendor_ledger_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'VendorLedgerEntry is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "VendorLedgerEntry_append_only"
BEFORE UPDATE OR DELETE ON "VendorLedgerEntry"
FOR EACH ROW EXECUTE FUNCTION "vendor_ledger_append_only"();

-- Money and rates can't go out of range whatever the app does.
ALTER TABLE "PlatformSettings" ADD CONSTRAINT "PlatformSettings_ranges" CHECK ("commissionBps" BETWEEN 0 AND 5000 AND "returnWindowDays" BETWEEN 0 AND 60);
ALTER TABLE "Vendor" ADD CONSTRAINT "Vendor_commission_delivery_ranges" CHECK (("commissionBps" IS NULL OR "commissionBps" BETWEEN 0 AND 5000) AND ("deliveryFeeCents" IS NULL OR "deliveryFeeCents" >= 0) AND ("freeDeliveryOverCents" IS NULL OR "freeDeliveryOverCents" > 0));
ALTER TABLE "VendorDeliveryRate" ADD CONSTRAINT "VendorDeliveryRate_fee" CHECK ("feeCents" >= 0);
ALTER TABLE "VendorOrder" ADD CONSTRAINT "VendorOrder_cod_collected" CHECK ("codCollectedCents" IS NULL OR "codCollectedCents" >= 0);
ALTER TABLE "ReturnItem" ADD CONSTRAINT "ReturnItem_quantity" CHECK ("quantity" > 0);
