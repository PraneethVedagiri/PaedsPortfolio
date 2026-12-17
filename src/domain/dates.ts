import type { IsoDate } from './types';

// All date maths is done on whole calendar days in UTC, so time zones and clock
// changes can never shift a date.

const DAY_MS = 86_400_000;

export function toDayNumber(date: IsoDate): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) throw new Error(`Not a YYYY-MM-DD date: ${date}`);
  return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY_MS);
}

export function fromDayNumber(day: number): IsoDate {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

export function addDays(date: IsoDate, days: number): IsoDate {
  return fromDayNumber(toDayNumber(date) + days);
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: IsoDate, b: IsoDate): number {
  return toDayNumber(b) - toDayNumber(a);
}

export function todayIso(now: Date = new Date()): IsoDate {
  // Use the local calendar date, which is what the trainee sees on their device.
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidIsoDate(date: string | undefined): date is IsoDate {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  return fromDayNumber(toDayNumber(date)) === date;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "8 Jun 2026" */
export function formatDate(date: IsoDate | undefined): string {
  if (!isValidIsoDate(date)) return '';
  const [y, m, d] = date.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "08/06/2026": the UK day-first form used in date boxes. */
export function toUkNumeric(date: IsoDate | undefined): string {
  if (!isValidIsoDate(date)) return '';
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}

/** Reads a date typed UK style, day first: "8/6/2026", "08-06-26", "8.6.2026" or "8 Jun 2026".
 * Returns an ISO date, or undefined when it is not a real date. */
export function parseUkDate(text: string): IsoDate | undefined {
  const t = text.trim();
  if (isValidIsoDate(t)) return t;
  let d: number, m: number, y: number;
  const num = /^(\d{1,2})[\s/.-](\d{1,2})[\s/.-](\d{2}|\d{4})$/.exec(t);
  const named = /^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,})\.?,?\s+(\d{2}|\d{4})$/.exec(t);
  if (num) {
    [d, m, y] = [Number(num[1]), Number(num[2]), Number(num[3])];
  } else if (named) {
    const i = MONTHS.findIndex((x) => named[2].toLowerCase().startsWith(x.toLowerCase()));
    if (i < 0) return undefined;
    [d, m, y] = [Number(named[1]), i + 1, Number(named[3])];
  } else return undefined;
  if (y < 100) y += 2000;
  const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return isValidIsoDate(iso) ? iso : undefined;
}
