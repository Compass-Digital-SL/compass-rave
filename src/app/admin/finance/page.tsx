import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Panel, TextField } from "@/components/finance/field";
import { PeriodForm } from "@/components/finance/period-form";
import { ActionForm } from "@/components/ui/action-form";
import { requireRole } from "@/lib/auth/guards";
import { savePlatformSettings } from "@/lib/finance/actions";
import { parsePeriod } from "@/lib/finance/period";
import { STALE_SHIPMENT_DAYS, reconciliation, shopReport } from "@/lib/finance/reports";
import { COLLECTOR_LABEL, balanceText, bpsToPercent } from "@/lib/finance/rules";
import { getPlatformSettings } from "@/lib/finance/server";
import { formatOrderDate, partTotalCents } from "@/lib/orders/rules";
import { requestNow } from "@/lib/storefront/queries";
import { formatLkr } from "@/lib/subscriptions/rules";

export const metadata: Metadata = { title: "Finance" };

export default function AdminFinancePage({ searchParams }: PageProps<"/admin/finance">) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-heading text-3xl font-bold tracking-tight">Finance</h1>
      <p className="mt-2 text-sm text-muted-foreground">Cash-on-delivery orders: who holds the money, commission, and what is owed.</p>
      <Suspense fallback={<p className="mt-8 text-muted-foreground">Loading…</p>}>
        <Finance searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function OrderLink({ number }: { number: string }) {
  return (
    <Link href={`/admin/orders/${number}`} className="font-mono text-neon-cyan hover:underline">
      {number}
    </Link>
  );
}

async function Finance({ searchParams }: Pick<PageProps<"/admin/finance">, "searchParams">) {
  await requireRole(["ADMIN"], "/admin/finance");
  const [{ from, to }, now] = await Promise.all([searchParams, requestNow()]);
  const period = parsePeriod(from, to, now);
  const [settings, shops, check] = await Promise.all([getPlatformSettings(), shopReport(period), reconciliation(now)]);
  const sum = (key: "dueCents" | "shopCashCents" | "platformCashCents" | "uncollectedCents" | "refundsCents" | "commissionCents" | "couponCreditCents") =>
    shops.reduce((s, r) => s + r[key], 0);
  const owedToShops = shops.reduce((s, r) => s + Math.max(0, r.balanceCents), 0);
  const owedByShops = shops.reduce((s, r) => s + Math.max(0, -r.balanceCents), 0);
  const query = `from=${period.fromDay}&to=${period.toDay}`;
  const issues = check.uncollectedCount + check.short.length + check.stale.length + check.cardRefunds.length + check.mismatches.length;

  const now_ = [
    ["Shops owe acyncravers.lk", owedByShops],
    ["acyncravers.lk owes shops", owedToShops],
  ] as const;
  const inPeriod = [
    ["Sales delivered", sum("dueCents")],
    ["Cash received by shops", sum("shopCashCents")],
    ["Cash received by acyncravers.lk", sum("platformCashCents")],
    ["Not collected / not recorded", sum("uncollectedCents")],
    ["Refunded to customers", sum("refundsCents")],
    ["Commission earned", sum("commissionCents")],
    ["Platform coupons paid back to shops", sum("couponCreditCents")],
  ] as const;

  return (
    <div className="mt-8 flex flex-col gap-8">
      <dl className="grid gap-4 sm:grid-cols-2">
        {now_.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-border bg-card p-4">
            <dt className="text-sm text-muted-foreground">{label} (now)</dt>
            <dd className="mt-1 font-heading text-2xl font-bold tabular-nums">{formatLkr(value)}</dd>
          </div>
        ))}
      </dl>

      <Panel title={`To check (${issues})`} note="Orders where the money still has to be chased, or where records don't match.">
        <div className="flex flex-col gap-5 text-sm">
          {issues === 0 && <p className="text-primary">Everything matches.</p>}
          {check.mismatches.length > 0 && (
            <div role="alert">
              <h3 className="font-medium text-destructive">Records that don&apos;t match ({check.mismatches.length})</h3>
              <ul className="mt-1">
                {check.mismatches.map((m) => (
                  <li key={m.orderNumber + m.problem}>
                    <OrderLink number={m.orderNumber} /> — {m.problem}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {check.uncollected.length > 0 && (
            <div>
              <h3 className="font-medium">Delivered, cash not recorded ({check.uncollectedCount})</h3>
              <ul className="mt-1">
                {check.uncollected.map((p) => (
                  <li key={p.id}>
                    <OrderLink number={p.order.orderNumber} /> · {p.vendor.shopName} · {formatLkr(partTotalCents(p))} ·{" "}
                    <span className="text-muted-foreground">
                      {p.codCollector ? COLLECTOR_LABEL[p.codCollector] : "collector not set"}
                      {p.deliveredAt && ` · delivered ${formatOrderDate(p.deliveredAt)}`}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {check.short.length > 0 && (
            <div>
              <h3 className="font-medium">Less cash than the order total ({check.short.length})</h3>
              <ul className="mt-1">
                {check.short.map((p) => (
                  <li key={p.id}>
                    <OrderLink number={p.order.orderNumber} /> · {p.vendor.shopName} · {formatLkr(p.codCollectedCents ?? 0)} of {formatLkr(partTotalCents(p))}
                    {p.codNote && <span className="text-muted-foreground"> · {p.codNote}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {check.stale.length > 0 && (
            <div>
              <h3 className="font-medium">
                Shipped more than {STALE_SHIPMENT_DAYS} days ago, not delivered ({check.stale.length})
              </h3>
              <ul className="mt-1">
                {check.stale.map((p) => (
                  <li key={p.id}>
                    <OrderLink number={p.order.orderNumber} /> · {p.vendor.shopName}
                    {p.shippedAt && <span className="text-muted-foreground"> · shipped {formatOrderDate(p.shippedAt)}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {check.cardRefunds.length > 0 && (
            <div>
              <h3 className="font-medium">Paid by card with a cancelled part: refund by hand in PayHere ({check.cardRefunds.length})</h3>
              <ul className="mt-1">
                {check.cardRefunds.map((o) => (
                  <li key={o.id}>
                    <OrderLink number={o.orderNumber} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </Panel>

      <Panel title="Report" note="Sales count on the day they were delivered; refunds, commission and payments on the day they were recorded.">
        <PeriodForm period={period} />
        <dl className="mt-5 grid grid-cols-2 gap-4 text-sm lg:grid-cols-3">
          {inPeriod.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-base font-medium tabular-nums">{formatLkr(value)}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-4xl text-left text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                {["Shop", "Orders", "Sales", "of which delivery", "Cash at shop", "Cash at platform", "Not collected", "Refunds", "Commission", "Platform coupons", "Balance now"].map((h) => (
                  <th key={h} scope="col" className="py-2 pr-4 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shops.map((r) => (
                <tr key={r.vendorId}>
                  <th scope="row" className="py-2 pr-4 font-normal">
                    <Link href={`/admin/finance/${r.vendorId}`} className="text-neon-cyan hover:underline">
                      {r.shopName}
                    </Link>
                  </th>
                  <td className="pr-4 tabular-nums">{r.orders}</td>
                  {[r.dueCents, r.deliveryCents, r.shopCashCents, r.platformCashCents, r.uncollectedCents, r.refundsCents, r.commissionCents, r.couponCreditCents].map((v, i) => (
                    <td key={i} className="pr-4 tabular-nums">
                      {formatLkr(v)}
                    </td>
                  ))}
                  <td className="tabular-nums">{balanceText(r.balanceCents, formatLkr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {shops.length === 0 && <p className="py-3 text-sm text-muted-foreground">Nothing delivered or recorded yet.</p>}
        </div>
        <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <a href={`/admin/finance/export?report=orders&${query}`} className="text-neon-cyan hover:underline">
            Download orders (CSV)
          </a>
          <a href={`/admin/finance/export?report=ledger&${query}`} className="text-neon-cyan hover:underline">
            Download ledger (CSV)
          </a>
        </p>
      </Panel>

      <Panel title="Marketplace settings" note="A new commission rate applies to new orders only. Existing orders keep the rate they were placed with.">
        <ActionForm action={savePlatformSettings} submit="Save settings" success="Saved." className="max-w-sm" confirm="Change the marketplace settings for new orders?">
          <TextField id="commission" name="commission" label="Commission on items (%)" inputMode="decimal" required defaultValue={bpsToPercent(settings.commissionBps)} hint="On items after coupons, for delivered orders. Never on delivery fees. A shop can have its own rate." />
          <TextField id="returnWindowDays" name="returnWindowDays" label="Days a customer can ask for a return" type="number" min={0} max={60} required defaultValue={settings.returnWindowDays} />
        </ActionForm>
      </Panel>
    </div>
  );
}
