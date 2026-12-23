import { describe, expect, it } from 'vitest';
import { seedId } from '@/server/api/mock/ids';
import { sampleDepartureId } from './booking-bridge';

describe('sampleDepartureId', () => {
  const departures = [{ id: 'dep-a' }, { id: 'dep-b' }];
  it('finds the sample date behind a server id, or keeps a sample id', () => {
    expect(sampleDepartureId(departures, seedId('dep-b'))).toBe('dep-b');
    expect(sampleDepartureId(departures, 'dep-a')).toBe('dep-a');
  });
  it('gives nothing for an unknown or missing id', () => {
    expect(sampleDepartureId(departures, seedId('dep-x'))).toBeUndefined();
    expect(sampleDepartureId(departures, undefined)).toBeUndefined();
  });
});
