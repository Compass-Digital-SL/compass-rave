"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { db } from "@/lib/db";
import { notifyPasswordChanged } from "@/lib/notifications/notify";
import { TOO_MANY, clientIp } from "@/lib/rate-limit/rules";
import { takeAttempt } from "@/lib/rate-limit/server";
import { TooManySignIns } from "./credentials";
import { hashPassword } from "./password";
import { resetPasswordWithToken, sendPasswordReset } from "./password-reset";
import { safeCallbackUrl } from "./roles";
import { resetPasswordSchema, resetRequestSchema, signInSchema, signUpSchema } from "./schemas";

export type AuthFormState = { error?: string } | undefined;

async function passwordSignIn(email: string, password: string, callbackUrl: unknown) {
  try {
    await signIn("credentials", { email, password, redirectTo: safeCallbackUrl(callbackUrl) });
  } catch (error) {
    // signIn throws a redirect on success; only Auth.js errors are handled here.
    if (error instanceof TooManySignIns) return { error: TOO_MANY };
    if (error instanceof AuthError) {
      return {
        error:
          error.type === "CredentialsSignin" ? "Invalid email or password." : "Could not sign in.",
      };
    }
    throw error;
  }
}

export async function signInWithPassword(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Invalid email or password." };
  return passwordSignIn(parsed.data.email, parsed.data.password, formData.get("callbackUrl"));
}

export async function signUpWithPassword(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your details." };

  const attempt = await takeAttempt([["signUpIp", clientIp(await headers())]]);
  if (!attempt.allowed) return { error: TOO_MANY };

  const { name, email, password } = parsed.data;
  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) return { error: "An account with this email already exists. Sign in instead." };

  // Role is never taken from input: new accounts are always customers.
  await db.user.create({
    data: { name, email, passwordHash: await hashPassword(password), role: "CUSTOMER" },
  });
  return passwordSignIn(email, password, formData.get("callbackUrl"));
}

export type ResetRequestState = { sent?: boolean; email?: string; error?: string } | undefined;

/** "Forgot password": the answer never shows whether the email has an account. */
export async function requestPasswordReset(_prev: ResetRequestState, formData: FormData): Promise<ResetRequestState> {
  const parsed = resetRequestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Enter a valid email address." };
  const { email } = parsed.data;
  const attempt = await takeAttempt([
    ["resetIp", clientIp(await headers())],
    ["resetEmail", email],
  ]);
  if (!attempt.allowed) return { error: "Too many reset requests. Check your inbox for the last link, or try again in an hour.", email };
  after(() => sendPasswordReset(email));
  return { sent: true, email };
}

export type ResetState = { error?: string; expired?: boolean } | undefined;

/** New password from an emailed link; then sign in with it. */
export async function resetPassword(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your new password." };
  const attempt = await takeAttempt([["resetTokenIp", clientIp(await headers())]]);
  if (!attempt.allowed) return { error: TOO_MANY };
  const email = await resetPasswordWithToken(parsed.data.token, parsed.data.password);
  if (!email) {
    return { error: "This link has expired or was already used.", expired: true };
  }
  await attempt.giveBack();
  after(() => notifyPasswordChanged(email));
  redirect("/sign-in?reset=done");
}

export async function signInWithGoogle(formData: FormData) {
  await signIn("google", { redirectTo: safeCallbackUrl(formData.get("callbackUrl")) });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/" });
}
