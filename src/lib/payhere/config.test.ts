import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { LIVE_CARD_PAYMENTS_APPROVED, getCardCheckoutConfig, getPayhereConfig } = await import("./config");

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("PAYHERE_MERCHANT_ID", "1");
  vi.stubEnv("PAYHERE_MERCHANT_SECRET", "s");
  vi.stubEnv("PAYHERE_MODE", "");
  vi.stubEnv("PAYHERE_SANDBOX_CHECKOUT", "true");
  vi.stubEnv("VERCEL_ENV", "");
});

describe("getCardCheckoutConfig (COD-first launch)", () => {
  it("never starts a live card payment, whatever the environment says", () => {
    vi.stubEnv("PAYHERE_MODE", "live");
    expect(LIVE_CARD_PAYMENTS_APPROVED).toBe(false);
    expect(getCardCheckoutConfig()).toBeNull();
    // Notifications and auto-renew cancellation still work for payments made earlier.
    expect(getPayhereConfig()?.mode).toBe("live");
  });

  it("allows the sandbox only when asked for, and never on the production site", () => {
    expect(getCardCheckoutConfig()?.mode).toBe("sandbox");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(getCardCheckoutConfig()).toBeNull();
    vi.stubEnv("VERCEL_ENV", "");
    vi.stubEnv("PAYHERE_SANDBOX_CHECKOUT", "false");
    expect(getCardCheckoutConfig()).toBeNull();
  });
});
