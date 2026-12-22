import { NoteField, SelectField, TextField } from "@/components/finance/field";
import { ActionForm } from "@/components/ui/action-form";
import type { ReturnStatus, ReturnType } from "@/generated/prisma/enums";
import { centsToInput } from "@/lib/money";
import { adminReturnStep, vendorReturnStep } from "@/lib/returns/actions";
import { METHOD_LABEL, PAYER_LABEL, returnSteps, type ReturnActor, type ReturnStep } from "@/lib/returns/rules";

/** The next steps of a return request for the shop or an admin. */
export function ReturnSteps({
  request,
  actor,
}: {
  request: { id: string; status: ReturnStatus; type: ReturnType; requestedCents: number };
  actor: ReturnActor;
}) {
  const action = actor === "ADMIN" ? adminReturnStep : vendorReturnStep;
  const steps = returnSteps(request, actor);
  if (steps.length === 0) return <p className="text-sm text-muted-foreground">No further steps for you on this request.</p>;
  const hidden = (step: ReturnStep) => (
    <>
      <input type="hidden" name="id" value={request.id} />
      <input type="hidden" name="step" value={step} />
    </>
  );
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      {steps.includes("APPROVE") && (
        <ActionForm action={action} submit="Approve">
          {hidden("APPROVE")}
          <TextField id="amount" name="amount" label="Refund amount (LKR)" inputMode="decimal" required defaultValue={centsToInput(request.requestedCents)} />
          <NoteField id="approve-note" name="note" label="Note to the customer (needed if less than asked)" maxLength={300} />
        </ActionForm>
      )}
      {steps.includes("RECEIVE") && (
        <ActionForm action={action} submit="Items received">
          {hidden("RECEIVE")}
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="restock" className="mt-0.5 accent-primary" />
            Put the items back into stock (only if they can be sold again)
          </label>
        </ActionForm>
      )}
      {steps.includes("REFUND") && (
        <ActionForm action={action} submit="Record refund as paid" confirm="Only record this after the customer has the money. Continue?">
          {hidden("REFUND")}
          <p className="text-sm text-muted-foreground">Pay the customer first, outside this site. Then record it here.</p>
          {actor === "ADMIN" && <SelectField id="payer" name="payer" label="Who paid the customer?" options={PAYER_LABEL} placeholder="Choose…" required defaultValue="" />}
          <SelectField id="method" name="method" label="How was it paid?" options={METHOD_LABEL} placeholder="Choose…" required defaultValue="" />
          <TextField id="reference" name="reference" label="Transfer reference, or who received the cash" required minLength={3} maxLength={80} />
        </ActionForm>
      )}
      {steps.includes("REJECT") && (
        <ActionForm action={action} submit="Reject" variant="outline">
          {hidden("REJECT")}
          <NoteField id="reject-note" name="note" label="Why? The customer sees this." required minLength={5} maxLength={300} />
        </ActionForm>
      )}
    </div>
  );
}
