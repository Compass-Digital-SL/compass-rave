import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Panel } from "@/components/finance/field";
import { LedgerTable, ledgerRowSelect } from "@/components/finance/ledger-table";
import { PeriodForm } from "@/components/finance/period-form";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { parsePeriod } from "@/lib/finance/period";
import { shopReport } from "@/lib/finance/reports";
import { balanceText, bpsToPercent } from "@/lib/finance/rules";
import { getPlatformSettings, vendorBalance } from "@/lib/finance/server";
import { partTotalCents } from "@/lib/orders/rules";
import { requestNow } from "@/lib/storefront/queries";
import { formatLkr } from "@/lib/subscriptions/rules";
import { platformBankDetails } from "@/lib/subscriptions/server";

export const metadata: Metadata = { title: "Money" };

/** The shop's own money: balance with the platform, cash still to record, and the ledger. */
export default function VendorFinancePage({ searchParams }: PageProps<"/vendor/finance">) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16">
      <Link href="/vendor" className="text-sm text-neon-cyan hover:underline">
        ← Dashboard
      </Link>
      <h1 className="mt-4 font-heading text-3xl font-bold tracking-tight">Money</h1>
      <Suspense fallback={<p className="mt-8 text-muted-foreground">Loading…</p>}>
        <Money searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Money({ searchParams }: Pick<PageProps<"/vendor/finance">, "searchParams">) {
  const user = await requireRole(["VENDOR"], "/vendor/finance");
  const vendor = await db.vendor.findUnique({ where: { userId: user.id }, select: { id: true, shopName: true, commissionBps: true } });
  if (!vendor) return <p className="mt-8 text-muted-foreground">No shop found for your account.</p>;
  const [{ from, to }, now, settings] = await Promise.all([searchParams, requestNow(), getPlatformSettings()]);
  const period = parsePeriod(from, to, now);
  const [balance, [report], unrecorded, rows] = await Promise.all([
    vendorBalance(db, vendor.id),
    shopReport(period, vendor.id),
    db.vendorOrder.findMany({
      where: { vendorId: vendor.id, status: "DELIVERED", codCollectedAt: null, order: { paymentMethod: "COD", paymentStatus: "PENDING" } },
      orderBy: { deliveredAt: "asc" },
      take: 50,
      select: { id: true, subtotalCents: true, shippingCents: true, discountCents: true, order: { select: { orderNumber: true } } },
    }),
    db.vendorLedgerEntry.findMany({ where: { vendorId: vendor.id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50, select: ledgerRowSelect }),
  ]);
  const bank = platformBankDetails();
  const rate = bpsToPercent(vendor.commissionBps ?? settings.commissionBps);

  return (
    <div className="mt-6 flex flex-col gap-6">
      <Panel title="Balance with acyncravers.lk">
        <p className="text-xl font-medium">{balanceText(balance, formatLkr)}</p>
        <div className="mt-3 space-y-2 text-sm text-muted-foreground">
          <p>
            You (or your courier) collect the cash from customers and keep it. Your commission is {rate}% of the items sold, after coupons, on delivered orders.
            Delivery fees are yours in full. If a customer uses an acyncravers.lk coupon, we pay that discount back to you here; your own coupons are paid by you.
          </p>
          {balance < 0 &&
            (bank.length > 0 ? (
              <div>
                <p>Transfer what you owe to this account, with your shop name ({vendor.shopName}) as the reference:</p>
                <ul className="mt-1 text-foreground">
                  {bank.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                <p className="mt-1">Your balance changes once we have checked the transfer.</p>
              </div>
            ) : (
              <p>Contact acyncravers.lk for the bank account to pay into.</p>
            ))}
          {balance > 0 && <p>We will transfer this to the bank account in your shop application.</p>}
        </div>
      </Panel>

      {unrecorded.length > 0 && (
        <Panel title={`Cash to record (${unrecorded.length})`} note="Delivered orders where the cash isn't recorded yet.">
          <ul className="text-sm">
            {unrecorded.map((p) => (
              <li key={p.id}>
                <Link href={`/vendor/orders/${p.id}`} className="font-mono text-neon-cyan hover:underline">
                  {p.order.orderNumber}
                </Link>{" "}
                · {formatLkr(partTotalCents(p))}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <Panel title="Report">
        <PeriodForm period={period} />
        {report ? (
          <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
            {(
              [
                ["Orders delivered", String(report.orders)],
                ["Sales with delivery", formatLkr(report.dueCents)],
                ["Delivery fees", formatLkr(report.deliveryCents)],
                ["Cash you received", formatLkr(report.shopCashCents)],
                ["Cash acyncravers.lk received", formatLkr(report.platformCashCents)],
                ["Refunded to customers", formatLkr(report.refundsCents)],
                ["Commission", formatLkr(report.commissionCents)],
                ["acyncravers.lk coupons paid back to you", formatLkr(report.couponCreditCents)],
              ] as const
            ).map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="text-base font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">Nothing delivered yet.</p>
        )}
      </Panel>

      <Panel title="Ledger" note="+ is owed to you, − is owed to acyncravers.lk. Latest 50 entries.">
        <LedgerTable rows={rows} />
      </Panel>
    </div>
  );
}
