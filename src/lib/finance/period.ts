/** A report period in Sri Lanka days: `from` inclusive, `to` exclusive; `fromDay`/`toDay` are the inclusive days shown. */
export type Period = { from: Date; to: Date; fromDay: string; toDay: string };

const DAY = 24 * 60 * 60 * 1000;
const OFFSET = 5.5 * 60 * 60 * 1000;

const startOf = (day: string) => new Date(`${day}T00:00:00.000+05:30`);
const dayOf = (d: Date) => new Date(d.getTime() + OFFSET).toISOString().slice(0, 10);

function parseDay(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = startOf(value);
  return !Number.isNaN(d.getTime()) && dayOf(d) === value ? value : null;
}

/** `?from=&to=` (both inclusive days); defaults to this month so far. Reversed dates are swapped. */
export function parsePeriod(from: unknown, to: unknown, now: Date): Period {
  const today = dayOf(now);
  let a = parseDay(from) ?? `${today.slice(0, 8)}01`;
  let b = parseDay(to) ?? today;
  if (a > b) [a, b] = [b, a];
  return { from: startOf(a), to: new Date(startOf(b).getTime() + DAY), fromDay: a, toDay: b };
}
