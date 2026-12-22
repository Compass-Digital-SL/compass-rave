import type { CodCollector, LedgerEntryType, PaymentStatus, VendorOrderStatus } from "@/generated/prisma/enums";

/** Marketplace accounting rules (T-37). All money is integer LKR cents. See docs/COD_LAUNCH_PLAN.md. */

export const MAX_COMMISSION_BPS = 5000;
export const DEFAULT_SETTINGS = { commissionBps: 500, returnWindowDays: 7 } as const;

/** Commission on an amount: basis points, rounded to the nearest cent. */
export function commissionOn(baseCents: number, bps: number): number {
  return Math.round((Math.max(0, baseCents) * bps) / 10_000);
}

/** Commission is charged on items after the coupon, never on the delivery fee. */
export function commissionBase(part: { subtotalCents: number; discountCents: number }): number {
  return part.subtotalCents - part.discountCents;
}

type RefundedPart = {
  subtotalCents: number;
  discountCents: number;
  platformDiscountCents: number;
  commissionBps: number | null;
  codCollectedCents: number | null;
};
/** One paid refund: what the items were worth, what was refunded, and the items' price before the coupon. */
type PaidRefund = { itemsCents: number; approvedCents: number; grossCents: number };

/**
 * What all refunds of a part so far undo, in total: commission given back to the shop, and platform coupon
 * money taken back from it, both in proportion to the item value refunded. Refunding everything the customer
 * paid undoes both completely, even when they had paid short.
 */
export function refundEffects(part: RefundedPart, refunds: PaidRefund[]): { commissionCents: number; couponCents: number } {
  const base = commissionBase(part);
  const bps = part.commissionBps ?? 0;
  const refunded = refunds.reduce((s, r) => s + r.approvedCents, 0);
  const everything = refunded > 0 && refunded >= (part.codCollectedCents ?? 0);
  // The items come first in a partial refund; anything above their value is delivery, which had no commission.
  const items = everything ? base : Math.min(base, refunds.reduce((s, r) => s + Math.min(r.itemsCents, r.approvedCents), 0));
  // When a coupon made the items free there is no money to compare, so the returned items' own price counts.
  const [whole, back] = base > 0 ? [base, items] : [part.subtotalCents, refunds.reduce((s, r) => s + r.grossCents, 0)];
  return {
    commissionCents: commissionOn(base, bps) - commissionOn(base - items, bps),
    couponCents: whole > 0 ? part.platformDiscountCents - Math.round((part.platformDiscountCents * (whole - back)) / whole) : 0,
  };
}

export const COLLECTOR_LABEL: Record<CodCollector, string> = {
  VENDOR: "Shop (own rider or hand delivery)",
  VENDOR_COURIER: "Shop's courier, which pays the shop",
  PLATFORM: "acyncravers.lk",
};

/** COD cash the platform is holding for a shop: only what it actually recorded receiving. */
export function platformHeldCents(part: { codCollector: CodCollector | null; codCollectedCents: number | null }): number {
  return part.codCollector === "PLATFORM" ? (part.codCollectedCents ?? 0) : 0;
}

type CashPart = {
  status: VendorOrderStatus;
  codCollector: CodCollector | null;
  codCollectedCents: number | null;
  expectedCents: number;
};

export type CashState = { label: string; tone: "muted" | "ok" | "warn" };

/** Where the cash of one COD part is, in words. */
export function codCashState(part: CashPart): CashState {
  if (part.status === "CANCELLED") return { label: "Cancelled — nothing to collect", tone: "muted" };
  if (part.status !== "DELIVERED") return { label: "Not due yet — paid on delivery", tone: "muted" };
  if (part.codCollectedCents === null) {
    const holder =
      part.codCollector === "VENDOR_COURIER"
        ? "with the shop's courier, not yet received by the shop"
        : part.codCollector === "PLATFORM"
          ? "not yet received by acyncravers.lk"
          : "not yet recorded by the shop";
    return { label: `Delivered — cash ${holder}`, tone: "warn" };
  }
  const by = part.codCollector === "PLATFORM" ? "acyncravers.lk" : "the shop";
  if (part.codCollectedCents < part.expectedCents) return { label: `Received short by ${by}`, tone: "warn" };
  return { label: `Received by ${by}`, tone: "ok" };
}

/**
 * Payment status of a whole COD order, from its shop parts. PAID once nothing is still on its way and every
 * delivered part's cash is recorded in full; REFUNDED once everything collected was given back.
 */
export function codPaymentStatus(
  parts: { status: VendorOrderStatus; expectedCents: number; codCollectedCents: number | null; refundedCents: number }[],
): Extract<PaymentStatus, "PENDING" | "PAID" | "REFUNDED"> {
  if (parts.some((p) => p.status !== "DELIVERED" && p.status !== "CANCELLED")) return "PENDING";
  const delivered = parts.filter((p) => p.status === "DELIVERED");
  if (delivered.length === 0 || delivered.some((p) => p.codCollectedCents === null)) return "PENDING";
  const collected = delivered.reduce((s, p) => s + (p.codCollectedCents ?? 0), 0);
  const refunded = delivered.reduce((s, p) => s + p.refundedCents, 0);
  if (collected > 0 && refunded >= collected) return "REFUNDED";
  return delivered.every((p) => (p.codCollectedCents ?? 0) >= p.expectedCents) ? "PAID" : "PENDING";
}

export const LEDGER_LABEL: Record<LedgerEntryType, string> = {
  COMMISSION: "Commission",
  COMMISSION_REVERSAL: "Commission returned (refund)",
  COUPON_CREDIT: "acyncravers.lk coupon paid back to the shop",
  COUPON_CREDIT_REVERSAL: "Coupon money taken back (refund)",
  COD_RECEIVED: "COD cash received by acyncravers.lk",
  PLATFORM_REFUND: "Refund paid by acyncravers.lk",
  PAYOUT: "Payout to shop",
  VENDOR_PAYMENT: "Payment from shop",
  ADJUSTMENT: "Adjustment",
};

/** Balance in words. Positive = the platform owes the shop. */
export function balanceText(cents: number, format: (cents: number) => string): string {
  if (cents === 0) return "Settled — nothing owed either way";
  return cents > 0 ? `acyncravers.lk owes the shop ${format(cents)}` : `The shop owes acyncravers.lk ${format(-cents)}`;
}

/** Whether a payout / shop payment fits the balance (never pay out more than is owed, or take more than is due). */
export function settlementError(kind: "PAYOUT" | "VENDOR_PAYMENT", amountCents: number, balanceCents: number): string | null {
  if (kind === "PAYOUT" && amountCents > balanceCents) {
    return balanceCents > 0 ? "That is more than the shop is owed." : "Nothing is owed to this shop.";
  }
  if (kind === "VENDOR_PAYMENT" && amountCents > -balanceCents) {
    return balanceCents < 0 ? "That is more than the shop owes." : "This shop owes nothing.";
  }
  return null;
}

/** "7.5" for 750 basis points. */
export function bpsToPercent(bps: number): string {
  return String(bps / 100);
}
