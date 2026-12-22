import Link from "next/link";
import type { LedgerEntryType } from "@/generated/prisma/enums";
import { LEDGER_LABEL } from "@/lib/finance/rules";
import { formatOrderDate } from "@/lib/orders/rules";
import { formatLkr } from "@/lib/subscriptions/rules";
import { cn } from "@/lib/utils";

export type LedgerRow = {
  id: string;
  type: LedgerEntryType;
  amountCents: number;
  reference: string | null;
  note: string | null;
  createdAt: Date;
  createdByEmail: string;
  vendorOrder: { id: string; order: { orderNumber: string } } | null;
};

export const ledgerRowSelect = {
  id: true,
  type: true,
  amountCents: true,
  reference: true,
  note: true,
  createdAt: true,
  createdByEmail: true,
  vendorOrder: { select: { id: true, order: { select: { orderNumber: true } } } },
} as const;

/** Balance movements, newest first. + is in the shop's favour, − in the platform's. */
export function LedgerTable({ rows, admin = false }: { rows: LedgerRow[]; admin?: boolean }) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">No entries yet.</p>;
  return (
    <ul className="divide-y divide-border text-sm">
      {rows.map((e) => (
        <li key={e.id} className="flex justify-between gap-4 py-2.5">
          <div className="min-w-0">
            <p>
              {LEDGER_LABEL[e.type]}
              {e.vendorOrder && (
                <>
                  {" · "}
                  <Link
                    href={admin ? `/admin/orders/${e.vendorOrder.order.orderNumber}` : `/vendor/orders/${e.vendorOrder.id}`}
                    className="font-mono text-neon-cyan hover:underline"
                  >
                    {e.vendorOrder.order.orderNumber}
                  </Link>
                </>
              )}
            </p>
            <p className="break-words text-xs text-muted-foreground">
              {formatOrderDate(e.createdAt)}
              {e.reference && ` · ref ${e.reference}`}
              {e.note && ` · ${e.note}`}
              {admin && ` · by ${e.createdByEmail}`}
            </p>
          </div>
          <span className={cn("shrink-0 tabular-nums", e.amountCents > 0 ? "text-primary" : "text-muted-foreground")}>
            {e.amountCents > 0 ? "+" : "−"}
            {formatLkr(Math.abs(e.amountCents))}
          </span>
        </li>
      ))}
    </ul>
  );
}
