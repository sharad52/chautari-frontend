import { describe, expect, it } from 'vitest';
import type { PackageDetail } from '@/lib/api/types';
import type { Departure } from '@/types/domain';
import { nextTripInSeason, seasonOf } from './seasons';

const today = '2026-12-20';

function pkg(title: string, departures: Array<[date: string, seatsLeft: number]>): PackageDetail {
  return {
    title,
    departures: departures.map(([startDate, seatsLeft], i): Departure => ({
      id: `${title}-${i}`,
      packageId: title,
      startDate,
      seatsTotal: 12,
      seatsLeft,
      status: 'open',
    })),
  } as PackageDetail;
}

describe('seasonOf', () => {
  it('changes season on the first of March, June, September and December', () => {
    expect(seasonOf('2027-02-28')).toBe('winter');
    expect(seasonOf('2027-03-01')).toBe('spring');
    expect(seasonOf('2027-05-31')).toBe('spring');
    expect(seasonOf('2027-06-01')).toBe('summer');
    expect(seasonOf('2027-09-01')).toBe('autumn');
    expect(seasonOf('2027-12-01')).toBe('winter');
  });
});

describe('nextTripInSeason', () => {
  const a = pkg('A', [
    ['2026-03-10', 5], // past
    ['2026-12-27', 9], // winter
    ['2027-03-05', 0], // full
    ['2027-03-20', 4],
  ]);
  const b = pkg('B', [['2027-03-12', 2]]);

  it('skips sooner dates that are out of season, past or full', () => {
    const trip = nextTripInSeason([a, b], ['spring', 'autumn'], today);
    expect(trip?.departure.startDate).toBe('2027-03-12');
    expect(trip?.pkg.title).toBe('B');
    expect(trip?.inSeason).toBe(true);
  });

  it('falls back to the soonest date and says it is out of season', () => {
    const trip = nextTripInSeason([a, b], ['summer'], today);
    expect(trip?.departure.startDate).toBe('2026-12-27');
    expect(trip?.season).toBe('winter');
    expect(trip?.inSeason).toBe(false);
  });

  it('is null when nothing can be booked', () => {
    expect(nextTripInSeason([pkg('C', [['2027-03-12', 0]])], ['spring'], today)).toBeNull();
    expect(nextTripInSeason([], ['spring'], today)).toBeNull();
  });
});
