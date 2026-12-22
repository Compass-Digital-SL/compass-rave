import type { RefundMethod, RefundPayer, ReturnReason, ReturnStatus, ReturnType } from "@/generated/prisma/enums";
import { formatOrderDate } from "@/lib/orders/rules";
import { METHOD_LABEL, PAYER_LABEL, REASON_LABEL, RETURN_STATUS_LABEL, RETURN_STATUS_TONE } from "@/lib/returns/rules";
import { formatLkr } from "@/lib/subscriptions/rules";
import { cn } from "@/lib/utils";

export const returnSummarySelect = {
  id: true,
  requestNumber: true,
  type: true,
  reason: true,
  details: true,
  status: true,
  itemsCents: true,
  requestedCents: true,
  approvedCents: true,
  decisionNote: true,
  escalatedAt: true,
  escalationNote: true,
  restocked: true,
  refundPayer: true,
  refundMethod: true,
  refundReference: true,
  refundedAt: true,
  createdAt: true,
  items: { select: { orderItemId: true, quantity: true, orderItem: { select: { productName: true, variantLabel: true } } } },
} as const;

type Summary = {
  requestNumber: string;
  type: ReturnType;
  reason: ReturnReason;
  details: string | null;
  status: ReturnStatus;
  requestedCents: number;
  approvedCents: number | null;
  decisionNote: string | null;
  escalatedAt: Date | null;
  escalationNote: string | null;
  refundPayer: RefundPayer | null;
  refundMethod: RefundMethod | null;
  refundReference: string | null;
  refundedAt: Date | null;
  createdAt: Date;
  items: { orderItemId: string; quantity: number; orderItem: { productName: string; variantLabel: string | null } }[];
};

/** One return request as the customer, the shop and the admin all see it. */
export function ReturnSummary({ request: r }: { request: Summary }) {
  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <p className="flex flex-wrap justify-between gap-2">
        <span>
          Return <span className="font-mono">{r.requestNumber}</span>
        </span>
        <span className={cn("font-medium", RETURN_STATUS_TONE[r.status])}>{RETURN_STATUS_LABEL[r.status]}</span>
      </p>
      <p className="text-xs text-muted-foreground">Asked {formatOrderDate(r.createdAt)}</p>
      <ul>
        {r.items.map((i) => (
          <li key={i.orderItemId}>
            {i.quantity} × {i.orderItem.productName}
            {i.orderItem.variantLabel && <span className="text-muted-foreground"> · {i.orderItem.variantLabel}</span>}
          </li>
        ))}
      </ul>
      <p>
        {REASON_LABEL[r.reason]}
        {r.type === "REFUND_ONLY" && <span className="text-muted-foreground"> · nothing to send back</span>}
      </p>
      {r.details && <p className="whitespace-pre-line break-words text-muted-foreground">{r.details}</p>}
      <p>
        {r.approvedCents === null ? "Refund asked: " : "Refund agreed: "}
        <span className="tabular-nums">{formatLkr(r.approvedCents ?? r.requestedCents)}</span>
        {r.approvedCents !== null && r.approvedCents !== r.requestedCents && (
          <span className="text-muted-foreground"> (asked {formatLkr(r.requestedCents)})</span>
        )}
      </p>
      {r.decisionNote && <p className="break-words text-muted-foreground">Answer: {r.decisionNote}</p>}
      {r.escalatedAt && (
        <p className="break-words text-muted-foreground">
          Review asked {formatOrderDate(r.escalatedAt)}: {r.escalationNote}
        </p>
      )}
      {r.refundedAt && r.refundPayer && r.refundMethod && (
        <p>
          Paid by {PAYER_LABEL[r.refundPayer]} · {METHOD_LABEL[r.refundMethod]} · {r.refundReference} · {formatOrderDate(r.refundedAt)}
        </p>
      )}
    </div>
  );
}
