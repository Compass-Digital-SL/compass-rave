import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next-auth", () => {
  class AuthError extends Error {
    type = "AuthError";
  }
  class CredentialsSignin extends AuthError {
    type = "CredentialsSignin";
  }
  return { AuthError, CredentialsSignin };
});
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": "203.0.113.7" }) }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));
vi.mock("next/server", () => ({ after: vi.fn((task: () => unknown) => task()) }));
vi.mock("@/lib/notifications/notify", () => ({ notifyPasswordChanged: vi.fn() }));
vi.mock("./password-reset", () => ({ sendPasswordReset: vi.fn(), resetPasswordWithToken: vi.fn() }));
vi.mock("@/auth", () => ({ signIn: vi.fn(), signOut: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: vi.fn(), create: vi.fn() } } }));
vi.mock("./password", () => ({ hashPassword: vi.fn(async () => "hash"), verifyPassword: vi.fn() }));
vi.mock("@/lib/rate-limit/server", () => ({ takeAttempt: vi.fn(), clearAttempts: vi.fn() }));

const { CredentialsSignin } = await import("next-auth");
const { signIn } = await import("@/auth");
const { db } = await import("@/lib/db");
const { verifyPassword } = await import("./password");
const { takeAttempt, clearAttempts } = await import("@/lib/rate-limit/server");
const { TooManySignIns, authorizePassword } = await import("./credentials");
const { notifyPasswordChanged } = await import("@/lib/notifications/notify");
const { resetPasswordWithToken, sendPasswordReset } = await import("./password-reset");
const { requestPasswordReset, resetPassword, signInWithPassword, signUpWithPassword } = await import("./actions");

const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};
const request = { headers: new Headers({ "x-forwarded-for": "203.0.113.7" }) };
const giveBack = vi.fn(async () => {});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(takeAttempt).mockResolvedValue({ allowed: true, giveBack });
});

describe("authorizePassword", () => {
  const login = { email: " A@x.lk ", password: "right" };

  it("counts per address and per email, and forgets both on success", async () => {
    vi.mocked(db.user.findUnique).mockResolvedValue({ id: "u1", email: "a@x.lk", passwordHash: "h", role: "VENDOR", sessionVersion: 2 } as never);
    vi.mocked(verifyPassword).mockResolvedValue(true);
    expect(await authorizePassword(login, request)).toMatchObject({ id: "u1", role: "VENDOR", sessionVersion: 2 });
    expect(takeAttempt).toHaveBeenCalledWith([["signInIp", "203.0.113.7"], ["signInEmail", "a@x.lk"]]);
    expect(giveBack).toHaveBeenCalled();
    expect(clearAttempts).toHaveBeenCalledWith("signInEmail", "a@x.lk");
  });

  it("keeps the count for a wrong password and for an unknown email", async () => {
    vi.mocked(db.user.findUnique).mockResolvedValueOnce({ id: "u1", passwordHash: "h" } as never).mockResolvedValueOnce(null);
    vi.mocked(verifyPassword).mockResolvedValue(false);
    expect(await authorizePassword(login, request)).toBeNull();
    expect(await authorizePassword(login, request)).toBeNull();
    expect(giveBack).not.toHaveBeenCalled();
    expect(clearAttempts).not.toHaveBeenCalled();
  });

  it("refuses before looking at the account once over the limit", async () => {
    vi.mocked(takeAttempt).mockResolvedValue({ allowed: false, giveBack });
    await expect(authorizePassword(login, request)).rejects.toBeInstanceOf(TooManySignIns);
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });
});

describe("sign-in and sign-up forms", () => {
  it("tells a limited visitor to wait, and others only that the details are wrong", async () => {
    vi.mocked(signIn).mockRejectedValueOnce(new TooManySignIns()).mockRejectedValueOnce(new CredentialsSignin());
    const fields = form({ email: "a@x.lk", password: "x" });
    expect((await signInWithPassword(undefined, fields))?.error).toMatch(/Too many attempts/);
    expect((await signInWithPassword(undefined, fields))?.error).toBe("Invalid email or password.");
  });

  it("limits new accounts per address before checking the email", async () => {
    vi.mocked(takeAttempt).mockResolvedValue({ allowed: false, giveBack });
    const state = await signUpWithPassword(undefined, form({ name: "A", email: "a@x.lk", password: "long-enough" }));
    expect(state?.error).toMatch(/Too many attempts/);
    expect(takeAttempt).toHaveBeenCalledWith([["signUpIp", "203.0.113.7"]]);
    expect(db.user.findUnique).not.toHaveBeenCalled();
    expect(db.user.create).not.toHaveBeenCalled();
  });
});

describe("password reset", () => {
  const token = "t".repeat(43);
  const fields = { token, password: "new-password", confirm: "new-password" };

  it("gives the same answer for every address and works after the response", async () => {
    expect(await requestPasswordReset(undefined, form({ email: " A@x.lk " }))).toEqual({ sent: true, email: "a@x.lk" });
    expect(sendPasswordReset).toHaveBeenCalledWith("a@x.lk");
    expect(db.user.findUnique).not.toHaveBeenCalled();
    expect((await requestPasswordReset(undefined, form({ email: "nope" })))?.error).toMatch(/valid email/);
  });

  it("limits requests", async () => {
    vi.mocked(takeAttempt).mockResolvedValue({ allowed: false, giveBack });
    expect((await requestPasswordReset(undefined, form({ email: "a@x.lk" })))?.error).toMatch(/Too many/);
    expect((await resetPassword(undefined, form(fields)))?.error).toMatch(/Too many/);
    expect(sendPasswordReset).not.toHaveBeenCalled();
    expect(resetPasswordWithToken).not.toHaveBeenCalled();
  });

  it("checks the new password, saves it, tells the owner and goes to sign-in", async () => {
    expect((await resetPassword(undefined, form({ ...fields, confirm: "other-password" })))?.error).toMatch(/not the same/);
    expect((await resetPassword(undefined, form({ ...fields, password: "short", confirm: "short" })))?.error).toMatch(/8 characters/);
    expect(resetPasswordWithToken).not.toHaveBeenCalled();
    vi.mocked(resetPasswordWithToken).mockResolvedValueOnce("a@x.lk");
    await expect(resetPassword(undefined, form(fields))).rejects.toThrow("REDIRECT:/sign-in?reset=done");
    expect(notifyPasswordChanged).toHaveBeenCalledWith("a@x.lk");
  });

  it("explains a used or expired link", async () => {
    vi.mocked(resetPasswordWithToken).mockResolvedValueOnce(null);
    expect(await resetPassword(undefined, form(fields))).toMatchObject({ expired: true });
    expect(notifyPasswordChanged).not.toHaveBeenCalled();
  });
});
