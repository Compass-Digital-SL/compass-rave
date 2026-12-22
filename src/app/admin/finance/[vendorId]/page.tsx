import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Panel, SelectField, TextField } from "@/components/finance/field";
import { LedgerTable, ledgerRowSelect } from "@/components/finance/ledger-table";
import { ActionForm } from "@/components/ui/action-form";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { recordAdjustment, recordSettlement, saveVendorRate } from "@/lib/finance/actions";
import { balanceText, bpsToPercent } from "@/lib/finance/rules";
import { getPlatformSettings, vendorBalance } from "@/lib/finance/server";
import { centsToInput } from "@/lib/money";
import { parsePage } from "@/lib/orders/rules";
import { formatLkr } from "@/lib/subscriptions/rules";

export const metadata: Metadata = { title: "Shop account" };

type Props = PageProps<"/admin/finance/[vendorId]">;
const PAGE_SIZE = 50;

export default function ShopAccountPage({ params, searchParams }: Props) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <Link href="/admin/finance" className="text-sm text-neon-cyan hover:underline">
        ← Finance
      </Link>
      <Suspense fallback={<p className="mt-8 text-muted-foreground">Loading…</p>}>
        <Account params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Account({ params, searchParams }: Props) {
  await requireRole(["ADMIN"], "/admin/finance");
  const [{ vendorId }, sp] = await Promise.all([params, searchParams]);
  const page = parsePage(sp.page);
  const vendor = await db.vendor.findUnique({ where: { id: vendorId }, select: { id: true, shopName: true, commissionBps: true } });
  if (!vendor) notFound();
  const [balance, settings, rows] = await Promise.all([
    vendorBalance(db, vendorId),
    getPlatformSettings(),
    db.vendorLedgerEntry.findMany({
      where: { vendorId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE + 1,
      select: ledgerRowSelect,
    }),
  ]);

  return (
    <div className="mt-4 flex flex-col gap-6">
      <div>
        <h1 className="font-heading text-3xl font-bold tracking-tight">{vendor.shopName}</h1>
        <p className="mt-2 text-lg">{balanceText(balance, formatLkr)}</p>
        <Link href={`/admin/vendors/${vendor.id}`} className="text-sm text-neon-cyan hover:underline">
          Shop details and bank account →
        </Link>
      </div>

      {balance !== 0 && (
        <Panel
          title={balance > 0 ? "Record a payout" : "Record a payment from the shop"}
          note={balance > 0 ? "Pay the shop first, then record the transfer here." : "Record it after the money is in the acyncravers.lk bank account."}
        >
          <ActionForm
            key={balance}
            action={recordSettlement}
            submit={balance > 0 ? "Record payout" : "Record payment"}
            className="max-w-sm"
            confirm="Entries can't be edited or deleted later. Record it?"
          >
            <input type="hidden" name="vendorId" value={vendor.id} />
            <input type="hidden" name="kind" value={balance > 0 ? "PAYOUT" : "VENDOR_PAYMENT"} />
            <TextField id="settle-amount" name="amount" label="Amount (LKR)" inputMode="decimal" required defaultValue={centsToInput(Math.abs(balance))} />
            <TextField id="settle-reference" name="reference" label="Bank reference" required minLength={3} maxLength={80} />
            <TextField id="settle-note" name="note" label="Note (optional)" maxLength={300} />
          </ActionForm>
        </Panel>
      )}

      <Panel title="Ledger" note="+ is owed to the shop, − is owed to acyncravers.lk.">
        <LedgerTable rows={rows.slice(0, PAGE_SIZE)} admin />
        <p className="mt-3 flex gap-6 text-sm">
          {page > 1 && (
            <Link href={`?page=${page - 1}`} className="text-neon-cyan hover:underline">
              ← Newer
            </Link>
          )}
          {rows.length > PAGE_SIZE && (
            <Link href={`?page=${page + 1}`} className="text-neon-cyan hover:underline">
              Older →
            </Link>
          )}
        </p>
      </Panel>

      <Panel title="Commission for this shop" note={`Leave empty to use the platform rate (${bpsToPercent(settings.commissionBps)}%). New orders only.`}>
        <ActionForm action={saveVendorRate} submit="Save rate" success="Saved." variant="outline" className="max-w-sm">
          <input type="hidden" name="vendorId" value={vendor.id} />
          <TextField id="rate" name="commission" label="Commission (%)" inputMode="decimal" defaultValue={vendor.commissionBps === null ? "" : bpsToPercent(vendor.commissionBps)} />
        </ActionForm>
      </Panel>

      <Panel title="Adjustment" note="Only to correct a mistake or settle something agreed outside the site. acyncravers.lk coupons are paid back to the shop automatically.">
        <ActionForm key={rows[0]?.id} action={recordAdjustment} submit="Record adjustment" variant="outline" className="max-w-sm" confirm="Entries can't be edited or deleted later. Record it?">
          <input type="hidden" name="vendorId" value={vendor.id} />
          <input type="hidden" name="formKey" value={randomUUID()} />
          <SelectField
            id="direction"
            name="direction"
            label="In whose favour?"
            options={{ CREDIT: "The shop (+)", DEBIT: "acyncravers.lk (−)" }}
            placeholder="Choose…"
            required
            defaultValue=""
          />
          <TextField id="adjust-amount" name="amount" label="Amount (LKR)" inputMode="decimal" required />
          <TextField id="adjust-note" name="note" label="Why?" required minLength={5} maxLength={300} />
        </ActionForm>
      </Panel>
    </div>
  );
}
