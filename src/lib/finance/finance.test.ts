import { describe, expect, it } from "vitest";
import { lkr, toCsv } from "./csv";
import { parsePeriod } from "./period";
import { DEFAULT_SETTINGS, codCashState, codPaymentStatus, commissionOn, platformHeldCents, refundEffects, settlementError } from "./rules";
import { settingsSchema, settlementSchema } from "./schemas";

describe("commission", () => {
  it("rounds to the cent", () => {
    expect(commissionOn(1000_00, 750)).toBe(75_00);
    expect(commissionOn(333, 1000)).toBe(33);
    expect(commissionOn(335, 1000)).toBe(34);
    expect(commissionOn(-5, 1000)).toBe(0);
  });
  it("gives back exactly what was charged once everything is refunded, in any steps", () => {
    const part = { subtotalCents: 1099_97, discountCents: 100_00, platformDiscountCents: 100_00, commissionBps: 733, codCollectedCents: 1299_97 };
    const steps = [111_11, 333_33, 1, 999_97 - 444_45];
    const refunds = steps.map((c) => ({ itemsCents: c, approvedCents: c, grossCents: c }));
    const totals = steps.map((_, i) => refundEffects(part, refunds.slice(0, i + 1)));
    expect(totals.at(-1)).toEqual({ commissionCents: commissionOn(999_97, 733), couponCents: 100_00 });
    for (let i = 1; i < totals.length; i++) expect(totals[i].commissionCents).toBeGreaterThanOrEqual(totals[i - 1].commissionCents);
  });
  it("is 5% by default, and a partial refund gives back its share", () => {
    expect(DEFAULT_SETTINGS.commissionBps).toBe(500);
    const part = { subtotalCents: 1000_00, discountCents: 0, platformDiscountCents: 0, commissionBps: 500, codCollectedCents: 1300_00 };
    const refund = (approvedCents: number, itemsCents = 1000_00) => refundEffects(part, [{ itemsCents, approvedCents, grossCents: itemsCents }]);
    expect(refund(250_00).commissionCents).toBe(12_50);
    // The delivery fee on top of the items changes nothing.
    expect(refund(1300_00).commissionCents).toBe(50_00);
    // Paid short, and everything paid was refunded: no commission is left.
    expect(refundEffects({ ...part, codCollectedCents: 400_00 }, [{ itemsCents: 1000_00, approvedCents: 400_00, grossCents: 1000_00 }]).commissionCents).toBe(50_00);
  });
  it("takes platform coupon money back per returned item even when the coupon made the items free", () => {
    const part = { subtotalCents: 1000_00, discountCents: 1000_00, platformDiscountCents: 1000_00, commissionBps: 500, codCollectedCents: 300_00 };
    expect(refundEffects(part, [{ itemsCents: 0, approvedCents: 0, grossCents: 500_00 }])).toEqual({ commissionCents: 0, couponCents: 500_00 });
  });
});

describe("COD cash", () => {
  it("counts money as held by the platform only when the platform recorded receiving it", () => {
    expect(platformHeldCents({ codCollector: "PLATFORM", codCollectedCents: null })).toBe(0);
    expect(platformHeldCents({ codCollector: "PLATFORM", codCollectedCents: 500 })).toBe(500);
    expect(platformHeldCents({ codCollector: "VENDOR", codCollectedCents: 500 })).toBe(0);
    expect(platformHeldCents({ codCollector: "VENDOR_COURIER", codCollectedCents: 500 })).toBe(0);
  });
  it("says where the cash is", () => {
    const part = { status: "DELIVERED" as const, codCollector: "VENDOR_COURIER" as const, codCollectedCents: null, expectedCents: 500 };
    expect(codCashState(part).label).toMatch(/courier, not yet received/);
    expect(codCashState({ ...part, codCollectedCents: 400 }).tone).toBe("warn");
    expect(codCashState({ ...part, codCollectedCents: 500 }).tone).toBe("ok");
    expect(codCashState({ ...part, status: "SHIPPED" }).label).toMatch(/Not due/);
  });
});

describe("codPaymentStatus", () => {
  const paid = { status: "DELIVERED" as const, expectedCents: 100, codCollectedCents: 100, refundedCents: 0 };
  it.each([
    ["everything delivered and paid", [paid], "PAID"],
    ["a cancelled part doesn't block", [paid, { ...paid, status: "CANCELLED" as const, codCollectedCents: null }], "PAID"],
    ["a part still on its way", [paid, { ...paid, status: "SHIPPED" as const }], "PENDING"],
    ["cash not recorded", [paid, { ...paid, codCollectedCents: null }], "PENDING"],
    ["short cash", [{ ...paid, codCollectedCents: 99 }], "PENDING"],
    ["all cancelled", [{ ...paid, status: "CANCELLED" as const }], "PENDING"],
    ["partly refunded", [{ ...paid, refundedCents: 50 }], "PAID"],
    ["fully refunded", [{ ...paid, refundedCents: 100 }], "REFUNDED"],
  ])("%s", (_name, parts, expected) => expect(codPaymentStatus(parts)).toBe(expected));
});

describe("settlementError", () => {
  it("never pays out more than is owed, or takes more than is due", () => {
    expect(settlementError("PAYOUT", 100, 100)).toBeNull();
    expect(settlementError("PAYOUT", 101, 100)).toMatch(/more than/);
    expect(settlementError("PAYOUT", 1, -100)).toMatch(/Nothing is owed/);
    expect(settlementError("VENDOR_PAYMENT", 100, -100)).toBeNull();
    expect(settlementError("VENDOR_PAYMENT", 101, -100)).toMatch(/more than/);
    expect(settlementError("VENDOR_PAYMENT", 1, 0)).toMatch(/owes nothing/);
  });
});

describe("input", () => {
  it("reads a percentage as basis points and caps it", () => {
    expect(settingsSchema.parse({ commission: "7.25", returnWindowDays: "14" })).toEqual({ commission: 725, returnWindowDays: 14 });
    for (const commission of ["51", "-1", "abc", ""]) expect(settingsSchema.safeParse({ commission, returnWindowDays: "7" }).success).toBe(false);
  });
  it("needs a reference for every settlement", () => {
    const base = { vendorId: "cmvendor0000001", kind: "PAYOUT", amount: "100", reference: "BOC-1", note: "" };
    expect(settlementSchema.parse(base)).toMatchObject({ amount: 100_00, note: undefined });
    expect(settlementSchema.safeParse({ ...base, reference: " " }).success).toBe(false);
    expect(settlementSchema.safeParse({ ...base, amount: "0" }).success).toBe(false);
  });
});

describe("parsePeriod", () => {
  const now = new Date("2026-12-31T19:00:00Z"); // already 1 January in Sri Lanka
  it("defaults to this month in Sri Lanka time", () => {
    expect(parsePeriod(undefined, undefined, now)).toMatchObject({ fromDay: "2027-01-01", toDay: "2027-01-01" });
  });
  it("covers whole days, swaps reversed dates and ignores junk", () => {
    const p = parsePeriod("2026-12-10", "2026-12-01", now);
    expect(p.from.toISOString()).toBe("2026-11-30T18:30:00.000Z");
    expect(p.to.toISOString()).toBe("2026-12-10T18:30:00.000Z");
    expect(parsePeriod("2026-02-31", ["x"], now).fromDay).toBe("2027-01-01");
  });
});

describe("toCsv", () => {
  it("quotes, and stops spreadsheet formulas while keeping negative numbers", () => {
    expect(toCsv(["a", "b", "c"], [['=HYPERLINK("x")', "one, two", lkr(-150_50)]])).toBe(`a,b,c\r\n"'=HYPERLINK(""x"")","one, two",-150.5\r\n`);
  });
});
