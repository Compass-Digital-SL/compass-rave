"use server";

import { refresh } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { deliverySettingsSchema, parseDistrictRates } from "./schemas";

export type DeliveryFormState = { error?: string; ok?: boolean; values?: Record<string, string> } | undefined;

/** The signed-in vendor's delivery fees. New orders only: placed orders keep the fee they were quoted. */
export async function saveDeliverySettings(_prev: DeliveryFormState, formData: FormData): Promise<DeliveryFormState> {
  const user = await requireRole(["VENDOR"], "/vendor/delivery");
  const values: Record<string, string> = {};
  for (const [k, v] of formData) if (typeof v === "string") values[k] = v.slice(0, 20);
  const parsed = deliverySettingsSchema.safeParse({ fee: values.fee, freeOver: values.freeOver });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the fees.", values };
  const districts = parseDistrictRates((d) => values[`district:${d}`]);
  if (!districts.ok) return { error: districts.error, values };

  const vendor = await db.vendor.findUnique({ where: { userId: user.id }, select: { id: true } });
  if (!vendor) return { error: "No shop found for your account.", values };
  await db.$transaction(async (tx) => {
    // The row update locks the shop first, so two saves can't mix their district rows.
    await tx.vendor.update({
      where: { id: vendor.id },
      data: { deliveryFeeCents: parsed.data.fee, freeDeliveryOverCents: parsed.data.freeOver ?? null },
    });
    await tx.vendorDeliveryRate.deleteMany({ where: { vendorId: vendor.id } });
    if (districts.rates.length > 0) {
      await tx.vendorDeliveryRate.createMany({ data: districts.rates.map((r) => ({ ...r, vendorId: vendor.id })) });
    }
  });
  refresh();
  return { ok: true };
}
