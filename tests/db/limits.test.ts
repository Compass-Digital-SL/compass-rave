import { beforeEach, describe, expect, it, vi } from "vitest";

/** Attempt limits and the guest cash-order cap (T-25, T-26) on a real Postgres database, with parallel requests. */
vi.mock("server-only", () => ({}));

const { db } = await import("@/lib/db");
const { RATE_LIMITS } = await import("@/lib/rate-limit/rules");
const { clearAttempts, purgeRateLimits, takeAttempt } = await import("@/lib/rate-limit/server");
const { GuestLimitError, placeCodOrder } = await import("@/lib/checkout/server");

const EMAIL = "a@example.com";
const now = new Date("2026-12-22T10:00:00Z");
const later = (ms: number) => new Date(now.getTime() + ms);
const tryEmail = async (at = now, email = EMAIL) => (await takeAttempt([["signInEmail", email]], at)).allowed;

beforeEach(async () => {
  const tables = await db.$queryRaw<{ tablename: string }[]>`SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await db.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.tablename}"`).join(", ")} CASCADE`);
});

describe("takeAttempt", () => {
  it("refuses the 6th try, keeps others apart, and allows it again after the window", async () => {
    for (let i = 0; i < 5; i++) expect(await tryEmail()).toBe(true);
    expect(await tryEmail(later(60_000))).toBe(false);
    expect(await tryEmail(now, "b@example.com")).toBe(true);
    // Refused tries don't push the end of the window back.
    expect(await tryEmail(later(RATE_LIMITS.signInEmail.windowMs - 1))).toBe(false);
    expect(await tryEmail(later(RATE_LIMITS.signInEmail.windowMs))).toBe(true);
    const row = await db.rateLimit.findFirstOrThrow({ where: { count: 1 }, orderBy: { expiresAt: "desc" } });
    expect(row.expiresAt).toEqual(later(2 * RATE_LIMITS.signInEmail.windowMs));
  });

  it("lets exactly 5 of 20 parallel tries through", async () => {
    const results = await Promise.all(Array.from({ length: 20 }, () => tryEmail()));
    expect(results.filter(Boolean)).toHaveLength(5);
  });

  it("gives back, clears and purges", async () => {
    for (let i = 0; i < 12; i++) {
      const attempt = await takeAttempt([["signInEmail", EMAIL], ["signInIp", null]], now);
      expect(attempt.allowed).toBe(true);
      await attempt.giveBack();
    }
    for (let i = 0; i < 6; i++) await tryEmail();
    await clearAttempts("signInEmail", EMAIL);
    expect(await tryEmail()).toBe(true);
    await purgeRateLimits(later(1000));
    expect(await db.rateLimit.count()).toBe(1);
    await purgeRateLimits(later(RATE_LIMITS.signInEmail.windowMs));
    expect(await db.rateLimit.count()).toBe(0);
  });

  it("allows the attempt when the counter table can't be used", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await db.$executeRaw`ALTER TABLE "RateLimit" RENAME TO "RateLimitAway"`;
    try {
      expect(await tryEmail()).toBe(true);
      expect(log).toHaveBeenCalled();
    } finally {
      await db.$executeRaw`ALTER TABLE "RateLimitAway" RENAME TO "RateLimit"`;
      log.mockRestore();
    }
  });
});

describe("open guest cash orders per phone", () => {
  let variantId: string;
  let couponId: string;
  const contact = { fullName: "Nimal", phone: "+94771234567", email: "n@example.com", line1: "12 Galle Rd", city: "Colombo", district: "Colombo" as const };
  const order = (patch: { phone?: string; customerId?: string } = {}) =>
    placeCodOrder({
      items: [{ variantId, quantity: 1 }],
      contact: { ...contact, phone: patch.phone ?? contact.phone },
      customerId: patch.customerId ?? null,
      now: new Date(),
      couponCode: "GLOW10",
    });
  const stock = async () => (await db.productVariant.findUniqueOrThrow({ where: { id: variantId } })).stock;

  beforeEach(async () => {
    const owner = await db.user.create({ data: { email: "shop@example.com", role: "VENDOR" } });
    const plan = await db.plan.create({ data: { name: "Test", slug: "test", priceCents: 1000_00, maxProducts: 100 } });
    const category = await db.category.create({ data: { name: "Test", slug: "test" } });
    const vendor = await db.vendor.create({
      data: {
        userId: owner.id, shopName: "Shop", slug: "shop", nicNumber: "901234567V", bankName: "Bank", bankBranch: "Colombo",
        bankAccountName: "Shop", bankAccountNumber: "1", status: "APPROVED", deliveryFeeCents: 0,
        subscriptions: { create: { planId: plan.id, method: "BANK", status: "ACTIVE", currentPeriodEnd: new Date(Date.now() + 30 * 864e5) } },
        products: { create: { name: "Item", slug: "item", priceCents: 1000_00, status: "ACTIVE", categoryId: category.id, variants: { create: { stock: 50 } } } },
      },
      select: { products: { select: { variants: { select: { id: true } } } } },
    });
    variantId = vendor.products[0].variants[0].id;
    couponId = (await db.coupon.create({ data: { code: "GLOW10", type: "PERCENT", value: 10 } })).id;
  });

  it("refuses the 4th without taking stock or a coupon use, even when sent together", async () => {
    const results = await Promise.allSettled(Array.from({ length: 8 }, () => order()));
    const refused = results.filter((r) => r.status === "rejected");
    expect(refused).toHaveLength(5);
    for (const r of refused) expect(r.reason).toBeInstanceOf(GuestLimitError);
    expect(await db.order.count()).toBe(3);
    expect(await stock()).toBe(47);
    expect((await db.coupon.findUniqueOrThrow({ where: { id: couponId } })).usedCount).toBe(3);
  });

  it("frees a place once an order is delivered or cancelled; other phones and accounts are separate", async () => {
    for (let i = 0; i < 3; i++) await order();
    await expect(order()).rejects.toBeInstanceOf(GuestLimitError);
    await order({ phone: "+94711111111" });
    const customer = await db.user.create({ data: { email: "c@example.com" } });
    await order({ customerId: customer.id });
    for (const status of ["DELIVERED", "CANCELLED"] as const) {
      const open = await db.vendorOrder.findFirstOrThrow({ where: { status: "PENDING", order: { guestPhone: contact.phone } } });
      await db.vendorOrder.update({ where: { id: open.id }, data: { status } });
      await order();
      await expect(order()).rejects.toBeInstanceOf(GuestLimitError);
    }
  });
});
