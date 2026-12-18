import { describe, expect, it } from 'vitest';
import {
  compareMoney,
  formatMoney,
  fromMajor,
  multiplyMoney,
  parseMajor,
  pickFromPrice,
} from './money';

describe('money', () => {
  it('multiplies in integer minor units, in both currencies', () => {
    expect(multiplyMoney({ amount: 125000, currency: 'NPR' }, 3)).toEqual({
      amount: 375000,
      currency: 'NPR',
    });
    expect(multiplyMoney(fromMajor(1450, 'USD'), 4)).toEqual({ amount: 580000, currency: 'USD' });
  });

  it('refuses fractional amounts and factors', () => {
    expect(() => multiplyMoney({ amount: 10.5, currency: 'USD' }, 2)).toThrow(RangeError);
    expect(() => multiplyMoney({ amount: 1000, currency: 'USD' }, 1.5)).toThrow(RangeError);
  });

  it('formats with the currency code and drops zero minor units', () => {
    expect(formatMoney(fromMajor(95000, 'NPR'))).toBe('NPR 95,000');
    expect(formatMoney({ amount: 145050, currency: 'USD' })).toBe('USD 1,450.50');
  });

  it('never compares different currencies', () => {
    expect(() => compareMoney(fromMajor(1, 'USD'), fromMajor(1, 'NPR'))).toThrow(TypeError);
    expect(compareMoney(fromMajor(2, 'USD'), fromMajor(1, 'USD'))).toBeGreaterThan(0);
  });

  it('picks the cheapest price in the main currency, NPR winning a tie', () => {
    expect(pickFromPrice([])).toBeNull();
    expect(pickFromPrice([fromMajor(1690, 'USD'), fromMajor(135000, 'NPR')])).toEqual(
      fromMajor(135000, 'NPR'),
    );
    expect(
      pickFromPrice([fromMajor(900, 'USD'), fromMajor(800, 'USD'), fromMajor(50000, 'NPR')]),
    ).toEqual(fromMajor(800, 'USD'));
  });

  it('parses typed whole amounts', () => {
    expect(parseMajor('1,500', 'USD')).toEqual({ amount: 150000, currency: 'USD' });
    expect(parseMajor('12.5', 'USD')).toBeNull();
    expect(parseMajor('abc', 'NPR')).toBeNull();
  });
});
