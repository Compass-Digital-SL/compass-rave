import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { TextField } from "@/components/finance/field";
import { CashPanel } from "@/components/orders/cash-panel";
import { ActionForm } from "@/components/ui/action-form";
import { auditLabel } from "@/lib/admin/rules";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { adminCancelOrderPart } from "@/lib/orders/actions";
import { CANCELLED_BY_LABEL, canTransition, formatOrderDate, partTotalCents, payableTotals, STATUS_LABEL, STATUS_TONE } from "@/lib/orders/rules";
import { RETURN_STATUS_LABEL } from "@/lib/returns/rules";
import { formatLkr } from "@/lib/subscriptions/rules";

export const metadata: Metadata = { title: "Order" };

export default function AdminOrderPage({ params }: PageProps<"/admin/orders/[orderNumber]">) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <Link href="/admin/orders" className="text-sm text-neon-cyan hover:underline">
        ← All orders
      </Link>
      <Suspense fallback={<p className="mt-8 text-muted-foreground">Loading…</p>}>
        <OrderDetail params={params} />
      </Suspense>
    </div>
  );
}

async function OrderDetail({ params }: { params: PageProps<"/admin/orders/[orderNumber]">["params"] }) {
  await requireRole(["ADMIN"], "/admin/orders");
  const { orderNumber } = await params;
  const order = await db.order.findUnique({
    where: { orderNumber },
    include: {
      customer: { select: { email: true, name: true } },
      vendorOrders: {
        orderBy: { createdAt: "asc" },
        include: {
          vendor: { select: { id: true, shopName: true } },
          returnRequests: { orderBy: { createdAt: "desc" }, select: { id: true, requestNumber: true, status: true } },
          items: { select: { id: true, productName: true, variantLabel: true, unitPriceCents: true, quantity: true } },
        },
      },
    },
  });
  if (!order) notFound();
  const audit = await db.adminAuditLog.findMany({
    where: { targetType: "Order", targetId: order.id },
    orderBy: { createdAt: "desc" },
  });
  const payable = payableTotals(order, order.vendorOrders);

  return (
    <>
      <h1 className="mt-4 font-mono text-2xl font-bold">{order.orderNumber}</h1>
      <p className="mt-1 text-sm text-muted-foreground">Placed {formatOrderDate(order.createdAt)}</p>

      <section className="mt-6 grid gap-6 sm:grid-cols-2">
        <div>
          <h2 className="font-heading font-semibold">Customer</h2>
          <p className="mt-1 text-sm">
            {order.customer ? `${order.customer.name ?? ""} <${order.customer.email ?? "no email"}>` : "Guest"}
            {order.guestEmail && <><br />{order.guestEmail}</>}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {order.shippingName} · {order.shippingPhone}
            <br />
            {order.shippingLine1}
            {order.shippingLine2 && `, ${order.shippingLine2}`}, {order.shippingCity}, {order.shippingDistrict}
            {order.shippingPostal && ` ${order.shippingPostal}`}
          </p>
        </div>
        <div>
          <h2 className="font-heading font-semibold">Payment</h2>
          <p className="mt-1 text-sm">
            {order.paymentMethod} · <span className={order.paymentStatus === "PAID" ? "text-primary" : ""}>{order.paymentStatus}</span>
          </p>
          <p className="text-sm text-muted-foreground">
            Payable {formatLkr(payable.totalCents)}
            {payable.totalCents !== order.totalCents && ` (ordered ${formatLkr(order.totalCents)})`}
          </p>
          {order.couponCode && (
            <p className="text-sm text-muted-foreground">
              Coupon <span className="font-mono">{order.couponCode}</span> −{formatLkr(order.discountCents)}
            </p>
          )}
          {order.paymentMethod === "COD" && order.paymentStatus === "PENDING" && (
            <p className="mt-2 text-sm text-muted-foreground">Becomes PAID when the cash of every delivered shop part is recorded in full.</p>
          )}
        </div>
      </section>

      <h2 className="mt-10 font-heading text-xl font-semibold">Shops</h2>
      <ul className="mt-4 space-y-4">
        {order.vendorOrders.map((vo) => (
          <li key={vo.id} className="rounded-xl border border-border p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <Link href={`/admin/vendors/${vo.vendor.id}`} className="font-medium hover:text-neon-cyan">
                {vo.vendor.shopName}
              </Link>
              <span className={`text-sm font-medium ${STATUS_TONE[vo.status]}`}>{STATUS_LABEL[vo.status]}</span>
            </div>
            <ul className="mt-2 text-sm">
              {vo.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-4">
                  <span>
                    {item.quantity} × {item.productName}
                    {item.variantLabel && <span className="text-muted-foreground"> ({item.variantLabel})</span>}
                  </span>
                  <span>{formatLkr(item.unitPriceCents * item.quantity)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              {vo.courier && `${vo.courier}${vo.trackingNumber ? ` · ${vo.trackingNumber}` : ""} · `}
              {vo.shippedAt && `shipped ${formatOrderDate(vo.shippedAt)} · `}
              {vo.deliveredAt && `delivered ${formatOrderDate(vo.deliveredAt)} · `}
              {vo.cancelledAt && `cancelled ${formatOrderDate(vo.cancelledAt)} · `}
              items {formatLkr(vo.subtotalCents)}
              {vo.discountCents > 0 && ` · coupon −${formatLkr(vo.discountCents)}`}
              {` · delivery ${formatLkr(vo.shippingCents)} · customer pays ${formatLkr(partTotalCents(vo))}`}
            </p>
            {vo.cancelledBy && (
              <p className="mt-1 text-xs text-muted-foreground">
                Cancelled by {CANCELLED_BY_LABEL[vo.cancelledBy]}
                {vo.cancelReason && `: ${vo.cancelReason}`}
              </p>
            )}
            {vo.returnRequests.map((r) => (
              <p key={r.id} className="mt-1 text-sm">
                Return{" "}
                <Link href={`/admin/returns/${r.id}`} className="font-mono text-neon-cyan hover:underline">
                  {r.requestNumber}
                </Link>{" "}
                · {RETURN_STATUS_LABEL[r.status]}
              </p>
            ))}
            {order.paymentMethod === "COD" && (
              <div className="mt-4 border-t border-border pt-4">
                <CashPanel part={vo} viewer="ADMIN" />
              </div>
            )}
            {canTransition(vo.status, "CANCELLED") && (order.paymentMethod === "COD" || order.paymentStatus === "PAID") && (
              <details className="mt-3 border-t border-border pt-3 text-sm">
                <summary className="cursor-pointer text-destructive">Cancel this part</summary>
                <ActionForm
                  action={adminCancelOrderPart}
                  submit="Cancel part"
                  variant="outline"
                  className="mt-3"
                  confirm={vo.status === "SHIPPED" ? "Only when the parcel is back at the shop. Cancel this part?" : "Cancel this part? The items go back into stock."}
                >
                  <input type="hidden" name="id" value={vo.id} />
                  <TextField id={`cancel-${vo.id}`} name="reason" label="Reason (customer and shop see this)" required minLength={3} maxLength={300} />
                </ActionForm>
              </details>
            )}
          </li>
        ))}
      </ul>

      {audit.length > 0 && (
        <>
          <h2 className="mt-10 font-heading text-xl font-semibold">Admin actions</h2>
          <ul className="mt-2 text-sm text-muted-foreground">
            {audit.map((a) => (
              <li key={a.id}>
                {formatOrderDate(a.createdAt)} — {auditLabel(a.action)} by {a.actorEmail}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
