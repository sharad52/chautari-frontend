/**
 * Dates as 'YYYY-MM-DD' strings in Nepal time (Asia/Kathmandu, UTC+5:45).
 * Compare them as strings, never with new Date('YYYY-MM-DD') (that is UTC midnight).
 */

export const NEPAL_TZ = 'Asia/Kathmandu';

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(s: string): boolean {
  if (!isoDate.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Today's date in Nepal. */
export function todayInNepal(now: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: NEPAL_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** Adds whole days to a 'YYYY-MM-DD' date. Calendar arithmetic, no time zones involved. */
export function addDays(date: string, days: number): string {
  if (!isIsoDate(date)) throw new RangeError(`Not a date: ${date}`);
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** True when the date is before today in Nepal. A departure today is not past. */
export function isPast(date: string, today: string = todayInNepal()): boolean {
  return date < today;
}

/** 'Sat, 14 Mar 2026' (exact punctuation depends on the ICU version) */
export function formatDate(date: string, locale = 'en-GB'): string {
  if (!isIsoDate(date)) throw new RangeError(`Not a date: ${date}`);
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  // Noon UTC keeps the same calendar day in every time zone we format in.
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d, 12)));
}

/** A month ('2026-10') as 'October 2026'. */
export function formatMonth(month: string, locale = 'en-GB'): string {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m) throw new RangeError(`Not a month: ${month}`);
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, 15)));
}

/** A moment (ISO timestamp) in Nepal time: '14 Mar 2026, 10:30'. */
export function formatTimestamp(iso: string, locale = 'en-GB'): string {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: NEPAL_TZ,
  }).format(new Date(iso));
}

/** A moment's time of day in Nepal: '14:32'. */
export function formatTime(iso: string, locale = 'en-GB'): string {
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: NEPAL_TZ,
  }).format(new Date(iso));
}
