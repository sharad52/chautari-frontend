import type { CurrencyCode, Money } from '@/types/domain';

/** The only place that does arithmetic on Money. Amounts are integer minor units. */

const minorUnits: Record<CurrencyCode, number> = { NPR: 100, USD: 100 };

/** Display order when currencies are listed together. */
export const currencyOrder: CurrencyCode[] = ['NPR', 'USD'];

function assertInteger(n: number, what: string): void {
  if (!Number.isSafeInteger(n)) throw new RangeError(`${what} must be a safe integer, got ${n}`);
}

export function money(amount: number, currency: CurrencyCode): Money {
  assertInteger(amount, 'amount');
  return { amount, currency };
}

/** Whole currency units to Money, e.g. fromMajor(1450, 'USD') → 145000 cents. */
export function fromMajor(major: number, currency: CurrencyCode): Money {
  assertInteger(major, 'major amount');
  return money(major * minorUnits[currency], currency);
}

export function multiplyMoney(m: Money, factor: number): Money {
  assertInteger(m.amount, 'amount');
  assertInteger(factor, 'factor');
  return money(m.amount * factor, m.currency);
}

/** Negative, zero or positive, like a sort comparator. Throws on different currencies. */
export function compareMoney(a: Money, b: Money): number {
  if (a.currency !== b.currency) {
    throw new TypeError(`Cannot compare ${a.currency} with ${b.currency}`);
  }
  return a.amount - b.amount;
}

/**
 * "NPR 95,000" / "USD 1,450" / "USD 1,450.50". The currency code always shows;
 * minor units only when they are not zero.
 */
export function formatMoney(m: Money, locale = 'en'): string {
  const unit = minorUnits[m.currency];
  const hasMinor = m.amount % unit !== 0;
  const n = new Intl.NumberFormat(locale, {
    minimumFractionDigits: hasMinor ? 2 : 0,
    maximumFractionDigits: hasMinor ? 2 : 0,
  }).format(m.amount / unit);
  return `${m.currency} ${n}`;
}

/**
 * The "from" price for a set of prices that may mix currencies: the cheapest
 * price in the currency most of them use (NPR wins a tie). Never converts.
 */
export function pickFromPrice(prices: Money[]): Money | null {
  if (prices.length === 0) return null;
  const counts = new Map<CurrencyCode, number>();
  for (const p of prices) counts.set(p.currency, (counts.get(p.currency) ?? 0) + 1);
  const main = [...counts.entries()].sort(
    (a, b) => b[1] - a[1] || currencyOrder.indexOf(a[0]) - currencyOrder.indexOf(b[0]),
  )[0]![0];
  const same = prices.filter((p) => p.currency === main);
  return same.reduce((min, p) => (p.amount < min.amount ? p : min));
}

/** Parses a major-unit amount typed by a user ("1500", "1,500") into Money, or null. */
export function parseMajor(input: string, currency: CurrencyCode): Money | null {
  const cleaned = input.replace(/[,\s]/g, '');
  if (!/^\d{1,9}$/.test(cleaned)) return null;
  return fromMajor(Number(cleaned), currency);
}
