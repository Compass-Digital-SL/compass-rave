import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { NoteField, SelectField } from "@/components/finance/field";
import { ActionForm } from "@/components/ui/action-form";
import { selectClass } from "@/components/ui/select-class";
import { getCurrentUser } from "@/lib/auth/guards";
import { RECENT_ORDERS_COOKIE, canViewOrder, parseRecentOrders } from "@/lib/checkout/recent-orders";
import { db } from "@/lib/db";
import { getPlatformSettings } from "@/lib/finance/server";
import { formatOrderDate } from "@/lib/orders/rules";
import { requestReturn } from "@/lib/returns/actions";
import { REASON_LABEL, canRequestReturn, claimedUnits, returnDeadline } from "@/lib/returns/rules";
import { requestNow } from "@/lib/storefront/queries";
import { formatLkr } from "@/lib/subscriptions/rules";

export const metadata: Metadata = { title: "Return items", robots: { index: false } };

type Props = PageProps<"/orders/[orderNumber]/return/[vendorOrderId]">;

export default function ReturnPage({ params }: Props) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <Suspense fallback={<p className="text-muted-foreground">Loading…</p>}>
        <ReturnForm params={params} />
      </Suspense>
    </div>
  );
}

async function ReturnForm({ params }: Pick<Props, "params">) {
  const { orderNumber, vendorOrderId } = await params;
  const [user, jar, now, { returnWindowDays }] = await Promise.all([getCurrentUser(), cookies(), requestNow(), getPlatformSettings()]);
  const part = await db.vendorOrder.findFirst({
    where: { id: vendorOrderId, order: { orderNumber } },
    select: {
      id: true,
      status: true,
      deliveredAt: true,
      vendor: { select: { shopName: true } },
      order: { select: { id: true, customerId: true, paymentMethod: true } },
      items: { orderBy: { createdAt: "asc" }, select: { id: true, productName: true, variantLabel: true, quantity: true, unitPriceCents: true } },
      returnRequests: { select: { status: true, items: { select: { orderItemId: true, quantity: true } } } },
    },
  });
  const viewer = { userId: user?.id ?? null, recentOrderIds: parseRecentOrders(jar.get(RECENT_ORDERS_COOKIE)?.value) };
  if (!part || !canViewOrder(part.order, viewer)) notFound();

  const claimed = claimedUnits(part.returnRequests);
  const items = part.items.map((i) => ({ ...i, left: i.quantity - (claimed.get(i.id) ?? 0) })).filter((i) => i.left > 0);
  const open = canRequestReturn({ ...part, paymentMethod: part.order.paymentMethod }, returnWindowDays, now);
  return (
    <>
      <Link href={`/orders/${orderNumber}`} className="text-sm text-neon-cyan hover:underline">
        ← Order {orderNumber}
      </Link>
      <h1 className="mt-4 font-heading text-3xl font-bold tracking-tight">Return or refund</h1>
      {!open || items.length === 0 ? (
        <p className="mt-4 text-muted-foreground" role="status">
          {open ? "You have already asked about every item from this shop. See your order for the answer." : "Returns are closed for this part of your order."}
        </p>
      ) : (
        <>
          <p className="mt-2 text-muted-foreground">
            From {part.vendor.shopName}. You can ask until {formatOrderDate(returnDeadline(part.deliveredAt!, returnWindowDays))}. The shop answers first; if it says
            no, you can ask acyncravers.lk to review it.
          </p>
          <ActionForm action={requestReturn} submit="Send request" success="Request sent. Open your order to follow it." className="mt-8 gap-5">
            <input type="hidden" name="vendorOrderId" value={part.id} />
            <fieldset className="w-full">
              <legend className="text-sm font-medium">Which items?</legend>
              <ul className="mt-2 divide-y divide-border rounded-xl border border-border">
                {items.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-4 p-3 text-sm">
                    <label htmlFor={`qty-${i.id}`} className="min-w-0 break-words">
                      {i.productName}
                      {i.variantLabel && <span className="text-muted-foreground"> · {i.variantLabel}</span>}
                      <span className="text-muted-foreground"> · {formatLkr(i.unitPriceCents)} each</span>
                    </label>
                    <select id={`qty-${i.id}`} name={`qty:${i.id}`} defaultValue="0" className={`${selectClass} max-w-20`}>
                      {Array.from({ length: Math.min(i.left, 100) + 1 }, (_, n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            </fieldset>
            <SelectField id="reason" name="reason" label="Why?" options={REASON_LABEL} placeholder="Choose…" required defaultValue="" />
            <NoteField id="details" name="details" label="What happened?" maxLength={1000} />
          </ActionForm>
        </>
      )}
    </>
  );
}
