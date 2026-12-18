// Calendar-date helpers. Dates are plain "YYYY-MM-DD" strings (Postgres `date`),
// handled as UTC midnight so time zones never shift a day. "Today" is the
// office's date in Miami.

export const OFFICE_TZ = "America/New_York";

export function todayISO(tz = OFFICE_TZ, now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function toDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toISO(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toISO(d);
}

/** Sunday-start week, as on US calendars. */
export function startOfWeek(iso: string): string {
  return addDays(iso, -toDate(iso).getUTCDay());
}

export function startOfMonth(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

export function addMonths(iso: string, months: number): string {
  const d = toDate(startOfMonth(iso));
  d.setUTCMonth(d.getUTCMonth() + months);
  return toISO(d);
}

const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...opts }).format(toDate(iso));

/** "Thursday, December 17, 2026" */
export const formatLong = (iso: string) => fmt(iso, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
/** "Dec 17" */
export const formatShort = (iso: string) => fmt(iso, { month: "short", day: "numeric" });
/** "Thu" */
export const formatWeekday = (iso: string) => fmt(iso, { weekday: "short" });
/** "December 2026" */
export const formatMonth = (iso: string) => fmt(iso, { month: "long", year: "numeric" });

/** Whether a job (start..end, inclusive) is on site on a given day. */
export function onDay(day: string, start: string | null, end: string | null): boolean {
  if (!start) return false;
  return day >= start && day <= (end ?? start);
}
