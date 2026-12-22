import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Panel } from "@/components/finance/field";
import { ReturnSteps } from "@/components/returns/return-steps";
import { ReturnSummary, returnSummarySelect } from "@/components/returns/return-summary";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { partTotalCents } from "@/lib/orders/rules";
import { formatLkr } from "@/lib/subscriptions/rules";

export const metadata: Metadata = { title: "Return request" };

type Props = PageProps<"/vendor/returns/[id]">;

export default function VendorReturnPage({ params }: Props) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <Link href="/vendor/returns" className="text-sm text-neon-cyan hover:underline">
        ← Returns
      </Link>
      <Suspense fallback={<p className="mt-8 text-muted-foreground">Loading…</p>}>
        <ReturnDetail params={params} />
      </Suspense>
    </div>
  );
}

async function ReturnDetail({ params }: Pick<Props, "params">) {
  const user = await requireRole(["VENDOR"], "/vendor/returns");
  const { id } = await params;
  const request = await db.returnRequest.findFirst({
    where: { id, vendorOrder: { vendor: { userId: user.id } } },
    select: {
      ...returnSummarySelect,
      vendorOrder: {
        select: {
          id: true,
          subtotalCents: true,
          shippingCents: true,
          discountCents: true,
          codCollectedCents: true,
          vendor: { select: { shopName: true } },
          order: { select: { orderNumber: true, shippingName: true, shippingPhone: true } },
        },
      },
    },
  });
  if (!request) notFound();
  const { vendorOrder: part } = request;
  return (
    <div className="mt-4 flex flex-col gap-6">
      <h1 className="font-heading text-3xl font-bold tracking-tight">Return request</h1>
      <Panel title={part.vendor.shopName}>
        <ReturnSummary request={request} />
        <dl className="mt-4 grid gap-1 border-t border-border pt-4 text-sm">
          <div>
            <dt className="inline text-muted-foreground">Order: </dt>
            <dd className="inline">
              <Link href={`/vendor/orders/${request.vendorOrder.id}`} className="font-mono text-neon-cyan hover:underline">
                {part.order.orderNumber}
              </Link>
            </dd>
          </div>
          <div>
            <dt className="inline text-muted-foreground">Customer: </dt>
            <dd className="inline">
              {part.order.shippingName} ·{" "}
              <a href={`tel:${part.order.shippingPhone}`} className="text-neon-cyan hover:underline">
                {part.order.shippingPhone}
              </a>
            </dd>
          </div>
          <div>
            <dt className="inline text-muted-foreground">Cash received for this order: </dt>
            <dd className="inline">
              {part.codCollectedCents === null ? "not recorded yet — record it on the order before refunding" : `${formatLkr(part.codCollectedCents)} of ${formatLkr(partTotalCents(part))}`}
            </dd>
          </div>
        </dl>
      </Panel>
      <Panel title="Next step">
        <ReturnSteps request={request} actor="VENDOR" />
      </Panel>
    </div>
  );
}
