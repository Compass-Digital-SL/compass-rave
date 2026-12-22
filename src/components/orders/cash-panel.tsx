import { SelectField, TextField } from "@/components/finance/field";
import { ActionForm } from "@/components/ui/action-form";
import type { CodCollector, VendorOrderStatus } from "@/generated/prisma/enums";
import { recordAdminCash, recordVendorCash } from "@/lib/finance/actions";
import { COLLECTOR_LABEL, bpsToPercent, codCashState } from "@/lib/finance/rules";
import { centsToInput } from "@/lib/money";
import { formatOrderDate, partTotalCents } from "@/lib/orders/rules";
import { formatLkr } from "@/lib/subscriptions/rules";

const TONE = { muted: "text-muted-foreground", ok: "text-primary", warn: "text-neon-lime" };

/** COD cash of one shop part: who collects it, whether it arrived, the commission, and the form to record it. */
export function CashPanel({
  part,
  viewer,
}: {
  part: {
    id: string;
    status: VendorOrderStatus;
    subtotalCents: number;
    shippingCents: number;
    discountCents: number;
    platformDiscountCents: number;
    codCollector: CodCollector | null;
    codCollectedCents: number | null;
    codCollectedAt: Date | null;
    codRecordedBy: string | null;
    codNote: string | null;
    commissionBps: number | null;
    commissionCents: number | null;
  };
  viewer: "VENDOR" | "ADMIN";
}) {
  const expected = partTotalCents(part);
  const state = codCashState({ ...part, expectedCents: expected });
  const vendorCanRecord = viewer === "VENDOR" && part.status === "DELIVERED" && part.codCollectedCents === null && part.codCollector !== "PLATFORM";
  const p = `cash-${part.id}-`;
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p>
        <span className="text-muted-foreground">Cash collected by:</span> {part.codCollector ? COLLECTOR_LABEL[part.codCollector] : "chosen when shipped"}
      </p>
      <p className={TONE[state.tone]}>{state.label}</p>
      {part.codCollectedCents !== null && part.status === "DELIVERED" && (
        <p>
          {formatLkr(part.codCollectedCents)} of {formatLkr(expected)}
          {part.codCollectedAt && <span className="text-muted-foreground"> · recorded {formatOrderDate(part.codCollectedAt)}</span>}
          {viewer === "ADMIN" && part.codRecordedBy && <span className="text-muted-foreground"> by {part.codRecordedBy}</span>}
          {part.codNote && <span className="text-muted-foreground"> · {part.codNote}</span>}
        </p>
      )}
      {part.commissionBps !== null && (
        <p className="text-muted-foreground">
          Commission {bpsToPercent(part.commissionBps)}% of items{part.discountCents > 0 && " after the coupon"}: {formatLkr(part.commissionCents ?? 0)}
          {part.status === "CANCELLED" ? " — not charged, cancelled" : part.status === "DELIVERED" ? "" : " — due on delivery"}
        </p>
      )}

      {part.platformDiscountCents > 0 && part.status !== "CANCELLED" && (
        <p className="text-muted-foreground">
          acyncravers.lk coupon: {formatLkr(part.platformDiscountCents)} {part.status === "DELIVERED" ? "paid back to the shop in its balance" : "is paid back to the shop on delivery"}
        </p>
      )}

      {vendorCanRecord && (
        <ActionForm action={recordVendorCash} submit="Record cash received" className="mt-2 border-t border-border pt-4">
          <input type="hidden" name="id" value={part.id} />
          <p className="text-muted-foreground">
            Record it when the money is with you{part.codCollector === "VENDOR_COURIER" ? " — after your courier has paid you" : ""}.
          </p>
          <TextField id={`${p}amount`} name="amount" label="Cash received (LKR)" inputMode="decimal" required defaultValue={centsToInput(expected)} />
          <TextField id={`${p}note`} name="note" label="Note (needed if less than the total)" maxLength={300} />
        </ActionForm>
      )}

      {viewer === "ADMIN" && part.status !== "CANCELLED" && (
        <details className="mt-2 border-t border-border pt-3">
          <summary className="cursor-pointer text-neon-cyan">{part.codCollectedCents === null ? "Set collector or record cash" : "Correct the cash record"}</summary>
          <ActionForm
            action={recordAdminCash}
            submit="Save cash record"
            success="Saved."
            confirm="Choose acyncravers.lk only for money that acyncravers.lk itself collects or received. Save?"
            className="mt-3"
          >
            <input type="hidden" name="id" value={part.id} />
            <SelectField id={`${p}collector`} name="collector" label="Who collects the cash?" options={COLLECTOR_LABEL} placeholder="Choose…" required defaultValue={part.codCollector ?? ""} />
            {part.status === "DELIVERED" && (
              <TextField
                id={`${p}amount`}
                name="amount"
                label="Cash received (LKR) — leave empty if not received yet"
                inputMode="decimal"
                defaultValue={centsToInput(part.codCollectedCents)}
              />
            )}
            <TextField id={`${p}note`} name="note" label="Note (needed for a short amount or a correction)" maxLength={300} />
          </ActionForm>
        </details>
      )}
    </div>
  );
}
