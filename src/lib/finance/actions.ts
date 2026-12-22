"use server";

import { refresh } from "next/cache";
import type { z } from "zod";
import { recordAudit } from "@/lib/admin/audit";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { partTotalCents } from "@/lib/orders/rules";
import { formatLkr } from "@/lib/subscriptions/rules";
import { bpsToPercent, settlementError } from "./rules";
import { adjustmentSchema, adminCashSchema, settingsSchema, settlementSchema, vendorCashSchema, vendorRateSchema } from "./schemas";
import { lockOrder, lockVendor, postLedger, vendorBalance, writeCashRecord, type Tx } from "./server";

export type FinanceState = { error?: string; ok?: boolean } | undefined;

class Refused extends Error {}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: unknown }).code === "P2002";
}

function read<S extends z.ZodType>(schema: S, formData: FormData): { data: z.infer<S> } | { error: string } {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  return parsed.success ? { data: parsed.data } : { error: parsed.error.issues[0]?.message ?? "Check the form." };
}

async function run(work: (tx: Tx) => Promise<void>, duplicate = "This was already recorded."): Promise<FinanceState> {
  try {
    await db.$transaction(work);
  } catch (error) {
    if (error instanceof Refused) return { error: error.message };
    if (isUniqueViolation(error)) return { error: duplicate };
    throw error;
  }
  refresh();
  return { ok: true };
}

const cashSelect = {
  id: true,
  orderId: true,
  vendorId: true,
  status: true,
  subtotalCents: true,
  shippingCents: true,
  discountCents: true,
  codCollector: true,
  codCollectedCents: true,
  order: { select: { paymentMethod: true, orderNumber: true } },
  returnRequests: { where: { status: "REFUNDED" as const }, select: { approvedCents: true } },
};

/** Locks the order, then re-reads the part so checks run on current data. */
async function lockedCashPart(tx: Tx, id: string, vendorUserId?: string) {
  const where = { id, ...(vendorUserId && { vendor: { userId: vendorUserId } }) };
  const found = await tx.vendorOrder.findFirst({ where, select: { orderId: true } });
  if (!found) throw new Refused("Unknown order.");
  await lockOrder(tx, found.orderId);
  const part = await tx.vendorOrder.findFirstOrThrow({ where, select: cashSelect });
  if (part.order.paymentMethod !== "COD") throw new Refused("Only cash-on-delivery orders have cash to record.");
  return part;
}

function checkAmount(amountCents: number, part: { subtotalCents: number; shippingCents: number; discountCents: number }, hasNote: boolean) {
  const expected = partTotalCents(part);
  if (amountCents > expected) throw new Refused(`The customer owed ${formatLkr(expected)} for this part. Enter that or less.`);
  if (amountCents < expected && !hasNote) throw new Refused("Less than the order total: add a note explaining why.");
}

/** The shop confirms the COD cash it has in hand (from the customer, or from its own courier). */
export async function recordVendorCash(_prev: FinanceState, formData: FormData): Promise<FinanceState> {
  const user = await requireRole(["VENDOR"], "/vendor/orders");
  const input = read(vendorCashSchema, formData);
  if ("error" in input) return input;
  const { id, amount, note } = input.data;
  return run(async (tx) => {
    const part = await lockedCashPart(tx, id, user.id);
    if (part.status !== "DELIVERED") throw new Refused("Mark the order delivered first.");
    if (part.codCollector === "PLATFORM") throw new Refused("acyncravers.lk collects the cash for this order.");
    if (part.codCollectedCents !== null) throw new Refused("The cash is already recorded. Contact acyncravers.lk to correct it.");
    checkAmount(amount, part, Boolean(note));
    await writeCashRecord(tx, part, { codCollector: part.codCollector ?? "VENDOR", codCollectedCents: amount, note }, user.email ?? user.id, new Date());
  });
}

/**
 * An admin sets who collects, and records or corrects the cash. For PLATFORM the amount is what the platform
 * itself received: that is the only way COD money ever enters a shop's balance.
 */
export async function recordAdminCash(_prev: FinanceState, formData: FormData): Promise<FinanceState> {
  const admin = await requireRole(["ADMIN"]);
  const input = read(adminCashSchema, formData);
  if ("error" in input) return input;
  const { id, collector, amount, note } = input.data;
  return run(async (tx) => {
    const part = await lockedCashPart(tx, id);
    if (part.status === "CANCELLED") throw new Refused("This part was cancelled.");
    if (amount !== undefined && part.status !== "DELIVERED") throw new Refused("Cash can be recorded once the part is delivered.");
    if (amount === undefined && part.codCollectedCents !== null) throw new Refused("Enter the amount received.");
    if (part.codCollectedCents !== null && !note) throw new Refused("Add a note explaining the correction.");
    if (amount !== undefined) {
      checkAmount(amount, part, Boolean(note));
      const refunded = part.returnRequests.reduce((s, r) => s + (r.approvedCents ?? 0), 0);
      if (amount < refunded) throw new Refused(`${formatLkr(refunded)} of this was already refunded.`);
    }
    await writeCashRecord(tx, part, { codCollector: collector, codCollectedCents: amount ?? null, note }, admin.email ?? admin.id, new Date());
    await recordAudit(
      tx,
      admin,
      "order.cash",
      { type: "Order", id: part.orderId },
      `${part.order.orderNumber}: ${collector}${amount === undefined ? "" : `, ${formatLkr(amount)}`}${note ? ` — ${note}` : ""}`,
    );
  });
}

export async function savePlatformSettings(_prev: FinanceState, formData: FormData): Promise<FinanceState> {
  const admin = await requireRole(["ADMIN"]);
  const input = read(settingsSchema, formData);
  if ("error" in input) return input;
  const data = { commissionBps: input.data.commission, returnWindowDays: input.data.returnWindowDays };
  return run(async (tx) => {
    await tx.platformSettings.upsert({ where: { id: "platform" }, update: data, create: { id: "platform", ...data } });
    await recordAudit(
      tx,
      admin,
      "finance.settings",
      { type: "PlatformSettings", id: "platform" },
      `Commission ${bpsToPercent(data.commissionBps)}%, returns ${data.returnWindowDays} days`,
    );
  });
}

/** A shop's own rate (blank = the platform rate). New orders only. */
export async function saveVendorRate(_prev: FinanceState, formData: FormData): Promise<FinanceState> {
  const admin = await requireRole(["ADMIN"]);
  const input = read(vendorRateSchema, formData);
  if ("error" in input) return input;
  const { vendorId, commission } = input.data;
  return run(async (tx) => {
    const { count } = await tx.vendor.updateMany({ where: { id: vendorId }, data: { commissionBps: commission ?? null } });
    if (count !== 1) throw new Refused("Unknown shop.");
    await recordAudit(
      tx,
      admin,
      "finance.vendorRate",
      { type: "VendorAccount", id: vendorId },
      commission === undefined ? "Uses the platform rate" : `${bpsToPercent(commission)}%`,
    );
  });
}

/** Records money that really moved: a payout to the shop, or the shop paying its commission. */
export async function recordSettlement(_prev: FinanceState, formData: FormData): Promise<FinanceState> {
  const admin = await requireRole(["ADMIN"]);
  const input = read(settlementSchema, formData);
  if ("error" in input) return input;
  const { vendorId, kind, amount, reference, note } = input.data;
  return run(async (tx) => {
    await lockVendor(tx, vendorId);
    if ((await tx.vendor.count({ where: { id: vendorId } })) !== 1) throw new Refused("Unknown shop.");
    const problem = settlementError(kind, amount, await vendorBalance(tx, vendorId));
    if (problem) throw new Refused(problem);
    await postLedger(tx, {
      vendorId,
      type: kind,
      amountCents: kind === "PAYOUT" ? -amount : amount,
      // One bank reference can only be recorded once per shop and direction.
      key: `${kind.toLowerCase()}:${vendorId}:${reference.toLowerCase()}`,
      reference,
      note,
      by: admin.email ?? admin.id,
    });
    await recordAudit(
      tx,
      admin,
      kind === "PAYOUT" ? "finance.payout" : "finance.vendorPayment",
      { type: "VendorAccount", id: vendorId },
      `${formatLkr(amount)} · ${reference}`,
    );
  }, "This reference is already recorded for this shop.");
}

export async function recordAdjustment(_prev: FinanceState, formData: FormData): Promise<FinanceState> {
  const admin = await requireRole(["ADMIN"]);
  const input = read(adjustmentSchema, formData);
  if ("error" in input) return input;
  const { vendorId, direction, amount, note, formKey } = input.data;
  return run(async (tx) => {
    if ((await tx.vendor.count({ where: { id: vendorId } })) !== 1) throw new Refused("Unknown shop.");
    const signed = direction === "CREDIT" ? amount : -amount;
    await postLedger(tx, { vendorId, type: "ADJUSTMENT", amountCents: signed, key: `adjustment:${formKey}`, note, by: admin.email ?? admin.id });
    await recordAudit(
      tx,
      admin,
      "finance.adjustment",
      { type: "VendorAccount", id: vendorId },
      `${direction === "CREDIT" ? "In the shop's favour" : "In the platform's favour"} ${formatLkr(amount)} — ${note}`,
    );
  });
}
