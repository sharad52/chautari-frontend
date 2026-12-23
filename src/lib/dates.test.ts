import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatDate,
  formatTime,
  formatTimestamp,
  isIsoDate,
  isPast,
  todayInNepal,
} from './dates';

describe('dates', () => {
  it('uses Nepal time (UTC+5:45) for today', () => {
    // 18:20 UTC on 31 Dec is already 1 Jan in Kathmandu.
    expect(todayInNepal(new Date('2026-12-31T18:20:00Z'))).toBe('2027-01-01');
    expect(todayInNepal(new Date('2026-12-31T18:10:00Z'))).toBe('2026-12-31');
  });

  it('adds days across months and leap years', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('treats today as not past', () => {
    expect(isPast('2026-12-17', '2026-12-18')).toBe(true);
    expect(isPast('2026-12-18', '2026-12-18')).toBe(false);
  });

  it('validates real calendar dates', () => {
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2026-1-5')).toBe(false);
  });

  it('formats without shifting the day', () => {
    // Punctuation differs between ICU versions ("Sat, 14 Mar 2026"); the day must not shift.
    const s = formatDate('2026-03-14');
    expect(s).toMatch(/^Sat,? 14 Mar 2026$/);
  });
});

describe('formatTimestamp', () => {
  it('shows a moment in Nepal time, with the date and the time', () => {
    // 04:45 UTC is 10:30 in Kathmandu (UTC+5:45).
    expect(formatTimestamp('2026-03-14T04:45:00.000Z')).toMatch(/14 Mar 2026.*10:30/);
  });
});

describe('formatTime', () => {
  it('shows the time of day in Nepal (UTC+5:45)', () => {
    expect(formatTime('2026-12-22T10:00:00.000Z')).toBe('15:45');
  });
});
