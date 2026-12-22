import { beforeEach, describe, expect, it, vi } from "vitest";

/** Password reset links (T-27) on a real Postgres database. Only the email itself is replaced. */
vi.mock("server-only", () => ({}));
const sent: { email: string; token: string }[] = [];
vi.mock("@/lib/notifications/notify", () => ({ notifyPasswordReset: async (email: string, token: string) => void sent.push({ email, token }) }));

const { db } = await import("@/lib/db");
const { verifyPassword, hashPassword } = await import("@/lib/auth/password");
const { takeAttempt } = await import("@/lib/rate-limit/server");
const { isResetTokenValid, purgeResetTokens, resetPasswordWithToken, sendPasswordReset } = await import("@/lib/auth/password-reset");

const EMAIL = "a@example.com";
const now = new Date("2026-12-22T10:00:00Z");
const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
const user = () => db.user.findUniqueOrThrow({ where: { email: EMAIL } });
async function request(email = EMAIL) {
  await sendPasswordReset(email, now);
  return sent.at(-1)!.token;
}

beforeEach(async () => {
  await db.$executeRaw`TRUNCATE "User", "VerificationToken", "RateLimit" CASCADE`;
  sent.length = 0;
  await db.user.create({ data: { email: EMAIL, passwordHash: await hashPassword("old-password") } });
  await db.user.create({ data: { email: "b@example.com", passwordHash: "other" } });
});

describe("password reset", () => {
  it("does nothing for an unknown email and stores only a hash of the link", async () => {
    await sendPasswordReset("nobody@example.com", now);
    expect(sent).toHaveLength(0);
    const token = await request();
    const row = await db.verificationToken.findFirstOrThrow();
    expect(row.token).not.toContain(token);
    expect(row.expires).toEqual(later(30));
  });

  it("changes only that account's password, ends its sessions and lifts its sign-in limit", async () => {
    for (let i = 0; i < 6; i++) await takeAttempt([["signInEmail", EMAIL]], now);
    const token = await request();
    expect(await resetPasswordWithToken(token, "new-password", later(29))).toBe(EMAIL);
    const changed = await user();
    expect(await verifyPassword("new-password", changed.passwordHash!)).toBe(true);
    expect(await verifyPassword("old-password", changed.passwordHash!)).toBe(false);
    expect(changed.sessionVersion).toBe(1);
    expect(await db.user.findUniqueOrThrow({ where: { email: "b@example.com" } })).toMatchObject({ passwordHash: "other", sessionVersion: 0 });
    expect((await takeAttempt([["signInEmail", EMAIL]], now)).allowed).toBe(true);
  });

  it("refuses a used, expired, replaced or made-up link", async () => {
    const first = await request();
    const second = await request();
    expect(await isResetTokenValid(first, now)).toBe(false);
    expect(await resetPasswordWithToken(first, "x-password", now)).toBeNull();
    expect(await isResetTokenValid(second, later(30))).toBe(false);
    expect(await resetPasswordWithToken(second, "x-password", later(30))).toBeNull();
    for (const bad of ["", "x", "a".repeat(43)]) expect(await resetPasswordWithToken(bad, "x-password", now)).toBeNull();
    expect((await user()).sessionVersion).toBe(0);
    expect(await resetPasswordWithToken(second, "new-password", now)).toBe(EMAIL);
    expect(await resetPasswordWithToken(second, "x-password", now)).toBeNull();
  });

  it("lets only one of two simultaneous uses win", async () => {
    const token = await request();
    const results = await Promise.all(["one-password", "two-password"].map((p) => resetPasswordWithToken(token, p, now)));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect((await user()).sessionVersion).toBe(1);
  });

  it("purges only links that have expired", async () => {
    await request();
    await purgeResetTokens(later(29));
    expect(await db.verificationToken.count()).toBe(1);
    await purgeResetTokens(later(30));
    expect(await db.verificationToken.count()).toBe(0);
  });
});
