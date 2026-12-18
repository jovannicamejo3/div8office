// Business-day math for emailed sheets: reminders on business days 2 and 4,
// deemed accepted after 5 business days. Weekends and US federal holidays
// (observed dates) are skipped. Dates are calendar dates in Miami time.
import { addDays, toDate, todayISO } from "@/lib/dates";

export const DEEMED_AFTER_BUSINESS_DAYS = 5;
export const REMINDER_BUSINESS_DAYS = [2, 4] as const;

function nthWeekday(year: number, month: number, weekday: number, n: number): string {
  const first = new Date(Date.UTC(year, month, 1));
  const offset = (weekday - first.getUTCDay() + 7) % 7;
  return new Date(Date.UTC(year, month, 1 + offset + (n - 1) * 7)).toISOString().slice(0, 10);
}
function lastWeekday(year: number, month: number, weekday: number): string {
  const last = new Date(Date.UTC(year, month + 1, 0));
  const offset = (last.getUTCDay() - weekday + 7) % 7;
  return new Date(Date.UTC(year, month + 1, -offset)).toISOString().slice(0, 10);
}
/** Saturday holidays are observed on Friday, Sunday holidays on Monday. */
function observed(iso: string): string {
  const d = toDate(iso).getUTCDay();
  return d === 6 ? addDays(iso, -1) : d === 0 ? addDays(iso, 1) : iso;
}
const fixed = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

const cache = new Map<number, Set<string>>();
/** US federal holidays as observed, for a calendar year (includes next New Year's Day observed on Dec 31). */
export function usFederalHolidays(year: number): Set<string> {
  const hit = cache.get(year);
  if (hit) return hit;
  const days = [
    observed(fixed(year, 1, 1)),
    nthWeekday(year, 0, 1, 3), // Martin Luther King Jr. Day
    nthWeekday(year, 1, 1, 3), // Washington's Birthday
    lastWeekday(year, 4, 1), // Memorial Day
    observed(fixed(year, 6, 19)), // Juneteenth
    observed(fixed(year, 7, 4)),
    nthWeekday(year, 8, 1, 1), // Labor Day
    nthWeekday(year, 9, 1, 2), // Columbus Day
    observed(fixed(year, 11, 11)),
    nthWeekday(year, 10, 4, 4), // Thanksgiving
    observed(fixed(year, 12, 25)),
    observed(fixed(year + 1, 1, 1)), // may land on Dec 31 of this year
  ];
  const set = new Set(days.filter((d) => d.startsWith(String(year))));
  cache.set(year, set);
  return set;
}

export function isBusinessDay(iso: string): boolean {
  const wd = toDate(iso).getUTCDay();
  if (wd === 0 || wd === 6) return false;
  return !usFederalHolidays(Number(iso.slice(0, 4))).has(iso);
}

/** The date `n` business days after `startIso` (the start day itself doesn't count). */
export function addBusinessDays(startIso: string, n: number): string {
  let d = startIso;
  let left = n;
  while (left > 0) {
    d = addDays(d, 1);
    if (isBusinessDay(d)) left--;
  }
  return d;
}

/** How many business days have fully started after the delivery date, up to and including `today`. */
export function businessDaysSince(deliveredIso: string, todayIso: string): number {
  let n = 0;
  for (let d = addDays(deliveredIso, 1); d <= todayIso; d = addDays(d, 1)) if (isBusinessDay(d)) n++;
  return n;
}

/** Last day the GC can sign or dispute. The sheet is deemed accepted once this day has ended. */
export function deemedAcceptanceDate(deliveredAt: Date): string {
  return addBusinessDays(todayISO(undefined, deliveredAt), DEEMED_AFTER_BUSINESS_DAYS);
}

/** True on any day after the deadline day. */
export const isPastDeadline = (deadlineIso: string, todayIso: string) => todayIso > deadlineIso;
