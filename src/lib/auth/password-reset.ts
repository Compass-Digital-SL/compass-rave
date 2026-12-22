import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { notifyPasswordReset } from "@/lib/notifications/notify";
import { clearAttempts } from "@/lib/rate-limit/server";
import { hashPassword } from "./password";

export const RESET_MINUTES = 30;
const PREFIX = "reset:";

/** Only the hash is stored, so a leaked table can't be used to reset passwords. */
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const TOKEN = /^[\w-]{43}$/;

/**
 * Emails a reset link if the address has an account. Run it with `after()`: the visitor gets the same answer, just
 * as fast, whether or not the account exists. A new link replaces earlier ones. Never throws.
 */
export async function sendPasswordReset(email: string, now: Date = new Date()): Promise<void> {
  try {
    const user = await db.user.findUnique({ where: { email }, select: { id: true } });
    if (!user) return;
    const token = randomBytes(32).toString("base64url");
    const identifier = PREFIX + user.id;
    await db.$transaction([
      db.verificationToken.deleteMany({ where: { identifier } }),
      db.verificationToken.create({ data: { identifier, token: hashToken(token), expires: new Date(now.getTime() + RESET_MINUTES * 60_000) } }),
    ]);
    await notifyPasswordReset(email, token, RESET_MINUTES);
  } catch (error) {
    console.error("[auth] could not send a password reset —", error instanceof Error ? error.message : error);
  }
}

function findToken(token: string, now: Date) {
  if (!TOKEN.test(token)) return null;
  return db.verificationToken.findFirst({ where: { token: hashToken(token), identifier: { startsWith: PREFIX }, expires: { gt: now } } });
}

/** Can this link still be used? Opening the page does not use it up (mail scanners open links too). */
export async function isResetTokenValid(token: string, now: Date = new Date()): Promise<boolean> {
  return (await findToken(token, now)) !== null;
}

/**
 * Sets the new password, uses up the link and signs the account out everywhere, in one transaction.
 * Returns the account's email, or null when the link is unknown, used or expired (nothing changed).
 */
export async function resetPasswordWithToken(token: string, password: string, now: Date = new Date()): Promise<string | null> {
  const found = await findToken(token, now);
  if (!found) return null;
  const userId = found.identifier.slice(PREFIX.length);
  const passwordHash = await hashPassword(password);

  const email = await db.$transaction(async (tx) => {
    // Deleting the row claims the link, so two submissions can't both use it.
    const { count } = await tx.verificationToken.deleteMany({ where: { identifier: found.identifier, token: found.token, expires: { gt: now } } });
    if (count !== 1) return null;
    const { count: updated } = await tx.user.updateMany({ where: { id: userId }, data: { passwordHash, sessionVersion: { increment: 1 } } });
    if (updated !== 1) return null; // account deleted since
    return (await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { email: true } })).email;
  });
  if (email) await clearAttempts("signInEmail", email); // earlier wrong passwords no longer matter
  return email;
}

/** Daily cron: drop links that were never used. */
export async function purgeResetTokens(now: Date): Promise<void> {
  await db.verificationToken.deleteMany({ where: { identifier: { startsWith: PREFIX }, expires: { lte: now } } });
}
