import "server-only";
import type { LedgerEntryType } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { partTotalCents } from "@/lib/orders/rules";
import { DEFAULT_SETTINGS, codPaymentStatus, platformHeldCents, refundEffects } from "./rules";

export type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

export async function getPlatformSettings(client: Pick<Tx, "platformSettings"> = db) {
  const row = await client.platformSettings.findUnique({
    where: { id: "platform" },
    select: { commissionBps: true, returnWindowDays: true },
  });
  return row ?? { ...DEFAULT_SETTINGS };
}

/**
 * Every change to an order's status, cash or refunds locks the Order row first, so they run one at a time
 * and derived values (payment status, refund totals) always see each other's results.
 */
export async function lockOrder(tx: Tx, orderId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
}

export async function lockVendor(tx: Tx, vendorId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "Vendor" WHERE id = ${vendorId} FOR UPDATE`;
}

export type LedgerPost = {
  vendorId: string;
  type: LedgerEntryType;
  amountCents: number;
  key: string;
  by: string;
  vendorOrderId?: string;
  returnRequestId?: string;
  reference?: string;
  note?: string;
};

/** Adds one ledger row in the caller's transaction (zero amounts are skipped; a repeated `key` fails). */
export async function postLedger(tx: Tx, { by, ...entry }: LedgerPost): Promise<void> {
  if (entry.amountCents === 0) return;
  await tx.vendorLedgerEntry.create({ data: { ...entry, createdByEmail: by } });
}

export async function vendorBalance(client: Pick<Tx, "vendorLedgerEntry">, vendorId: string): Promise<number> {
  const { _sum } = await client.vendorLedgerEntry.aggregate({ where: { vendorId }, _sum: { amountCents: true } });
  return _sum.amountCents ?? 0;
}

/** Recomputes a COD order's payment status from its parts (the Order row must be locked). */
export async function syncCodPaymentStatus(tx: Tx, orderId: string): Promise<void> {
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId },
    select: {
      paymentMethod: true,
      paymentStatus: true,
      vendorOrders: {
        select: {
          status: true,
          subtotalCents: true,
          shippingCents: true,
          discountCents: true,
          commissionBps: true,
          codCollectedCents: true,
          returnRequests: { where: { status: "REFUNDED" }, select: { approvedCents: true } },
        },
      },
    },
  });
  if (order.paymentMethod !== "COD") return;
  // Orders an admin marked paid before per-shop cash records existed keep that status.
  const legacyPaid = order.paymentStatus === "PAID" && order.vendorOrders.some((p) => p.commissionBps === null && p.codCollectedCents === null);
  if (legacyPaid) return;
  const status = codPaymentStatus(
    order.vendorOrders.map((p) => ({
      status: p.status,
      expectedCents: partTotalCents(p),
      codCollectedCents: p.codCollectedCents,
      refundedCents: p.returnRequests.reduce((s, r) => s + (r.approvedCents ?? 0), 0),
    })),
  );
  if (status !== order.paymentStatus) await tx.order.update({ where: { id: orderId }, data: { paymentStatus: status } });
}

/** Money effects of delivering a COD part: commission becomes due, a platform coupon is paid back to the shop; a part with nothing to pay needs no cash record. */
export async function onPartDelivered(tx: Tx, vendorOrderId: string, by: string, now: Date): Promise<void> {
  const part = await tx.vendorOrder.findUniqueOrThrow({
    where: { id: vendorOrderId },
    select: {
      id: true,
      orderId: true,
      vendorId: true,
      commissionCents: true,
      platformDiscountCents: true,
      subtotalCents: true,
      shippingCents: true,
      discountCents: true,
      order: { select: { paymentMethod: true } },
    },
  });
  // Card orders are outside this ledger until the PayHere settlement model is confirmed (Phase 2).
  if (part.order.paymentMethod !== "COD") return;
  await postLedger(tx, {
    vendorId: part.vendorId,
    vendorOrderId: part.id,
    type: "COMMISSION",
    amountCents: -(part.commissionCents ?? 0),
    key: `commission:${part.id}`,
    by,
  });
  await postLedger(tx, {
    vendorId: part.vendorId,
    vendorOrderId: part.id,
    type: "COUPON_CREDIT",
    amountCents: part.platformDiscountCents,
    key: `coupon:${part.id}`,
    by,
  });
  if (partTotalCents(part) === 0) {
    await tx.vendorOrder.update({
      where: { id: part.id },
      data: { codCollectedCents: 0, codCollectedAt: now, codRecordedBy: by, codNote: "Nothing to collect" },
    });
  }
  await syncCodPaymentStatus(tx, part.orderId);
}

/**
 * Posts whatever is still missing so the ledger matches the part's refunds: commission given back and platform
 * coupon money taken back. Only ever adds entries; run after a refund or a cash correction (Order row locked).
 */
export async function postRefundEffects(tx: Tx, vendorOrderId: string, by: string, returnRequestId?: string): Promise<void> {
  const part = await tx.vendorOrder.findUniqueOrThrow({
    where: { id: vendorOrderId },
    select: {
      vendorId: true,
      subtotalCents: true,
      discountCents: true,
      platformDiscountCents: true,
      commissionBps: true,
      codCollectedCents: true,
      returnRequests: {
        where: { status: "REFUNDED" },
        select: { itemsCents: true, approvedCents: true, items: { select: { quantity: true, orderItem: { select: { unitPriceCents: true } } } } },
      },
    },
  });
  if (part.returnRequests.length === 0) return;
  const due = refundEffects(
    part,
    part.returnRequests.map((r) => ({
      itemsCents: r.itemsCents,
      approvedCents: r.approvedCents ?? 0,
      grossCents: r.items.reduce((s, i) => s + i.quantity * i.orderItem.unitPriceCents, 0),
    })),
  );
  for (const [type, totalCents] of [
    ["COMMISSION_REVERSAL", due.commissionCents],
    ["COUPON_CREDIT_REVERSAL", -due.couponCents],
  ] as const) {
    const posted = await tx.vendorLedgerEntry.aggregate({ where: { vendorOrderId, type }, _sum: { amountCents: true }, _count: true });
    await postLedger(tx, {
      vendorId: part.vendorId,
      vendorOrderId,
      returnRequestId,
      type,
      amountCents: totalCents - (posted._sum.amountCents ?? 0),
      key: `${type.toLowerCase()}:${vendorOrderId}:${posted._count + 1}`,
      note: returnRequestId ? undefined : "Cash correction",
      by,
    });
  }
}

/** Writes a cash record and keeps the ledger equal to the COD cash the platform holds for the shop. */
export async function writeCashRecord(
  tx: Tx,
  part: { id: string; orderId: string; vendorId: string; codCollector: "VENDOR" | "VENDOR_COURIER" | "PLATFORM" | null; codCollectedCents: number | null },
  next: { codCollector: "VENDOR" | "VENDOR_COURIER" | "PLATFORM"; codCollectedCents: number | null; note?: string },
  by: string,
  now: Date,
): Promise<void> {
  await tx.vendorOrder.update({
    where: { id: part.id },
    data: {
      codCollector: next.codCollector,
      ...(next.codCollectedCents !== null && {
        codCollectedCents: next.codCollectedCents,
        codCollectedAt: now,
        codRecordedBy: by,
        codNote: next.note ?? null,
      }),
    },
  });
  const posted = await tx.vendorLedgerEntry.count({ where: { vendorOrderId: part.id, type: "COD_RECEIVED" } });
  await postLedger(tx, {
    vendorId: part.vendorId,
    vendorOrderId: part.id,
    type: "COD_RECEIVED",
    amountCents: platformHeldCents(next) - platformHeldCents(part),
    key: `cod:${part.id}:${posted + 1}`,
    note: posted > 0 ? "Correction" : undefined,
    by,
  });
  await postRefundEffects(tx, part.id, by);
  await syncCodPaymentStatus(tx, part.orderId);
}
