import { describe, expect, it } from "vitest";
import { lkr, toCsv } from "./csv";
import { parsePeriod } from "./period";
import { codCashState, codPaymentStatus, commissionOn, commissionReversal, platformHeldCents, settlementError } from "./rules";
import { settingsSchema, settlementSchema } from "./schemas";

describe("commission", () => {
  it("rounds to the cent", () => {
    expect(commissionOn(1000_00, 750)).toBe(75_00);
    expect(commissionOn(333, 1000)).toBe(33);
    expect(commissionOn(335, 1000)).toBe(34);
    expect(commissionOn(-5, 1000)).toBe(0);
  });
  it("gives back exactly what was charged once everything is refunded, in any steps", () => {
    const base = 999_97;
    const bps = 733;
    let refunded = 0;
    let reversed = 0;
    for (const step of [111_11, 333_33, 1, base - 444_45]) {
      refunded += step;
      reversed += commissionReversal({ baseCents: base, bps, refundedItemsCents: refunded, alreadyReversedCents: reversed });
    }
    expect(reversed).toBe(commissionOn(base, bps));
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
