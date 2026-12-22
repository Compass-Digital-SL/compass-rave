import "server-only";
import { db } from "@/lib/db";
import { RATE_LIMITS, rateKey, type RateRule } from "./rules";

export type Attempt = {
  allowed: boolean;
  /** Take this attempt back, so that only failed (or refused) attempts count. */
  giveBack: () => Promise<void>;
};

/**
 * Count one attempt against each rule, before doing the work it protects: the count is one atomic statement, so
 * parallel requests can't slip past the limit. Rules with a null id (unknown address) are skipped. The window is
 * fixed from the first attempt; refused attempts don't extend it.
 * If the counter itself fails, the attempt is allowed and the error logged: a limiter fault must not stop
 * customers and shops from signing in or ordering.
 */
export async function takeAttempt(checks: [rule: RateRule, id: string | null][], now: Date = new Date()): Promise<Attempt> {
  const taken: string[] = [];
  let allowed = true;
  try {
    for (const [rule, id] of checks) {
      if (id === null) continue;
      const key = rateKey(rule, id);
      const expiresAt = new Date(now.getTime() + RATE_LIMITS[rule].windowMs);
      const [row] = await db.$queryRaw<{ count: number }[]>`
        INSERT INTO "RateLimit" ("key", "count", "expiresAt") VALUES (${key}, 1, ${expiresAt})
        ON CONFLICT ("key") DO UPDATE SET
          "count" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN 1 ELSE LEAST("RateLimit"."count" + 1, 1000000) END,
          "expiresAt" = CASE WHEN "RateLimit"."expiresAt" <= ${now} THEN EXCLUDED."expiresAt" ELSE "RateLimit"."expiresAt" END
        RETURNING "count"`;
      taken.push(key);
      if (row.count > RATE_LIMITS[rule].max) {
        allowed = false;
        break;
      }
    }
  } catch (error) {
    console.error("[rate-limit] could not count an attempt; allowing it", error);
  }
  return {
    allowed,
    giveBack: () =>
      quietly(async () => {
        if (taken.length > 0) await db.rateLimit.updateMany({ where: { key: { in: taken }, count: { gt: 0 } }, data: { count: { decrement: 1 } } });
      }),
  };
}

/** Forget earlier attempts, e.g. wrong passwords once the right one was given. */
export function clearAttempts(rule: RateRule, id: string): Promise<void> {
  return quietly(async () => {
    await db.rateLimit.deleteMany({ where: { key: rateKey(rule, id) } });
  });
}

/** Daily cron: drop finished windows. */
export function purgeRateLimits(now: Date): Promise<void> {
  return quietly(async () => {
    await db.rateLimit.deleteMany({ where: { expiresAt: { lte: now } } });
  });
}

async function quietly(work: () => Promise<void>): Promise<void> {
  try {
    await work();
  } catch (error) {
    console.error("[rate-limit] could not update a counter", error);
  }
}
