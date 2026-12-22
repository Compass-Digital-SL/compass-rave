import "server-only";
import type { CodCollector, LedgerEntryType } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { partTotalCents } from "@/lib/orders/rules";
import type { Period } from "./period";

/** Reconciliation and reports (T-37): read-only. COD orders only; sales count on the day they were delivered. */

const inPeriod = (p: Period) => ({ gte: p.from, lt: p.to });

export type ShopRow = {
  vendorId: string;
  shopName: string;
  orders: number;
  itemsCents: number;
  discountCents: number;
  deliveryCents: number;
  dueCents: number;
  /** Cash recorded, by who holds it. */
  shopCashCents: number;
  platformCashCents: number;
  uncollectedCents: number;
  refundsCents: number;
  commissionCents: number; // charged − given back, in the period
  couponCreditCents: number; // platform coupons paid back to the shop − taken back, in the period
  paidOutCents: number;
  paidInCents: number;
  balanceCents: number; // all time, now
};

const shopHeld = (c: CodCollector | null) => c !== "PLATFORM";

export async function shopReport(period: Period, vendorId?: string): Promise<ShopRow[]> {
  const scope = vendorId ? { vendorId } : {};
  const delivered = { ...scope, status: "DELIVERED" as const, deliveredAt: inPeriod(period), order: { paymentMethod: "COD" as const } };
  const sums = { subtotalCents: true, discountCents: true, shippingCents: true, codCollectedCents: true } as const;
  const [sales, refunds, ledger, balances] = await Promise.all([
    db.vendorOrder.groupBy({ by: ["vendorId", "codCollector"], where: delivered, _sum: sums, _count: { _all: true } }),
    db.returnRequest.findMany({
      where: { status: "REFUNDED", refundedAt: inPeriod(period), vendorOrder: scope },
      select: { approvedCents: true, vendorOrder: { select: { vendorId: true } } },
    }),
    db.vendorLedgerEntry.groupBy({ by: ["vendorId", "type"], where: { ...scope, createdAt: inPeriod(period) }, _sum: { amountCents: true } }),
    db.vendorLedgerEntry.groupBy({ by: ["vendorId"], where: scope, _sum: { amountCents: true } }),
  ]);
  const ids = [...new Set([...sales, ...ledger, ...balances].map((r) => r.vendorId).concat(refunds.map((r) => r.vendorOrder.vendorId)))];
  const vendors = await db.vendor.findMany({ where: { id: { in: ids } }, orderBy: { shopName: "asc" }, select: { id: true, shopName: true } });
  return vendors.map((v) => {
    const mine = sales.filter((s) => s.vendorId === v.id);
    const total = (key: keyof typeof sums) => mine.reduce((s, r) => s + (r._sum[key] ?? 0), 0);
    const cash = (platform: boolean) =>
      mine.filter((r) => shopHeld(r.codCollector) !== platform).reduce((s, r) => s + (r._sum.codCollectedCents ?? 0), 0);
    const posted = (type: LedgerEntryType) => ledger.find((l) => l.vendorId === v.id && l.type === type)?._sum.amountCents ?? 0;
    const due = total("subtotalCents") - total("discountCents") + total("shippingCents");
    return {
      vendorId: v.id,
      shopName: v.shopName,
      orders: mine.reduce((s, r) => s + r._count._all, 0),
      itemsCents: total("subtotalCents"),
      discountCents: total("discountCents"),
      deliveryCents: total("shippingCents"),
      dueCents: due,
      shopCashCents: cash(false),
      platformCashCents: cash(true),
      uncollectedCents: due - total("codCollectedCents"),
      refundsCents: refunds.filter((r) => r.vendorOrder.vendorId === v.id).reduce((s, r) => s + (r.approvedCents ?? 0), 0),
      commissionCents: -posted("COMMISSION") - posted("COMMISSION_REVERSAL"),
      couponCreditCents: posted("COUPON_CREDIT") + posted("COUPON_CREDIT_REVERSAL"),
      paidOutCents: -posted("PAYOUT"),
      paidInCents: posted("VENDOR_PAYMENT"),
      balanceCents: balances.find((b) => b.vendorId === v.id)?._sum.amountCents ?? 0,
    };
  });
}

const DAY = 24 * 60 * 60 * 1000;
export const STALE_SHIPMENT_DAYS = 14;
const LIST = 50;

const partSelect = {
  id: true,
  status: true,
  subtotalCents: true,
  shippingCents: true,
  discountCents: true,
  codCollector: true,
  codCollectedCents: true,
  codNote: true,
  shippedAt: true,
  deliveredAt: true,
  vendor: { select: { id: true, shopName: true } },
  order: { select: { orderNumber: true } },
} as const;

/** Things an admin has to chase or that don't add up. */
export async function reconciliation(now: Date) {
  const uncollectedWhere = {
    status: "DELIVERED" as const,
    codCollectedAt: null,
    // Orders marked paid before per-shop cash records existed are settled.
    order: { paymentMethod: "COD" as const, paymentStatus: "PENDING" as const },
  };
  const [uncollected, uncollectedCount, recorded, stale, cardRefunds, mismatches] = await Promise.all([
    db.vendorOrder.findMany({ where: uncollectedWhere, orderBy: { deliveredAt: "asc" }, take: LIST, select: partSelect }),
    db.vendorOrder.count({ where: uncollectedWhere }),
    db.$queryRaw<{ id: string }[]>`
      SELECT id FROM "VendorOrder"
      WHERE status = 'DELIVERED' AND "codCollectedCents" < "subtotalCents" + "shippingCents" - "discountCents"
      ORDER BY "deliveredAt" DESC LIMIT ${LIST}`,
    db.vendorOrder.findMany({
      where: { status: "SHIPPED", shippedAt: { lt: new Date(now.getTime() - STALE_SHIPMENT_DAYS * DAY) } },
      orderBy: { shippedAt: "asc" },
      take: LIST,
      select: partSelect,
    }),
    db.order.findMany({
      where: { paymentMethod: "PAYHERE", paymentStatus: "PAID", vendorOrders: { some: { status: "CANCELLED" } } },
      take: LIST,
      select: { id: true, orderNumber: true },
    }),
    ledgerMismatches(),
  ]);
  const short = await db.vendorOrder.findMany({ where: { id: { in: recorded.map((r) => r.id) } }, orderBy: { deliveredAt: "desc" }, select: partSelect });
  return { uncollected, uncollectedCount, short, stale, cardRefunds, mismatches };
}

export type Mismatch = { orderNumber: string; problem: string };

/** Recomputes from the orders what the ledger and order totals should say. Always empty unless something is broken. */
export async function ledgerMismatches(): Promise<Mismatch[]> {
  return db.$queryRaw<Mismatch[]>`
    WITH posted AS (
      SELECT "vendorOrderId" AS id,
        COALESCE(SUM("amountCents") FILTER (WHERE type = 'COMMISSION'), 0) AS commission,
        COALESCE(SUM("amountCents") FILTER (WHERE type = 'COD_RECEIVED'), 0) AS cash,
        COALESCE(SUM("amountCents") FILTER (WHERE type = 'PLATFORM_REFUND'), 0) AS refunds,
        COALESCE(SUM("amountCents") FILTER (WHERE type = 'COMMISSION_REVERSAL'), 0) AS reversals,
        COALESCE(SUM("amountCents") FILTER (WHERE type = 'COUPON_CREDIT'), 0) AS coupon,
        COALESCE(SUM("amountCents") FILTER (WHERE type = 'COUPON_CREDIT_REVERSAL'), 0) AS coupon_back
      FROM "VendorLedgerEntry" WHERE "vendorOrderId" IS NOT NULL GROUP BY 1
    ), refunded AS (
      SELECT "vendorOrderId" AS id, SUM("approvedCents") AS total,
        COALESCE(SUM("approvedCents") FILTER (WHERE "refundPayer" = 'PLATFORM'), 0) AS platform
      FROM "ReturnRequest" WHERE status = 'REFUNDED' GROUP BY 1
    ), parts AS (
      SELECT vo.*, o."orderNumber",
        COALESCE(p.commission, 0) AS p_commission, COALESCE(p.cash, 0) AS p_cash,
        COALESCE(p.refunds, 0) AS p_refunds, COALESCE(p.reversals, 0) AS p_reversals,
        COALESCE(p.coupon, 0) AS p_coupon, COALESCE(p.coupon_back, 0) AS p_coupon_back,
        COALESCE(r.total, 0) AS r_total, COALESCE(r.platform, 0) AS r_platform
      FROM "VendorOrder" vo JOIN "Order" o ON o.id = vo."orderId"
      LEFT JOIN posted p ON p.id = vo.id LEFT JOIN refunded r ON r.id = vo.id
      WHERE o."paymentMethod" = 'COD'
    )
    SELECT "orderNumber", 'Commission in the ledger differs from the order' AS problem FROM parts
      WHERE p_commission <> -(CASE WHEN status = 'DELIVERED' THEN COALESCE("commissionCents", 0) ELSE 0 END)
    UNION ALL SELECT "orderNumber", 'COD cash in the ledger differs from the cash record' FROM parts
      WHERE p_cash <> (CASE WHEN "codCollector" = 'PLATFORM' THEN COALESCE("codCollectedCents", 0) ELSE 0 END)
    UNION ALL SELECT "orderNumber", 'Platform refunds in the ledger differ from the refund records' FROM parts
      WHERE p_refunds <> -r_platform
    UNION ALL SELECT "orderNumber", 'More commission returned than charged' FROM parts WHERE p_reversals > -p_commission
    UNION ALL SELECT "orderNumber", 'Platform coupon money in the ledger differs from the order' FROM parts
      WHERE p_coupon <> (CASE WHEN status = 'DELIVERED' THEN "platformDiscountCents" ELSE 0 END)
    UNION ALL SELECT "orderNumber", 'More coupon money taken back than paid' FROM parts WHERE -p_coupon_back > p_coupon
    UNION ALL SELECT "orderNumber", 'Fully refunded, but commission or coupon money is left' FROM parts
      WHERE r_total > 0 AND r_total >= COALESCE("codCollectedCents", 0) AND (p_commission + p_reversals <> 0 OR p_coupon + p_coupon_back <> 0)
    UNION ALL SELECT "orderNumber", 'Refunds exceed the cash received' FROM parts WHERE r_total > COALESCE("codCollectedCents", 0)
    UNION ALL SELECT o."orderNumber", 'Order total differs from its shop parts' FROM "Order" o
      JOIN "VendorOrder" vo ON vo."orderId" = o.id GROUP BY o.id
      HAVING o."totalCents" <> SUM(vo."subtotalCents" + vo."shippingCents" - vo."discountCents")
    LIMIT 100`;
}

/** Rows of the order export: one per delivered COD shop part in the period. */
export async function orderExportRows(period: Period) {
  const rows = await db.vendorOrder.findMany({
    where: { status: "DELIVERED", deliveredAt: inPeriod(period), order: { paymentMethod: "COD" } },
    orderBy: { deliveredAt: "asc" },
    select: {
      ...partSelect,
      commissionBps: true,
      commissionCents: true,
      platformDiscountCents: true,
      codCollectedAt: true,
      codRecordedBy: true,
      returnRequests: { where: { status: "REFUNDED" }, select: { approvedCents: true } },
    },
  });
  return rows.map((r) => ({
    ...r,
    dueCents: partTotalCents(r),
    refundedCents: r.returnRequests.reduce((s, x) => s + (x.approvedCents ?? 0), 0),
  }));
}

export async function ledgerExportRows(period: Period) {
  return db.vendorLedgerEntry.findMany({
    where: { createdAt: inPeriod(period) },
    orderBy: { createdAt: "asc" },
    include: { vendor: { select: { shopName: true } }, vendorOrder: { select: { order: { select: { orderNumber: true } } } } },
  });
}
