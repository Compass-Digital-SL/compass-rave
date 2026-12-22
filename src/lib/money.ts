import { z } from "zod";

/** "1,250.50" typed in LKR → integer cents. `max` is in LKR. */
export const lkrAmount = (label: string, { min = 0, max = 10_000_000 }: { min?: number; max?: number } = {}) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .transform((v) => v.replace(/,/g, ""))
    .pipe(z.string().regex(/^\d{1,9}(\.\d{1,2})?$/, { error: `${label} must be an amount in LKR, e.g. 350 or 350.50.` }))
    .transform((v) => Math.round(Number(v) * 100))
    .refine((c) => c >= min * 100, { error: `${label} must be at least LKR ${min}.` })
    .refine((c) => c <= max * 100, { error: `${label} must be LKR ${max.toLocaleString("en-LK")} or less.` });

/** Cents → the plain number shown in an input ("350" / "350.50"). */
export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}
