/** One CSV cell. Text that a spreadsheet would run as a formula is prefixed with an apostrophe. */
function cell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(value);
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toCsv(header: string[], rows: (string | number | null | undefined)[][]): string {
  return [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

/** Cents → LKR number for a spreadsheet, e.g. 1250.5. */
export const lkr = (cents: number | null | undefined) => (cents === null || cents === undefined ? null : cents / 100);
