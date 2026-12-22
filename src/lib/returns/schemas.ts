import { z } from "zod";
import { note, recordId } from "@/lib/finance/schemas";
import { lkrAmount } from "@/lib/money";

const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : (v ?? undefined));
const optionalText = (max: number) =>
  z.preprocess(blankToUndefined, z.string().trim().max(max, { error: `Keep it to ${max} characters.` }).optional());

export const returnRequestSchema = z
  .object({
    vendorOrderId: recordId,
    reason: z.enum(["DAMAGED", "WRONG_ITEM", "NOT_AS_DESCRIBED", "MISSING_ITEM", "CHANGED_MIND", "OTHER"], { error: "Choose a reason." }),
    details: optionalText(1000),
    lines: z.array(z.object({ orderItemId: recordId, quantity: z.number().int().min(1).max(1000) })).min(1, { error: "Choose at least one item." }).max(50),
  })
  .refine((v) => v.reason === "CHANGED_MIND" || (v.details && v.details.length >= 10), {
    error: "Describe the problem (at least 10 characters).",
  });

export const escalateSchema = z.object({ id: recordId, note: note(10, "Tell us why you disagree (at least 10 characters).") });
export const returnIdSchema = z.object({ id: recordId });

export const returnStepSchema = z.discriminatedUnion("step", [
  z.object({ step: z.literal("APPROVE"), id: recordId, amount: lkrAmount("Refund amount", { min: 0.01 }), note: optionalText(300) }),
  z.object({ step: z.literal("REJECT"), id: recordId, note: note(5, "Tell the customer why (at least 5 characters).") }),
  z.object({ step: z.literal("RECEIVE"), id: recordId, restock: z.preprocess((v) => v === "on", z.boolean()) }),
  z.object({
    step: z.literal("REFUND"),
    id: recordId,
    payer: z.enum(["VENDOR", "PLATFORM"], { error: "Choose who paid the refund." }).optional(),
    method: z.enum(["CASH", "BANK_TRANSFER", "OTHER"], { error: "Choose how it was paid." }),
    reference: z
      .string({ error: "Enter the transfer reference or who received the cash." })
      .trim()
      .min(3, { error: "Enter the transfer reference or who received the cash." })
      .max(80, { error: "Keep the reference to 80 characters." }),
  }),
]);
