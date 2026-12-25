/**
 * The app calendar. Dates follow Asia/Kolkata so attendance, leave, payroll,
 * documents, and finance all use the real current day and month.
 */
const ZONE = "Asia/Kolkata";

function parts(date = new Date()) {
  const map = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return map as Record<string, string>;
}

/** Today as YYYY-MM-DD in India. */
export function asOfDate(): string {
  const p = parts();
  return `${p.year}-${p.month}-${p.day}`;
}

/** Current month as YYYY-MM. */
export function asOfMonth(): string {
  return asOfDate().slice(0, 7);
}

export function monthLabel(month = asOfMonth()): string {
  const [year, mon] = month.split("-").map(Number);
  return new Date(Date.UTC(year, mon - 1, 1)).toLocaleString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function shortMonthLabel(month = asOfMonth()): string {
  const [year, mon] = month.split("-").map(Number);
  return new Date(Date.UTC(year, mon - 1, 1)).toLocaleString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function daysInMonth(month: string): number {
  const [year, mon] = month.split("-").map(Number);
  return new Date(Date.UTC(year, mon, 0)).getUTCDate();
}

export function shiftMonth(month: string, delta: number): string {
  const [year, mon] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, mon - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Months from `from` through the current month, inclusive. */
export function monthsThrough(from: string, to = asOfMonth()): string[] {
  const months: string[] = [];
  let cursor = from;
  while (cursor <= to) {
    months.push(cursor);
    cursor = shiftMonth(cursor, 1);
  }
  return months;
}

export function monthDateRange(month: string): { start: string; end: string } {
  const last = daysInMonth(month);
  return { start: `${month}-01`, end: `${month}-${String(last).padStart(2, "0")}` };
}

/** Monday–Sunday week that contains `iso`. */
export function weekContaining(iso: string): { start: string; end: string } {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = date.getUTCDay();
  const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() + mondayOffset);
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  const fmt = (value: Date) =>
    `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}-${String(value.getUTCDate()).padStart(2, "0")}`;
  return { start: fmt(monday), end: fmt(sunday) };
}

/** Whole months from `from` to `to` (`YYYY-MM`). */
export function monthDiff(from: string, to: string) {
  const [fromYear, fromMonth] = from.split("-").map(Number);
  const [toYear, toMonth] = to.split("-").map(Number);
  return (toYear - fromYear) * 12 + (toMonth - fromMonth);
}

/** Move a date or timestamp by whole months, clamping the day to the target month. */
export function shiftIsoByMonths(iso: string, delta: number) {
  if (!iso) return iso;
  const datePart = iso.slice(0, 10);
  const rest = iso.slice(10);
  const targetMonth = shiftMonth(datePart.slice(0, 7), delta);
  const day = Math.min(Number(datePart.slice(8, 10)), daysInMonth(targetMonth));
  return `${targetMonth}-${String(day).padStart(2, "0")}${rest}`;
}

export function addDays(iso: string, days: number) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

export function stampNow(): string {
  return new Date().toISOString();
}
