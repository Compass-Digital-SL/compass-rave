import { describe, expect, it } from "vitest";
import { clientIp, rateKey } from "./rules";

const ip = (value?: string) => clientIp(new Headers(value === undefined ? {} : { "x-forwarded-for": value }));

describe("clientIp", () => {
  it("uses the first hop and copes with a missing header", () => {
    expect(ip("203.0.113.7, 10.0.0.1")).toBe("203.0.113.7");
    expect(ip("::ffff:203.0.113.7")).toBe("203.0.113.7");
    expect(ip()).toBeNull();
    expect(ip("")).toBeNull();
    expect(ip("x".repeat(60))).toBeNull();
  });

  it("groups IPv6 visitors by /64, however the address is written", () => {
    const network = "2402:4000:12:34::/64";
    expect(ip("2402:4000:0012:0034:aaaa:bbbb:cccc:dddd")).toBe(network);
    expect(ip("2402:4000:12:34::1")).toBe(network);
    expect(ip("2402:4000:12:35::1")).not.toBe(network);
    expect(ip("::1")).toBe("0:0:0:0::/64");
  });
});

describe("rateKey", () => {
  it("hides the email, and separates rules, people and secrets", () => {
    const key = rateKey("signInEmail", "a@x.lk", "s");
    expect(key).toMatch(/^signInEmail:[\w-]{43}$/);
    expect(key).not.toContain("a@x.lk");
    expect(rateKey("signInEmail", "b@x.lk", "s")).not.toBe(key);
    expect(rateKey("signInEmail", "a@x.lk", "t")).not.toBe(key);
    expect(rateKey("signInIp", "a", "s").split(":")[1]).not.toBe(rateKey("signUpIp", "a", "s").split(":")[1]);
  });
});
