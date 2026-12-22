"use server";

import { refresh } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { recordAudit } from "@/lib/admin/audit";
import { getCurrentUser, requireRole } from "@/lib/auth/guards";
import { RECENT_ORDERS_COOKIE, RECENT_ORDERS_COOKIE_OPTIONS, canViewOrder, parseRecentOrders, rememberOrder } from "@/lib/checkout/recent-orders";
import { db } from "@/lib/db";
import { lockOrder, onPartDelivered } from "@/lib/finance/server";
import { notifyOrderCancelled, notifyOrderShipped } from "@/lib/notifications/notify";
import { STATUS_LABEL, canTransition, customerCanCancel, phoneMatchesOrder, transitionData, vendorVisibleOrderWhere } from "./rules";
import { cancelPart } from "./server";
import { TOO_MANY, clientIp } from "@/lib/rate-limit/rules";
import { takeAttempt } from "@/lib/rate-limit/server";
import { cancelPartSchema, trackOrderSchema, vendorOrderUpdateSchema } from "./schemas";

export type OrderActionState = { error?: string; ok?: boolean } | undefined;

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.slice(0, 300) : undefined);

const VERB = { CONFIRMED: "confirmed", SHIPPED: "shipped", DELIVERED: "marked delivered", CANCELLED: "cancelled" } as const;

/**
 * Moves one of the signed-in vendor's own VendorOrders to its next status. The update is
 * conditional on the status read first, so two clicks (or tabs) can't both apply. Cancelling puts the
 * ordered quantities back into stock and delivering makes the commission due, in the same transaction.
 */
export async function updateVendorOrder(_prev: OrderActionState, formData: FormData): Promise<OrderActionState> {
  const user = await requireRole(["VENDOR"], "/vendor/orders");
  const parsed = vendorOrderUpdateSchema.safeParse({
    id: text(formData.get("id")),
    to: text(formData.get("to")),
    courier: text(formData.get("courier")),
    trackingNumber: text(formData.get("trackingNumber")),
    collector: text(formData.get("collector")),
    reason: text(formData.get("reason")),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the details." };
  const { id, to, courier, trackingNumber, collector, reason } = parsed.data;

  const vendorOrder = await db.vendorOrder.findFirst({
    where: { id, vendor: { userId: user.id }, ...vendorVisibleOrderWhere() },
    select: { id: true, status: true, orderId: true, codCollector: true, order: { select: { paymentMethod: true } } },
  });
  if (!vendorOrder) return { error: "Unknown order." };
  if (!canTransition(vendorOrder.status, to)) {
    return { error: `An order that is "${STATUS_LABEL[vendorOrder.status]}" can't be ${VERB[to]}.` };
  }

  const cod = vendorOrder.order.paymentMethod === "COD";
  if (to === "SHIPPED" && cod && vendorOrder.codCollector !== "PLATFORM" && !collector) {
    return { error: "Choose who collects the cash." };
  }

  const now = new Date();
  const applied = await db.$transaction(async (tx) => {
    await lockOrder(tx, vendorOrder.orderId);
    if (to === "CANCELLED") {
      return cancelPart(tx, { vendorOrderId: vendorOrder.id, orderId: vendorOrder.orderId, from: vendorOrder.status, by: "VENDOR", reason, now });
    }
    const { count } = await tx.vendorOrder.updateMany({
      where: { id: vendorOrder.id, status: vendorOrder.status },
      data: transitionData(to, now, courier ? { courier, trackingNumber } : undefined),
    });
    if (count !== 1) return false;
    // Never overrides PLATFORM, which only an admin sets.
    if (to === "SHIPPED" && cod && collector) {
      await tx.vendorOrder.updateMany({
        where: { id: vendorOrder.id, OR: [{ codCollector: null }, { codCollector: { not: "PLATFORM" } }] },
        data: { codCollector: collector },
      });
    }
    if (to === "DELIVERED") await onPartDelivered(tx, vendorOrder.id, user.email ?? user.id, now);
    return true;
  });
  if (!applied) return { error: "This order was just updated elsewhere. Reload to see its current status." };
  if (to === "CANCELLED") after(() => notifyOrderCancelled(vendorOrder.id));
  if (to === "SHIPPED") after(() => notifyOrderShipped(vendorOrder.id));

  refresh();
  return { ok: true };
}

/** A customer (signed in, or the browser that placed / looked up the order) cancels one shop's part before it ships. */
export async function cancelMyOrderPart(_prev: OrderActionState, formData: FormData): Promise<OrderActionState> {
  const parsed = cancelPartSchema.safeParse({ id: text(formData.get("id")), reason: text(formData.get("reason")) });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Unknown order." };
  const part = await db.vendorOrder.findUnique({
    where: { id: parsed.data.id },
    select: { id: true, status: true, orderId: true, order: { select: { id: true, customerId: true, paymentMethod: true } } },
  });
  const [user, jar] = await Promise.all([getCurrentUser(), cookies()]);
  const viewer = { userId: user?.id ?? null, recentOrderIds: parseRecentOrders(jar.get(RECENT_ORDERS_COOKIE)?.value) };
  // Card orders need a refund, which waits for the PayHere model (Phase 2); unpaid ones use cancelUnpaidOrder.
  if (!part || !canViewOrder(part.order, viewer) || part.order.paymentMethod !== "COD") return { error: "Unknown order." };
  if (!customerCanCancel(part.status)) return { error: "This part has already shipped or closed, so it can't be cancelled here." };

  const applied = await db.$transaction(async (tx) => {
    await lockOrder(tx, part.orderId);
    return cancelPart(tx, { vendorOrderId: part.id, orderId: part.orderId, from: part.status, by: "CUSTOMER", reason: parsed.data.reason, now: new Date() });
  });
  if (!applied) return { error: "This order was just updated. Reload to see its current status." };
  after(() => notifyOrderCancelled(part.id));
  refresh();
  return { ok: true };
}

/** An admin cancels a shop part that hasn't been delivered (shipped ones: only when the parcel is back). */
export async function adminCancelOrderPart(_prev: OrderActionState, formData: FormData): Promise<OrderActionState> {
  const admin = await requireRole(["ADMIN"]);
  const parsed = cancelPartSchema.safeParse({ id: text(formData.get("id")), reason: text(formData.get("reason")) });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Unknown order." };
  const { id, reason } = parsed.data;
  if (!reason || reason.length < 3) return { error: "Give a reason for cancelling." };
  const part = await db.vendorOrder.findUnique({
    where: { id, ...vendorVisibleOrderWhere() },
    select: { id: true, status: true, orderId: true },
  });
  if (!part) return { error: "Unknown order." };
  if (!canTransition(part.status, "CANCELLED")) return { error: "A delivered or cancelled part can't be cancelled." };
  const applied = await db.$transaction(async (tx) => {
    await lockOrder(tx, part.orderId);
    const done = await cancelPart(tx, { vendorOrderId: part.id, orderId: part.orderId, from: part.status, by: "ADMIN", reason, now: new Date() });
    if (done) await recordAudit(tx, admin, "order.cancelPart", { type: "Order", id: part.orderId }, reason);
    return done;
  });
  if (!applied) return { error: "This order was just updated. Reload to see its current status." };
  after(() => notifyOrderCancelled(part.id));
  refresh();
  return { ok: true };
}

export type TrackOrderState = { error?: string; values?: { orderNumber?: string; phone?: string } } | undefined;

/**
 * Guest order lookup by order number + the phone used at checkout. On a match this browser is
 * remembered for the order (same cookie as checkout) and sent to the order page.
 */
export async function trackOrder(_prev: TrackOrderState, formData: FormData): Promise<TrackOrderState> {
  const values = { orderNumber: text(formData.get("orderNumber")), phone: text(formData.get("phone")) };
  const parsed = trackOrderSchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the details.", values };

  const attempt = await takeAttempt([
    ["trackIp", clientIp(await headers())],
    ["trackOrder", parsed.data.orderNumber],
  ]);
  if (!attempt.allowed) return { error: TOO_MANY, values };

  const order = await db.order.findUnique({
    where: { orderNumber: parsed.data.orderNumber },
    select: { id: true, orderNumber: true, shippingPhone: true, guestPhone: true },
  });
  // Same message either way, so the form can't be used to discover which order numbers exist.
  if (!order || !phoneMatchesOrder(order, parsed.data.phone)) {
    return { error: "No order matches that order number and phone number.", values };
  }

  await attempt.giveBack(); // only failed lookups count
  const jar = await cookies();
  jar.set(RECENT_ORDERS_COOKIE, rememberOrder(jar.get(RECENT_ORDERS_COOKIE)?.value, order.id), RECENT_ORDERS_COOKIE_OPTIONS);
  redirect(`/orders/${order.orderNumber}`);
}
