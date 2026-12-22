import Link from "next/link";
import type { ReturnReason, ReturnStatus } from "@/generated/prisma/enums";
import { formatOrderDate } from "@/lib/orders/rules";
import { REASON_LABEL, RETURN_STATUS_LABEL, RETURN_STATUS_TONE } from "@/lib/returns/rules";
import { formatLkr } from "@/lib/subscriptions/rules";
import { cn } from "@/lib/utils";

export const returnListSelect = {
  id: true,
  requestNumber: true,
  status: true,
  reason: true,
  requestedCents: true,
  approvedCents: true,
  escalatedAt: true,
  createdAt: true,
  vendorOrder: { select: { vendor: { select: { shopName: true } }, order: { select: { orderNumber: true } } } },
} as const;

type Row = {
  id: string;
  requestNumber: string;
  status: ReturnStatus;
  reason: ReturnReason;
  requestedCents: number;
  approvedCents: number | null;
  escalatedAt: Date | null;
  createdAt: Date;
  vendorOrder: { vendor: { shopName: string }; order: { orderNumber: string } };
};

export function ReturnList({ rows, base }: { rows: Row[]; base: "/admin/returns" | "/vendor/returns" }) {
  if (rows.length === 0) return <p className="mt-6 text-muted-foreground">No return requests here.</p>;
  return (
    <ul className="mt-6 divide-y divide-border rounded-xl border border-border">
      {rows.map((r) => (
        <li key={r.id}>
          <Link href={`${base}/${r.id}`} className="flex flex-wrap justify-between gap-x-4 gap-y-1 p-4 text-sm hover:bg-muted/40">
            <div className="min-w-0">
              <p className="font-mono">{r.requestNumber}</p>
              <p className="text-muted-foreground">
                {r.vendorOrder.vendor.shopName} · order {r.vendorOrder.order.orderNumber} · {REASON_LABEL[r.reason]}
              </p>
              <p className="text-xs text-muted-foreground">{formatOrderDate(r.createdAt)}</p>
            </div>
            <div className="text-right">
              <p className="tabular-nums">{formatLkr(r.approvedCents ?? r.requestedCents)}</p>
              <p className={cn("text-xs font-medium", RETURN_STATUS_TONE[r.status])}>{RETURN_STATUS_LABEL[r.status]}</p>
              {r.escalatedAt && r.status === "REJECTED" && <p className="text-xs text-neon-pink">Customer asked for a review</p>}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
