import { describe, expect, it } from 'vitest';
import { changedKeys, inScreenOrder } from './content-state';

describe('inScreenOrder', () => {
  it('orders by the most specific entry, then by number', () => {
    const order = ['name', 'days', 'days.0.title', 'days.0.coords', 'days.1.title'];
    const errors = {
      'days.1.title': 'a',
      'days.0.coords.1': 'b',
      days: 'c',
      'days.0.title': 'd',
      'days.0.coords.0': 'e',
      name: 'f',
      other: 'g',
    };
    expect(Object.keys(inScreenOrder(errors, order))).toEqual([
      'name',
      'days',
      'days.0.title',
      'days.0.coords.0',
      'days.0.coords.1',
      'days.1.title',
      'other',
    ]);
  });
});

describe('changedKeys', () => {
  it('names the keys whose values differ', () => {
    expect(changedKeys({ a: 1, b: [1, 2], c: 'x' }, { a: 1, b: [2, 1], c: 'x' })).toEqual(['b']);
  });
});
