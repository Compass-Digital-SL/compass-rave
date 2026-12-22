import { z } from "zod";
import { lkrAmount } from "@/lib/money";
import { MAX_COMMISSION_BPS } from "./rules";

export const recordId = z.string().regex(/^[a-z0-9]{10,40}$/, { error: "Unknown record." });
const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : (v ?? undefined));
export const note = (min: number, message: string) => z.string({ error: message }).trim().min(min, { error: message }).max(300, { error: "Keep the note to 300 characters." });
const optionalNote = z.preprocess(blankToUndefined, z.string().trim().max(300, { error: "Keep the note to 300 characters." }).optional());

/** Percent typed by an admin (up to two decimals) → basis points. */
const percent = z
  .string({ error: "Enter a percentage." })
  .trim()
  .regex(/^\d{1,2}(\.\d{1,2})?$/, { error: "Enter a percentage, e.g. 7.5." })
  .transform((v) => Math.round(Number(v) * 100))
  .refine((b) => b <= MAX_COMMISSION_BPS, { error: `Commission can be at most ${MAX_COMMISSION_BPS / 100}%.` });

export const settingsSchema = z.object({
  commission: percent,
  returnWindowDays: z.coerce
    .number({ error: "Return days must be a whole number." })
    .int({ error: "Return days must be a whole number." })
    .min(0, { error: "Return days must be 0 to 60." })
    .max(60, { error: "Return days must be 0 to 60." }),
});

export const vendorRateSchema = z.object({ vendorId: recordId, commission: z.preprocess(blankToUndefined, percent.optional()) });

export const vendorCashSchema = z.object({ id: recordId, amount: lkrAmount("Cash received"), note: optionalNote });

export const adminCashSchema = z.object({
  id: recordId,
  collector: z.enum(["VENDOR", "VENDOR_COURIER", "PLATFORM"], { error: "Choose who collects the cash." }),
  amount: z.preprocess(blankToUndefined, lkrAmount("Cash received").optional()),
  note: optionalNote,
});

export const settlementSchema = z.object({
  vendorId: recordId,
  kind: z.enum(["PAYOUT", "VENDOR_PAYMENT"], { error: "Choose payout or payment." }),
  amount: lkrAmount("Amount", { min: 1 }),
  reference: z
    .string({ error: "Enter the bank or receipt reference." })
    .trim()
    .min(3, { error: "Enter the bank or receipt reference." })
    .max(80, { error: "Keep the reference to 80 characters." }),
  note: optionalNote,
});

export const adjustmentSchema = z.object({
  vendorId: recordId,
  direction: z.enum(["CREDIT", "DEBIT"], { error: "Choose who the adjustment favours." }),
  amount: lkrAmount("Amount", { min: 0.01 }),
  note: note(5, "Explain the adjustment (at least 5 characters)."),
  /** Made when the form is shown, so a double submit can't post twice. */
  formKey: z.uuid({ error: "Reload the page and try again." }),
});
