import { z } from "zod";
import { sriLankaMobile } from "@/lib/vendors/schemas";

const optional = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label} must be ${max} characters or fewer.` })
    .transform((v) => (v === "" ? undefined : v))
    .optional();

/** A vendor moving one of its orders on. Shipping needs a courier; the tracking number is optional. */
export const vendorOrderUpdateSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]{10,40}$/, { error: "Unknown order." }),
    to: z.enum(["CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"], { error: "Unknown action." }),
    courier: optional(60, "Courier"),
    trackingNumber: optional(60, "Tracking number"),
    collector: z.enum(["VENDOR", "VENDOR_COURIER"], { error: "Choose who collects the cash." }).optional(),
    reason: optional(300, "Reason"),
  })
  .refine((v) => v.to !== "SHIPPED" || v.courier, { error: "Enter the courier (or who delivers it).", path: ["courier"] })
  .refine((v) => v.to !== "CANCELLED" || (v.reason && v.reason.length >= 3), { error: "Give the customer a reason for cancelling.", path: ["reason"] });

export type VendorOrderUpdate = z.infer<typeof vendorOrderUpdateSchema>;

/** Customer or admin cancelling one shop part. The customer's reason is optional, the admin's is not. */
export const cancelPartSchema = z.object({
  id: z.string().regex(/^[a-z0-9]{10,40}$/, { error: "Unknown order." }),
  reason: optional(300, "Reason"),
});

/** Guest order lookup: order number (case-insensitive) + checkout phone. */
export const trackOrderSchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^ACR-\d{6}-[A-Z0-9]{6}$/, { error: "Enter your order number, e.g. ACR-251125-7K3QXM." }),
  phone: sriLankaMobile,
});
