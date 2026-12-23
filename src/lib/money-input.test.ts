import { describe, expect, it } from 'vitest';
import { MAX_PRICE_MINOR, minorToInput, parseMoneyInput } from './money-input';

describe('parseMoneyInput', () => {
  it('reads whole and decimal amounts, with or without thousands commas', () => {
    expect(parseMoneyInput('1250')).toEqual({ ok: true, amount: 125000 });
    expect(parseMoneyInput('1,250.50')).toEqual({ ok: true, amount: 125050 });
    expect(parseMoneyInput(' 185,000 ')).toEqual({ ok: true, amount: 18500000 });
    expect(parseMoneyInput('0.1')).toEqual({ ok: true, amount: 10 });
    expect(parseMoneyInput('19.99')).toEqual({ ok: true, amount: 1999 });
    expect(parseMoneyInput('007')).toEqual({ ok: true, amount: 700 });
  });

  it('refuses more than two decimals rather than rounding', () => {
    expect(parseMoneyInput('1250.505')).toEqual({ ok: false, error: 'decimals' });
    expect(parseMoneyInput('0.001')).toEqual({ ok: false, error: 'decimals' });
  });

  it('refuses anything that is not a plain amount', () => {
    for (const text of [
      '',
      '-5',
      '+5',
      'abc',
      '1e3',
      '12,50',
      '1,2345',
      '1.',
      '.5',
      '1 250',
      'NaN',
      'Infinity',
      '0x10',
      '१२५०',
    ]) {
      expect(parseMoneyInput(text), text).toEqual({ ok: false, error: 'format' });
    }
  });

  it('refuses zero and amounts above the limit, with no float overflow', () => {
    expect(parseMoneyInput('0')).toEqual({ ok: false, error: 'range' });
    expect(parseMoneyInput('0.00')).toEqual({ ok: false, error: 'range' });
    expect(parseMoneyInput('1000000')).toEqual({ ok: true, amount: MAX_PRICE_MINOR });
    expect(parseMoneyInput('1000000.01')).toEqual({ ok: false, error: 'range' });
    expect(parseMoneyInput('99999999999999999999999')).toEqual({ ok: false, error: 'range' });
  });
});

describe('minorToInput', () => {
  it('shows an amount the way the owner would type it', () => {
    expect(minorToInput(125000)).toBe('1250');
    expect(minorToInput(125050)).toBe('1250.50');
    expect(minorToInput(5)).toBe('0.05');
  });
});
