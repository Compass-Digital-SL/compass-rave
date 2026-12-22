import { describe, expect, it } from "vitest";
import { deliveryText, quoteDelivery } from "./rules";
import { deliverySettingsSchema, parseDistrictRates } from "./schemas";

const shop = { deliveryFeeCents: 350_00, freeDeliveryOverCents: 5000_00, deliveryRates: [{ district: "Jaffna", feeCents: 600_00 }] };

describe("quoteDelivery", () => {
  it("uses the district fee, else the standard fee", () => {
    expect(quoteDelivery(shop, 1000_00, "Jaffna")).toEqual({ cents: 600_00, estimated: false });
    expect(quoteDelivery(shop, 1000_00, "Galle")).toEqual({ cents: 350_00, estimated: false });
  });
  it("is an estimate until the district is known, only when districts differ", () => {
    expect(quoteDelivery(shop, 1000_00, null)).toEqual({ cents: 350_00, estimated: true });
    expect(quoteDelivery({ ...shop, deliveryRates: [] }, 1000_00, null)?.estimated).toBe(false);
  });
  it("is free from the threshold on, in every district", () => {
    expect(quoteDelivery(shop, 4999_99, "Jaffna")?.cents).toBe(600_00);
    expect(quoteDelivery(shop, 5000_00, "Jaffna")).toEqual({ cents: 0, estimated: false });
  });
  it("has no quote for a shop without a fee; 0 is a real, free fee", () => {
    expect(quoteDelivery({ ...shop, deliveryFeeCents: null }, 1000_00, "Galle")).toBeNull();
    expect(quoteDelivery({ ...shop, deliveryFeeCents: 0 }, 1000_00, "Galle")).toEqual({ cents: 0, estimated: false });
  });
});

describe("deliveryText", () => {
  it("shows the fee before the cart", () => {
    expect(deliveryText(shop)).toMatch(/350\.00 – LKR 600\.00, by district\. Free from LKR 5,000\.00/);
    expect(deliveryText({ ...shop, deliveryFeeCents: 0, deliveryRates: [] })).toBe("Free delivery.");
    expect(deliveryText({ ...shop, deliveryFeeCents: null })).toMatch(/can't take orders/);
  });
});

describe("delivery settings input", () => {
  it("reads LKR amounts and an optional threshold", () => {
    expect(deliverySettingsSchema.parse({ fee: "1,250.50", freeOver: " " })).toEqual({ fee: 1250_50, freeOver: undefined });
    for (const fee of ["", "-1", "abc", "1.234", "99999"]) expect(deliverySettingsSchema.safeParse({ fee }).success).toBe(false);
  });
  it("keeps only filled districts and names the bad one", () => {
    expect(parseDistrictRates((d) => (d === "Jaffna" ? "0" : ""))).toEqual({ ok: true, rates: [{ district: "Jaffna", feeCents: 0 }] });
    expect(parseDistrictRates((d) => (d === "Galle" ? "x" : undefined))).toMatchObject({ ok: false, error: expect.stringMatching(/Galle/) });
  });
});
