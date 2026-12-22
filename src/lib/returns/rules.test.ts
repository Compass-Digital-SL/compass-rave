import { describe, expect, it } from "vitest";
import { canRequestReturn, claimedUnits, returnLinesError, returnSteps, returnTypeFor, returnValueCents } from "./rules";

const items = [
  { id: "a", quantity: 3, unitPriceCents: 333_33 },
  { id: "b", quantity: 1, unitPriceCents: 500_00 },
];

describe("canRequestReturn", () => {
  const deliveredAt = new Date("2026-12-01T00:00:00Z");
  const part = { status: "DELIVERED", deliveredAt, paymentMethod: "COD" };
  it("is open for the return window after delivery, COD only", () => {
    expect(canRequestReturn(part, 7, new Date("2026-12-08T00:00:00Z"))).toBe(true);
    expect(canRequestReturn(part, 7, new Date("2026-12-08T00:00:01Z"))).toBe(false);
    expect(canRequestReturn({ ...part, status: "SHIPPED" }, 7, deliveredAt)).toBe(false);
    expect(canRequestReturn({ ...part, paymentMethod: "PAYHERE" }, 7, deliveredAt)).toBe(false);
  });
});

describe("return value and limits", () => {
  it("adds up to exactly what was paid, however the units are split", () => {
    const discount = 100_01;
    const whole = returnValueCents(items, discount, new Map(), [{ orderItemId: "a", quantity: 3 }, { orderItemId: "b", quantity: 1 }]);
    expect(whole).toBe(999_99 + 500_00 - discount);
    let sum = returnValueCents(items, discount, new Map(), [{ orderItemId: "b", quantity: 1 }]);
    for (let n = 0; n < 3; n++) sum += returnValueCents(items, discount, new Map([["a", n]]), [{ orderItemId: "a", quantity: 1 }]);
    expect(sum).toBe(whole);
  });
  it("counts active requests only, and refuses more than is left", () => {
    const claimed = claimedUnits([
      { status: "REFUNDED", items: [{ orderItemId: "a", quantity: 1 }] },
      { status: "REJECTED", items: [{ orderItemId: "a", quantity: 2 }] },
      { status: "CANCELLED", items: [{ orderItemId: "b", quantity: 1 }] },
    ]);
    expect([...claimed]).toEqual([["a", 1]]);
    expect(returnLinesError(items, claimed, [{ orderItemId: "a", quantity: 2 }])).toBeNull();
    expect(returnLinesError(items, claimed, [{ orderItemId: "a", quantity: 3 }])).toMatch(/more than is left/);
    expect(returnLinesError(items, claimed, [{ orderItemId: "zzz", quantity: 1 }])).toMatch(/isn't part/);
    expect(returnLinesError(items, claimed, [{ orderItemId: "a", quantity: 1 }, { orderItemId: "a", quantity: 1 }])).toMatch(/once/);
  });
});

describe("returnSteps", () => {
  it("needs the items back before a return is refunded; a missing item is refunded directly", () => {
    expect(returnSteps({ status: "APPROVED", type: "RETURN" }, "VENDOR")).toEqual(["RECEIVE"]);
    expect(returnSteps({ status: "APPROVED", type: returnTypeFor("MISSING_ITEM") }, "VENDOR")).toEqual(["REFUND"]);
  });
  it("lets only an admin overturn a rejection, and nobody reopen a refund", () => {
    expect(returnSteps({ status: "REJECTED", type: "RETURN" }, "VENDOR")).toEqual([]);
    expect(returnSteps({ status: "REJECTED", type: "RETURN" }, "ADMIN")).toEqual(["APPROVE"]);
    expect(returnSteps({ status: "REFUNDED", type: "RETURN" }, "ADMIN")).toEqual([]);
  });
});
