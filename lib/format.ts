/**
 * Indian number formatting helpers (e.g. 132300 -> "1,32,300").
 * Pure deterministic formatting utilities.
 */

export function formatIndianNumber(value: number): string {
  if (!Number.isFinite(value)) return "0";
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  const digits = Math.abs(rounded).toString();
  if (digits.length <= 3) return `${sign}${digits}`;
  const lastThree = digits.slice(-3);
  const rest = digits.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${sign}${groupedRest},${lastThree}`;
}

export function formatINR(value: number, options?: { showSign?: boolean }): string {
  const formatted = formatIndianNumber(Math.abs(Math.round(value)));
  if (value < 0) return `-₹${formatted}`;
  if (options?.showSign && value > 0) return `+₹${formatted}`;
  return `₹${formatted}`;
}

export function parseRupeeInput(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, "");
  if (!cleaned) return 0;
  const parsed = Number.parseInt(cleaned, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatMonthLabel(isoMonth: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(isoMonth);
  if (!match) return isoMonth;
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const date = new Date(year, monthIndex, 1);
  return date.toLocaleDateString("en-IN", { month: "short", year: "numeric" });
}
