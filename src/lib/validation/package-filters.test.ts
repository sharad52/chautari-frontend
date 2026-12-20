import { describe, expect, it } from 'vitest';
import { fromMajor } from '@/lib/money';
import {
  countPackageFilters,
  matchesLengthAndCurrency,
  parsePackageFilters,
} from './package-filters';

const slugs = ['langtang-valley', 'upper-mustang'];
const none = { destination: null, length: null, currency: null };

describe('parsePackageFilters', () => {
  it('keeps values that are on offer', () => {
    const f = parsePackageFilters(
      { destination: 'Langtang-Valley', length: 'short', currency: 'npr' },
      slugs,
    );
    expect(f).toEqual({ destination: 'langtang-valley', length: 'short', currency: 'NPR' });
    expect(countPackageFilters(f)).toBe(3);
  });

  it('drops anything else instead of failing', () => {
    const f = parsePackageFilters(
      { destination: 'atlantis', length: 'constructor', currency: ['EUR', 'USD'] },
      slugs,
    );
    expect(f).toEqual(none);
    expect(countPackageFilters(f)).toBe(0);
  });
});

describe('matchesLengthAndCurrency', () => {
  const trip = (durationDays: number) => ({
    durationDays,
    pricePerPerson: fromMajor(1000, 'USD'),
  });

  it('puts every length in exactly one group', () => {
    for (let days = 1; days <= 30; days++) {
      const groups = (['short', 'medium', 'long'] as const).filter((length) =>
        matchesLengthAndCurrency(trip(days), { ...none, length }),
      );
      expect(groups).toHaveLength(1);
    }
  });

  it('matches the currency the agency charges, with no conversion', () => {
    expect(matchesLengthAndCurrency(trip(10), { ...none, currency: 'USD' })).toBe(true);
    expect(matchesLengthAndCurrency(trip(10), { ...none, currency: 'NPR' })).toBe(false);
    expect(matchesLengthAndCurrency(trip(10), none)).toBe(true);
  });
});
