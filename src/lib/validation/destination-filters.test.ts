import { describe, expect, it } from 'vitest';
import {
  countActiveFilters,
  parseDestinationFilters,
  toDestinationQuery,
} from './destination-filters';

describe('destination filters', () => {
  it('keeps valid values and builds the API query', () => {
    const f = parseDestinationFilters({
      q: ' everest ',
      region: 'everest',
      difficulty: 'moderate',
      minDays: '7',
      maxDays: '12',
      budget: '1,500',
      currency: 'USD',
      sort: 'price-asc',
    });
    expect(toDestinationQuery(f)).toEqual({
      q: 'everest',
      region: 'everest',
      difficulty: 'moderate',
      minDays: 7,
      maxDays: 12,
      budgetMax: { amount: 150000, currency: 'USD' },
      sort: 'price-asc',
    });
    expect(countActiveFilters(f)).toBe(6);
  });

  it('drops invalid values instead of failing', () => {
    const f = parseDestinationFilters({
      region: '../etc',
      difficulty: 'extreme',
      minDays: 'abc',
      maxDays: '500',
      budget: 'lots',
      currency: 'EUR',
      sort: 'random',
    });
    expect(f).toEqual({
      q: undefined,
      region: undefined,
      difficulty: undefined,
      minDays: undefined,
      maxDays: undefined,
      budget: undefined,
      currency: 'NPR',
      sort: 'popular',
    });
  });

  it('ignores a minimum above the maximum and takes the first of repeated params', () => {
    const f = parseDestinationFilters({ minDays: '14', maxDays: '7', region: ['langtang', 'x'] });
    expect(f.minDays).toBeUndefined();
    expect(f.maxDays).toBe(7);
    expect(f.region).toBe('langtang');
  });

  it('treats empty form fields as not set', () => {
    const f = parseDestinationFilters({ q: '', minDays: '', budget: '' });
    expect(countActiveFilters(f)).toBe(0);
  });
});
