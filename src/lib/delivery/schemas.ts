import { z } from "zod";
import { SRI_LANKA_DISTRICTS } from "@/lib/checkout/schemas";
import { lkrAmount } from "@/lib/money";

const MAX_FEE = 50_000;
const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const deliverySettingsSchema = z.object({
  fee: lkrAmount("Delivery fee", { max: MAX_FEE }),
  freeOver: z.preprocess(blankToUndefined, lkrAmount("Free delivery threshold", { min: 1 }).optional()),
});

/** Per-district overrides: blank = the flat fee applies. Returns only the districts with their own fee. */
export function parseDistrictRates(
  read: (district: string) => unknown,
): { ok: true; rates: { district: string; feeCents: number }[] } | { ok: false; error: string } {
  const rates: { district: string; feeCents: number }[] = [];
  for (const district of SRI_LANKA_DISTRICTS) {
    const raw = blankToUndefined(read(district));
    if (raw === undefined || raw === null) continue;
    const parsed = lkrAmount(`${district} fee`, { max: MAX_FEE }).safeParse(raw);
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the district fees." };
    rates.push({ district, feeCents: parsed.data });
  }
  return { ok: true, rates };
}
