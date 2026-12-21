// Creates the three clearly-labelled DEMO showcase shops (owner-run, owner approval needed for any hosted DB).
//
//   npx tsx scripts/create-demo-shops.ts                                   # dry run: shows the target DB and the plan
//   npx tsx scripts/create-demo-shops.ts --apply --confirm-db <host>/<db>  # writes, only if <host>/<db> matches DATABASE_URL
//   add --add-categories to also create the missing top-level categories the demo products use.
//
// What a demo shop is (no verification is faked):
// - a VENDOR user with an unroutable `@demo.acyncravers.invalid` email and no password (nobody can sign in as it);
// - a Vendor row APPROVED with `isDemo = true`, "(Demo)" in the shop name and a description that says it is a
//   showcase shop; no NIC/BR number, no documents, no bank details;
// - NO subscription and NO payment record: `isDemo` shops are public without one (visibleVendorWhere) and their
//   products can never be ordered (purchasableProductWhere in checkout);
// - an AdminAuditLog row per change (actor "script:create-demo-shops").
// Idempotent: an existing shop slug, user email or category is reported and left untouched. A shop created by an
// earlier version of this script (same slug + demo email, not yet `isDemo`) is converted: `isDemo` set and its
// payment-less subscriptions CANCELLED (subscriptions with a payment are never touched).
import "dotenv/config";
import { parseArgs } from "node:util";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const ACTOR = "script:create-demo-shops";
const DEMO_NOTE =
  "Demo shop: a showcase created by the Async Ravers team to demonstrate the marketplace. It is not an independent or verified seller and does not fulfil orders.";

const DEMO_SHOPS = [
  {
    slug: "technova-gadgets",
    shopName: "TechNova Gadgets (Demo)",
    email: "technova@demo.acyncravers.invalid",
    description: `Everyday tech for work, study and play: earbuds, speakers, smart watches, desk gear and creator accessories. ${DEMO_NOTE}`,
  },
  {
    slug: "urban-style-lk",
    shopName: "Urban Style LK (Demo)",
    email: "urbanstyle@demo.acyncravers.invalid",
    description: `Casual fashion and accessories for Sri Lankan city life: tees, hoodies, shirts, bags, sneakers and watches. ${DEMO_NOTE}`,
  },
  {
    slug: "homenest-living",
    shopName: "HomeNest Living (Demo)",
    email: "homenest@demo.acyncravers.invalid",
    description: `Simple, good-looking pieces for the home: lamps, mugs, cushions, clocks, bedding and kitchen storage. ${DEMO_NOTE}`,
  },
] as const;

const DEMO_CATEGORIES = [
  { name: "Electronics & Gadgets", slug: "electronics-gadgets" },
  { name: "Fashion & Apparel", slug: "fashion-apparel" },
  { name: "Home & Living", slug: "home-living" },
] as const;


function dbLabel(url: string | undefined): string {
  if (!url) throw new Error("DATABASE_URL is not set.");
  const u = new URL(url);
  return `${u.hostname}${u.pathname}`;
}

async function main() {
  const { values } = parseArgs({
    options: {
      apply: { type: "boolean", default: false },
      "confirm-db": { type: "string" },
      "add-categories": { type: "boolean", default: false },
    },
  });
  const target = dbLabel(process.env.DATABASE_URL);
  console.log(`Target database: ${target}`);
  if (values.apply && values["confirm-db"] !== target) {
    throw new Error(`Refusing to write: pass --confirm-db ${target} to confirm this is the intended database.`);
  }
  const apply = values.apply ?? false;

  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    if (values["add-categories"]) {
      const maxSort = (await db.category.aggregate({ _max: { sortOrder: true } }))._max.sortOrder ?? 0;
      let n = 0;
      for (const c of DEMO_CATEGORIES) {
        const existing = await db.category.findUnique({ where: { slug: c.slug } });
        if (existing) { console.log(`category exists  ${existing.name}`); continue; }
        n++;
        if (!apply) { console.log(`would add category ${c.name} (/${c.slug})`); continue; }
        await db.$transaction(async (tx) => {
          const cat = await tx.category.create({ data: { name: c.name, slug: c.slug, sortOrder: maxSort + n } });
          await tx.adminAuditLog.create({
            data: { actorEmail: ACTOR, action: "category.create", targetType: "Category", targetId: cat.id, note: "Demo shops" },
          });
        });
        console.log(`added category   ${c.name}`);
      }
    }

    const now = new Date();
    for (const s of DEMO_SHOPS) {
      const bySlug = await db.vendor.findUnique({
        where: { slug: s.slug },
        select: {
          id: true,
          shopName: true,
          status: true,
          isDemo: true,
          user: { select: { email: true } },
          subscriptions: { select: { id: true, status: true, _count: { select: { payments: true } } } },
        },
      });
      const byEmail = await db.user.findUnique({ where: { email: s.email }, select: { id: true } });
      if (bySlug && !bySlug.isDemo && bySlug.user.email === s.email) {
        // Made by the earlier version of this script: convert, never touching paid subscriptions.
        const unpaid = bySlug.subscriptions.filter((x) => x._count.payments === 0 && x.status !== "CANCELLED");
        if (!apply) {
          console.log(`would convert    ${s.shopName}: set isDemo, cancel ${unpaid.length} payment-less subscription(s)`);
          continue;
        }
        await db.$transaction(async (tx) => {
          await tx.vendor.update({ where: { id: bySlug.id }, data: { isDemo: true } });
          if (unpaid.length) await tx.subscription.updateMany({ where: { id: { in: unpaid.map((x) => x.id) } }, data: { status: "CANCELLED" } });
          await tx.adminAuditLog.create({
            data: { actorEmail: ACTOR, action: "vendor.demo_convert", targetType: "Vendor", targetId: bySlug.id, note: `isDemo set; ${unpaid.length} payment-less subscription(s) cancelled` },
          });
        });
        console.log(`converted        ${s.shopName}`);
        continue;
      }
      if (bySlug || byEmail) {
        console.log(`skip             ${s.shopName}: ${bySlug ? `slug taken by "${bySlug.shopName}" (${bySlug.status})` : "demo user already exists"}`);
        continue;
      }
      if (!apply) {
        console.log(`would create     ${s.shopName} -> /shop/${s.slug} · ${s.email} · APPROVED · isDemo · no subscription`);
        continue;
      }
      await db.$transaction(async (tx) => {
        const user = await tx.user.create({ data: { name: s.shopName, email: s.email, role: "VENDOR" } });
        const vendor = await tx.vendor.create({
          data: { userId: user.id, shopName: s.shopName, slug: s.slug, description: s.description, status: "APPROVED", approvedAt: now, isDemo: true },
        });
        await tx.adminAuditLog.create({
          data: { actorEmail: ACTOR, action: "vendor.demo_create", targetType: "Vendor", targetId: vendor.id, note: "Demo showcase shop (isDemo); no documents, subscription or payment" },
        });
      });
      console.log(`created          ${s.shopName} -> /shop/${s.slug}`);
    }
    if (!apply) console.log("\nDry run: nothing written.");
  } finally {
    await db.$disconnect();
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
