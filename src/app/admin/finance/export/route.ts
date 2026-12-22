import { requireRole } from "@/lib/auth/guards";
import { lkr, toCsv } from "@/lib/finance/csv";
import { parsePeriod } from "@/lib/finance/period";
import { ledgerExportRows, orderExportRows } from "@/lib/finance/reports";
import { LEDGER_LABEL } from "@/lib/finance/rules";
import { formatOrderDate } from "@/lib/orders/rules";

/** CSV download for accounting: `?report=orders|ledger&from=YYYY-MM-DD&to=YYYY-MM-DD` (admins only). */
export async function GET(request: Request) {
  await requireRole(["ADMIN"], "/admin/finance");
  const params = new URL(request.url).searchParams;
  const period = parsePeriod(params.get("from"), params.get("to"), new Date());
  const report = params.get("report") === "ledger" ? "ledger" : "orders";
  const csv =
    report === "ledger"
      ? toCsv(
          ["Date", "Shop", "Type", "Order", "Amount LKR (+ owed to shop)", "Reference", "Note", "Recorded by"],
          (await ledgerExportRows(period)).map((e) => [
            formatOrderDate(e.createdAt),
            e.vendor.shopName,
            LEDGER_LABEL[e.type],
            e.vendorOrder?.order.orderNumber,
            lkr(e.amountCents),
            e.reference,
            e.note,
            e.createdByEmail,
          ]),
        )
      : toCsv(
          ["Delivered", "Order", "Shop", "Items LKR", "Coupon LKR", "of which paid by acyncravers.lk LKR", "Delivery LKR", "Customer owes LKR", "Cash collected by", "Cash received LKR", "Recorded by", "Commission %", "Commission LKR", "Refunded LKR", "Note"],
          (await orderExportRows(period)).map((r) => [
            r.deliveredAt && formatOrderDate(r.deliveredAt),
            r.order.orderNumber,
            r.vendor.shopName,
            lkr(r.subtotalCents),
            lkr(r.discountCents),
            lkr(r.platformDiscountCents),
            lkr(r.shippingCents),
            lkr(r.dueCents),
            r.codCollector,
            lkr(r.codCollectedCents),
            r.codRecordedBy,
            r.commissionBps === null ? null : r.commissionBps / 100,
            lkr(r.commissionCents),
            lkr(r.refundedCents),
            r.codNote,
          ]),
        );
  return new Response(`\uFEFF${csv}`, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${report}-${period.fromDay}-to-${period.toDay}.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
