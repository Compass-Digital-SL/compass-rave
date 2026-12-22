import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ReturnList, returnListSelect } from "@/components/returns/return-list";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { parsePage } from "@/lib/orders/rules";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Returns" };

type Props = PageProps<"/vendor/returns">;
const PAGE_SIZE = 30;

export default function VendorReturnsPage({ searchParams }: Props) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16">
      <Link href="/vendor" className="text-sm text-neon-cyan hover:underline">
        ← Dashboard
      </Link>
      <h1 className="mt-4 font-heading text-3xl font-bold tracking-tight">Returns and refunds</h1>
      <Suspense fallback={<p className="mt-8 text-muted-foreground">Loading…</p>}>
        <Returns searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Returns({ searchParams }: Pick<Props, "searchParams">) {
  const user = await requireRole(["VENDOR"], "/vendor/returns");
  const sp = await searchParams;
  const all = sp.show === "all";
  const page = parsePage(sp.page);
  const open = { status: { in: ["REQUESTED" as const, "APPROVED" as const, "RECEIVED" as const] } };
  const rows = await db.returnRequest.findMany({
    where: { vendorOrder: { vendor: { userId: user.id } }, ...(all ? {} : open) },
    orderBy: { createdAt: all ? "desc" : "asc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1,
    select: returnListSelect,
  });
  const href = (show: boolean, p = 1) => `?${new URLSearchParams({ ...(show && { show: "all" }), ...(p > 1 && { page: String(p) }) })}`;
  return (
    <>
      <nav aria-label="Filter" className="mt-6 flex gap-2 text-sm">
        {[false, true].map((show) => (
          <Link
            key={String(show)}
            href={href(show)}
            aria-current={show === all ? "page" : undefined}
            className={cn("rounded-full border border-border px-3 py-1 text-muted-foreground hover:text-neon-cyan", show === all && "border-primary text-foreground")}
          >
            {show ? "All" : "To do"}
          </Link>
        ))}
      </nav>
      <ReturnList rows={rows.slice(0, PAGE_SIZE)} base="/vendor/returns" />
      <p className="mt-4 flex gap-6 text-sm">
        {page > 1 && (
          <Link href={href(all, page - 1)} className="text-neon-cyan hover:underline">
            ← Previous
          </Link>
        )}
        {rows.length > PAGE_SIZE && (
          <Link href={href(all, page + 1)} className="text-neon-cyan hover:underline">
            Next →
          </Link>
        )}
      </p>
    </>
  );
}
