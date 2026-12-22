"use server";

import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { after } from "next/server";
import type { AuditAction } from "@/lib/admin/rules";
import { recordAudit } from "@/lib/admin/audit";
import { getCurrentUser, requireRole } from "@/lib/auth/guards";
import { RECENT_ORDERS_COOKIE, canViewOrder, parseRecentOrders } from "@/lib/checkout/recent-orders";
import { db } from "@/lib/db";
import { commissionBase, commissionReversal } from "@/lib/finance/rules";
import { getPlatformSettings, lockOrder, postLedger, syncCodPaymentStatus, type Tx } from "@/lib/finance/server";
import { notifyReturn } from "@/lib/notifications/notify";
import { partTotalCents, stockToRestore } from "@/lib/orders/rules";
import { formatLkr } from "@/lib/subscriptions/rules";
import {
  canRequestReturn,
  claimedUnits,
  formatReturnNumber,
  isShopFault,
  returnLinesError,
  returnSteps,
  returnTypeFor,
  returnValueCents,
  type ReturnActor,
} from "./rules";
import { escalateSchema, returnIdSchema, returnRequestSchema, returnStepSchema } from "./schemas";

export type ReturnState = { error?: string; ok?: boolean } | undefined;

class Refused extends Error {}

const field = (formData: FormData, key: string) => {
  const v = formData.get(key);
  return typeof v === "string" ? v.slice(0, 2000) : undefined;
};

async function run(work: (tx: Tx) => Promise<void>): Promise<ReturnState> {
  try {
    await db.$transaction(work);
  } catch (error) {
    if (error instanceof Refused) return { error: error.message };
    throw error;
  }
  refresh();
  return { ok: true };
}

const partSelect = {
  id: true,
  orderId: true,
  vendorId: true,
  status: true,
  deliveredAt: true,
  subtotalCents: true,
  shippingCents: true,
  discountCents: true,
  commissionBps: true,
  codCollectedCents: true,
  order: { select: { id: true, customerId: true, paymentMethod: true } },
  items: { orderBy: { id: "asc" as const }, select: { id: true, quantity: true, unitPriceCents: true, variantId: true } },
  returnRequests: { select: { id: true, status: true, itemsCents: true, approvedCents: true, items: { select: { orderItemId: true, quantity: true } } } },
};

async function currentViewer() {
  const [user, jar] = await Promise.all([getCurrentUser(), cookies()]);
  return { userId: user?.id ?? null, recentOrderIds: parseRecentOrders(jar.get(RECENT_ORDERS_COOKIE)?.value) };
}

// ---------- Customer ----------

export async function requestReturn(_prev: ReturnState, formData: FormData): Promise<ReturnState> {
  const lines = [...formData]
    .filter(([k, v]) => k.startsWith("qty:") && typeof v === "string" && Number(v) > 0)
    .map(([k, v]) => ({ orderItemId: k.slice(4), quantity: Number(v) }));
  const parsed = returnRequestSchema.safeParse({
    vendorOrderId: field(formData, "vendorOrderId"),
    reason: field(formData, "reason"),
    details: field(formData, "details"),
    lines,
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const input = parsed.data;
  const viewer = await currentViewer();
  const now = new Date();
  let created = "";
  const state = await run(async (tx) => {
    const found = await tx.vendorOrder.findUnique({ where: { id: input.vendorOrderId }, select: { order: { select: { id: true, customerId: true } } } });
    if (!found || !canViewOrder(found.order, viewer)) throw new Refused("Unknown order.");
    await lockOrder(tx, found.order.id);
    const part = await tx.vendorOrder.findUniqueOrThrow({ where: { id: input.vendorOrderId }, select: partSelect });
    const { returnWindowDays } = await getPlatformSettings(tx);
    if (!canRequestReturn({ ...part, paymentMethod: part.order.paymentMethod }, returnWindowDays, now)) {
      throw new Refused("Returns are closed for this part of your order.");
    }
    const claimed = claimedUnits(part.returnRequests);
    const problem = returnLinesError(part.items, claimed, input.lines);
    if (problem) throw new Refused(problem);

    const itemsCents = returnValueCents(part.items, part.discountCents, claimed, input.lines);
    const wholePart = claimed.size === 0 && part.items.every((i) => input.lines.find((l) => l.orderItemId === i.id)?.quantity === i.quantity);
    const request = await tx.returnRequest.create({
      data: {
        requestNumber: formatReturnNumber(now, randomBytes(6)),
        vendorOrderId: part.id,
        type: returnTypeFor(input.reason),
        reason: input.reason,
        details: input.details ?? null,
        itemsCents,
        requestedCents: itemsCents + (wholePart && isShopFault(input.reason) ? part.shippingCents : 0),
        items: { create: input.lines },
      },
      select: { id: true },
    });
    created = request.id;
  });
  if (created && state?.ok) after(() => notifyReturn(created, "requested"));
  return state;
}

/** Shared by the customer's own follow-ups: withdraw a request, or ask the platform to review a rejection. */
async function customerUpdate(id: string, apply: (tx: Tx) => Promise<number>, refused: string): Promise<ReturnState> {
  const viewer = await currentViewer();
  return run(async (tx) => {
    const request = await tx.returnRequest.findUnique({
      where: { id },
      select: { vendorOrder: { select: { order: { select: { id: true, customerId: true } } } } },
    });
    if (!request || !canViewOrder(request.vendorOrder.order, viewer)) throw new Refused("Unknown request.");
    await lockOrder(tx, request.vendorOrder.order.id);
    if ((await apply(tx)) !== 1) throw new Refused(refused);
  });
}

export async function withdrawReturn(_prev: ReturnState, formData: FormData): Promise<ReturnState> {
  const parsed = returnIdSchema.safeParse({ id: field(formData, "id") });
  if (!parsed.success) return { error: "Unknown request." };
  const { id } = parsed.data;
  return customerUpdate(
    id,
    async (tx) => (await tx.returnRequest.updateMany({ where: { id, status: "REQUESTED" }, data: { status: "CANCELLED" } })).count,
    "The shop already answered this request.",
  );
}

export async function escalateReturn(_prev: ReturnState, formData: FormData): Promise<ReturnState> {
  const parsed = escalateSchema.safeParse({ id: field(formData, "id"), note: field(formData, "note") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Unknown request." };
  const { id, note } = parsed.data;
  return customerUpdate(
    id,
    async (tx) =>
      (await tx.returnRequest.updateMany({ where: { id, status: "REJECTED", escalatedAt: null }, data: { escalatedAt: new Date(), escalationNote: note } })).count,
    "Only a rejected request can be reviewed, once.",
  );
}

// ---------- Shop and admin ----------

export async function vendorReturnStep(_prev: ReturnState, formData: FormData): Promise<ReturnState> {
  const user = await requireRole(["VENDOR"], "/vendor/returns");
  return returnStep("VENDOR", user, formData);
}

export async function adminReturnStep(_prev: ReturnState, formData: FormData): Promise<ReturnState> {
  const user = await requireRole(["ADMIN"]);
  return returnStep("ADMIN", user, formData);
}

const AUDIT: Record<string, AuditAction> = { APPROVE: "return.approve", REJECT: "return.reject", RECEIVE: "return.receive", REFUND: "return.refund" };

async function returnStep(actor: ReturnActor, user: { id: string; email: string | null }, formData: FormData): Promise<ReturnState> {
  const parsed = returnStepSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };
  const input = parsed.data;
  const by = user.email ?? user.id;
  const now = new Date();

  const state = await run(async (tx) => {
    // Another shop's request is simply unknown.
    const where = { id: input.id, ...(actor === "VENDOR" && { vendorOrder: { vendor: { userId: user.id } } }) };
    const found = await tx.returnRequest.findFirst({ where, select: { vendorOrder: { select: { orderId: true } } } });
    if (!found) throw new Refused("Unknown request.");
    await lockOrder(tx, found.vendorOrder.orderId);
    const request = await tx.returnRequest.findFirstOrThrow({
      where,
      select: {
        id: true,
        requestNumber: true,
        status: true,
        type: true,
        itemsCents: true,
        requestedCents: true,
        approvedCents: true,
        decidedBy: true,
        items: { select: { orderItemId: true, quantity: true } },
        vendorOrder: { select: partSelect },
      },
    });
    if (!returnSteps(request, actor).includes(input.step)) throw new Refused("This request has moved on. Reload to see its status.");
    const part = request.vendorOrder;
    const others = part.returnRequests.filter((r) => r.id !== request.id);

    switch (input.step) {
      case "APPROVE": {
        const problem = returnLinesError(part.items, claimedUnits(others), request.items);
        if (problem) throw new Refused("Some of these items are already covered by another request.");
        // Never more than the items plus delivery, nor more than what is left of this part after other refunds.
        const left = partTotalCents(part) - others.reduce((s, r) => s + (r.status === "REJECTED" || r.status === "CANCELLED" ? 0 : (r.approvedCents ?? 0)), 0);
        const max = Math.min(request.itemsCents + part.shippingCents, left);
        if (input.amount > max) throw new Refused(`The refund can be at most ${formatLkr(max)}.`);
        if (input.amount < request.requestedCents && !input.note) throw new Refused("Less than requested: add a note explaining the amount to the customer.");
        await tx.returnRequest.update({
          where: { id: request.id },
          data: { status: "APPROVED", approvedCents: input.amount, decisionNote: input.note ?? null, decidedBy: by, decidedAt: now },
        });
        break;
      }
      case "REJECT":
        await tx.returnRequest.update({
          where: { id: request.id },
          data: { status: "REJECTED", approvedCents: null, decisionNote: input.note, decidedBy: by, decidedAt: now },
        });
        break;
      case "RECEIVE": {
        if (input.restock) {
          const variantOf = new Map(part.items.map((i) => [i.id, i.variantId]));
          const returned = request.items.map((i) => ({ variantId: variantOf.get(i.orderItemId) ?? null, quantity: i.quantity }));
          for (const [variantId, quantity] of stockToRestore(returned)) {
            await tx.productVariant.updateMany({ where: { id: variantId }, data: { stock: { increment: quantity } } });
          }
        }
        await tx.returnRequest.update({ where: { id: request.id }, data: { status: "RECEIVED", receivedAt: now, restocked: input.restock } });
        break;
      }
      case "REFUND": {
        const amount = request.approvedCents ?? 0;
        // A shop can only say that it paid; only an admin can record a refund paid by the platform.
        const payer = actor === "VENDOR" ? "VENDOR" : input.payer;
        if (!payer) throw new Refused("Choose who paid the refund.");
        if (part.codCollectedCents === null) throw new Refused("Record the cash received for this order first.");
        const refundedBefore = others.filter((r) => r.status === "REFUNDED");
        const already = refundedBefore.reduce((s, r) => s + (r.approvedCents ?? 0), 0);
        if (already + amount > part.codCollectedCents) {
          throw new Refused(`Only ${formatLkr(part.codCollectedCents - already)} of the cash received for this order is left to refund.`);
        }
        await tx.returnRequest.update({
          where: { id: request.id },
          data: { status: "REFUNDED", refundPayer: payer, refundMethod: input.method, refundReference: input.reference, refundedBy: by, refundedAt: now },
        });

        const reversed = await tx.vendorLedgerEntry.aggregate({
          where: { vendorOrderId: part.id, type: "COMMISSION_REVERSAL" },
          _sum: { amountCents: true },
        });
        // The items come first in a partial refund; anything above their value is delivery, which had no commission.
        const itemsRefunded = [...refundedBefore, { itemsCents: request.itemsCents, approvedCents: amount }].reduce(
          (s, r) => s + Math.min(r.itemsCents, r.approvedCents ?? 0),
          0,
        );
        const link = { vendorId: part.vendorId, vendorOrderId: part.id, returnRequestId: request.id, by };
        await postLedger(tx, {
          ...link,
          type: "COMMISSION_REVERSAL",
          amountCents: commissionReversal({
            baseCents: commissionBase(part),
            bps: part.commissionBps ?? 0,
            refundedItemsCents: itemsRefunded,
            alreadyReversedCents: reversed._sum.amountCents ?? 0,
          }),
          key: `reversal:${request.id}`,
        });
        if (payer === "PLATFORM") {
          await postLedger(tx, { ...link, type: "PLATFORM_REFUND", amountCents: -amount, key: `refund:${request.id}`, reference: input.reference });
        }
        await syncCodPaymentStatus(tx, part.orderId);
        break;
      }
    }
    if (actor === "ADMIN") {
      await recordAudit(tx, user, AUDIT[input.step], { type: "ReturnRequest", id: request.id }, request.requestNumber);
    }
  });
  if (state?.ok) {
    const event = { APPROVE: "approved", REJECT: "rejected", RECEIVE: null, REFUND: "refunded" } as const;
    const name = event[input.step];
    if (name) after(() => notifyReturn(input.id, name));
  }
  return state;
}
