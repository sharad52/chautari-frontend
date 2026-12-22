import { describe, expect, it } from 'vitest';
import type { Departure } from '@/types/domain';
import { bookableFirst, canBook, maxPeople, smallestParty } from './booking-rules';

const today = '2026-12-18';
const pkg = { groupSize: { min: 2, max: 8 } };
const dep = (over: Partial<Departure> = {}): Departure => ({
  id: 'd1',
  packageId: 'p1',
  startDate: '2027-01-10',
  seatsTotal: 12,
  seatsLeft: 5,
  status: 'open',
  ...over,
});

describe('canBook', () => {
  it('allows an open future departure within seats and group size', () => {
    expect(canBook(dep(), pkg, 3, today)).toEqual({ ok: true });
  });

  it('blocks past, cancelled and sold-out departures', () => {
    expect(canBook(dep({ startDate: '2026-12-17' }), pkg, 2, today)).toEqual({
      ok: false,
      reason: 'past_departure',
    });
    expect(canBook(dep({ status: 'cancelled' }), pkg, 2, today)).toMatchObject({
      reason: 'cancelled',
    });
    expect(canBook(dep({ status: 'sold_out', seatsLeft: 0 }), pkg, 2, today)).toMatchObject({
      reason: 'sold_out',
    });
  });

  it('allows a departure that starts today', () => {
    expect(canBook(dep({ startDate: today }), pkg, 2, today).ok).toBe(true);
  });

  it('checks seats, group maximum and people count', () => {
    expect(canBook(dep(), pkg, 6, today)).toMatchObject({ reason: 'not_enough_seats' });
    expect(canBook(dep({ seatsLeft: 12 }), pkg, 9, today)).toMatchObject({
      reason: 'above_group_maximum',
    });
    expect(canBook(dep(), pkg, 0, today)).toMatchObject({ reason: 'invalid_people' });
  });

  it('lets one person join a departure others already filled to the minimum', () => {
    const empty = dep({ seatsTotal: 12, seatsLeft: 12 });
    expect(canBook(empty, pkg, 1, today)).toMatchObject({ reason: 'below_group_minimum' });
    expect(canBook(dep({ seatsTotal: 12, seatsLeft: 10 }), pkg, 1, today).ok).toBe(true);
  });

  it('works out the smallest party a date needs, counting seats already booked', () => {
    const groupOf3 = { groupSize: { min: 3, max: 8 } };
    expect(smallestParty(dep({ seatsTotal: 12, seatsLeft: 12 }), groupOf3)).toBe(3);
    expect(smallestParty(dep({ seatsTotal: 12, seatsLeft: 11 }), groupOf3)).toBe(2);
    expect(smallestParty(dep({ seatsTotal: 12, seatsLeft: 5 }), groupOf3)).toBe(1);
  });

  it('puts dates that can be booked first and keeps the order otherwise', () => {
    const ids = bookableFirst(
      [
        dep({ id: 'past', startDate: '2026-12-01' }),
        dep({ id: 'a' }),
        dep({ id: 'sold', status: 'sold_out', seatsLeft: 0 }),
        dep({ id: 'b' }),
      ],
      today,
    ).map((d) => d.id);
    expect(ids).toEqual(['a', 'b', 'past', 'sold']);
  });

  it('caps people at min(seats left, group max)', () => {
    expect(maxPeople(dep({ seatsLeft: 3 }), pkg)).toBe(3);
    expect(maxPeople(dep({ seatsLeft: 20 }), pkg)).toBe(8);
    expect(maxPeople(dep({ status: 'cancelled' }), pkg)).toBe(0);
  });
});
