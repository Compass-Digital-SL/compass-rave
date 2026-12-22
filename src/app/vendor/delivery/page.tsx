import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TextField } from "@/components/finance/field";
import { ActionForm } from "@/components/ui/action-form";
import { requireRole } from "@/lib/auth/guards";
import { SRI_LANKA_DISTRICTS } from "@/lib/checkout/schemas";
import { db } from "@/lib/db";
import { saveDeliverySettings } from "@/lib/delivery/actions";
import { centsToInput } from "@/lib/money";

export const metadata: Metadata = { title: "Delivery fees" };

export default function DeliveryPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <Link href="/vendor" className="text-sm text-neon-cyan hover:underline">
        ← Dashboard
      </Link>
      <h1 className="mt-4 font-heading text-3xl font-bold tracking-tight">Delivery fees</h1>
      <p className="mt-2 text-muted-foreground">
        Customers see the fee before they order and pay it with the items. You keep all of it. Changes apply to new orders.
      </p>
      <Suspense fallback={<p className="mt-8 text-muted-foreground">Loading…</p>}>
        <DeliveryForm />
      </Suspense>
    </div>
  );
}

async function DeliveryForm() {
  const user = await requireRole(["VENDOR"], "/vendor/delivery");
  const vendor = await db.vendor.findUnique({
    where: { userId: user.id },
    select: { deliveryFeeCents: true, freeDeliveryOverCents: true, deliveryRates: { select: { district: true, feeCents: true } } },
  });
  if (!vendor) return <p className="mt-8 text-muted-foreground">No shop found for your account.</p>;
  const rate = new Map(vendor.deliveryRates.map((r) => [r.district, r.feeCents]));
  return (
    <>
      {vendor.deliveryFeeCents === null && (
        <p role="status" className="mt-6 rounded-xl border border-neon-pink p-4 text-sm">
          Customers can&apos;t order from your shop until you set a delivery fee. Enter 0 if delivery is free.
        </p>
      )}
      <ActionForm action={saveDeliverySettings} submit="Save delivery fees" success="Saved." className="mt-6 gap-6">
        <div className="grid w-full gap-4 sm:grid-cols-2">
          <TextField id="fee" name="fee" label="Standard fee (LKR)" inputMode="decimal" required defaultValue={centsToInput(vendor.deliveryFeeCents)} />
          <TextField
            id="freeOver"
            name="freeOver"
            label="Free delivery from (LKR, optional)"
            inputMode="decimal"
            defaultValue={centsToInput(vendor.freeDeliveryOverCents)}
            hint="Order value of your items, before coupons."
          />
        </div>
        <details className="w-full rounded-xl border border-border p-4" open={rate.size > 0}>
          <summary className="cursor-pointer font-medium">Different fee for some districts</summary>
          <p className="mt-1 text-sm text-muted-foreground">Leave a district empty to use the standard fee.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {SRI_LANKA_DISTRICTS.map((d) => (
              <TextField key={d} id={`district-${d}`} name={`district:${d}`} label={d} inputMode="decimal" defaultValue={centsToInput(rate.get(d))} />
            ))}
          </div>
        </details>
      </ActionForm>
    </>
  );
}
