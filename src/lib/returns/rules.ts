import type { RefundMethod, RefundPayer, ReturnReason, ReturnStatus, ReturnType } from "@/generated/prisma/enums";
import { splitFixed } from "@/lib/coupons/rules";

/** Return / refund rules (T-37). Money moves outside the site; these records say who paid what and when. */

export const REASON_LABEL: Record<ReturnReason, string> = {
  DAMAGED: "Arrived damaged or faulty",
  WRONG_ITEM: "Wrong item, size or colour sent",
  NOT_AS_DESCRIBED: "Not as described",
  MISSING_ITEM: "Item missing from the parcel",
  CHANGED_MIND: "Changed my mind",
  OTHER: "Something else",
};

export const RETURN_STATUS_LABEL: Record<ReturnStatus, string> = {
  REQUESTED: "Waiting for the shop",
  APPROVED: "Approved",
  RECEIVED: "Items received — refund due",
  REFUNDED: "Refunded",
  REJECTED: "Rejected",
  CANCELLED: "Withdrawn",
};

export const RETURN_STATUS_TONE: Record<ReturnStatus, string> = {
  REQUESTED: "text-neon-lime",
  APPROVED: "text-neon-cyan",
  RECEIVED: "text-neon-violet",
  REFUNDED: "text-primary",
  REJECTED: "text-destructive",
  CANCELLED: "text-muted-foreground",
};

export const PAYER_LABEL: Record<RefundPayer, string> = { VENDOR: "The shop", PLATFORM: "acyncravers.lk" };
export const METHOD_LABEL: Record<RefundMethod, string> = { CASH: "Cash", BANK_TRANSFER: "Bank transfer", OTHER: "Other" };

/** Requests that still claim their items and money. */
export const ACTIVE_RETURN_STATUSES = ["REQUESTED", "APPROVED", "RECEIVED", "REFUNDED"] as const satisfies ReturnStatus[];

export function isActiveReturn(status: ReturnStatus): boolean {
  return (ACTIVE_RETURN_STATUSES as readonly ReturnStatus[]).includes(status);
}

/** Missing items can't be sent back; everything else is a return. */
export function returnTypeFor(reason: ReturnReason): ReturnType {
  return reason === "MISSING_ITEM" ? "REFUND_ONLY" : "RETURN";
}

/** The shop pays the delivery fee back when the whole part is returned for a fault of its own. */
export function isShopFault(reason: ReturnReason): boolean {
  return reason === "DAMAGED" || reason === "WRONG_ITEM" || reason === "NOT_AS_DESCRIBED" || reason === "MISSING_ITEM";
}

const DAY = 24 * 60 * 60 * 1000;

export function returnDeadline(deliveredAt: Date, windowDays: number): Date {
  return new Date(deliveredAt.getTime() + windowDays * DAY);
}

export function canRequestReturn(
  part: { status: string; deliveredAt: Date | null; paymentMethod: string },
  windowDays: number,
  now: Date,
): boolean {
  return part.paymentMethod === "COD" && part.status === "DELIVERED" && part.deliveredAt !== null && now <= returnDeadline(part.deliveredAt, windowDays);
}

export type OrderedItem = { id: string; quantity: number; unitPriceCents: number };
export type ReturnedLine = { orderItemId: string; quantity: number };

/** Units of each order item already claimed by active requests. */
export function claimedUnits(requests: { status: ReturnStatus; items: ReturnedLine[] }[]): Map<string, number> {
  const claimed = new Map<string, number>();
  for (const r of requests) {
    if (!isActiveReturn(r.status)) continue;
    for (const i of r.items) claimed.set(i.orderItemId, (claimed.get(i.orderItemId) ?? 0) + i.quantity);
  }
  return claimed;
}

/**
 * What the customer paid for the returned units: price minus their share of the coupon. Computed as a running
 * total per item, so returning a line in several requests adds up to exactly what was paid for it.
 */
export function returnValueCents(items: OrderedItem[], discountCents: number, claimed: Map<string, number>, lines: ReturnedLine[]): number {
  const totals = items.map((i) => i.unitPriceCents * i.quantity);
  const shares = splitFixed(discountCents, totals);
  let value = 0;
  for (const line of lines) {
    const index = items.findIndex((i) => i.id === line.orderItemId);
    const item = items[index];
    const net = totals[index] - shares[index];
    const upTo = (units: number) => Math.floor((net * units) / item.quantity);
    const before = claimed.get(line.orderItemId) ?? 0;
    value += upTo(before + line.quantity) - upTo(before);
  }
  return value;
}

/** Null when every line fits what was ordered and not yet claimed. */
export function returnLinesError(items: OrderedItem[], claimed: Map<string, number>, lines: ReturnedLine[]): string | null {
  if (lines.length === 0) return "Choose at least one item.";
  if (new Set(lines.map((l) => l.orderItemId)).size !== lines.length) return "Each item can be listed once.";
  for (const line of lines) {
    const item = items.find((i) => i.id === line.orderItemId);
    if (!item) return "That item isn't part of this order.";
    if (line.quantity > item.quantity - (claimed.get(item.id) ?? 0)) return "You asked to return more than is left on this order.";
  }
  return null;
}

export type ReturnActor = "VENDOR" | "ADMIN";
export type ReturnStep = "APPROVE" | "REJECT" | "RECEIVE" | "REFUND";

/** Steps an actor can take. Admins can also overturn a rejection, or close an approval that went nowhere. */
export function returnSteps(request: { status: ReturnStatus; type: ReturnType }, actor: ReturnActor): ReturnStep[] {
  switch (request.status) {
    case "REQUESTED":
      return ["APPROVE", "REJECT"];
    case "APPROVED":
      return [request.type === "RETURN" ? "RECEIVE" : "REFUND", ...(actor === "ADMIN" ? (["REJECT"] as const) : [])];
    case "RECEIVED":
      return ["REFUND"];
    case "REJECTED":
      return actor === "ADMIN" ? ["APPROVE"] : [];
    default:
      return [];
  }
}

const NUMBER_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

export function formatReturnNumber(now: Date, randomBytes: Uint8Array): string {
  const date = now.toISOString().slice(2, 10).replaceAll("-", "");
  return `RET-${date}-${Array.from(randomBytes.slice(0, 6), (b) => NUMBER_ALPHABET[b % NUMBER_ALPHABET.length]).join("")}`;
}
