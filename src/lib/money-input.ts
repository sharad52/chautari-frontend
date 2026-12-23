/**
 * Prices as the owner types them ("1,250.50") ↔ integer minor units (125050).
 * Read as text, digit by digit: never parseFloat, never rounded. NPR and USD
 * both have two decimal places (paisa, cents). Currencies are never converted.
 */

/** The contract's limit for a price: 1,000,000.00 in either currency. */
export const MAX_PRICE_MINOR = 100_000_000;

export type MoneyInputError = 'format' | 'decimals' | 'range';
export type MoneyInputResult = { ok: true; amount: number } | { ok: false; error: MoneyInputError };

/** Whole part: plain digits, or digits grouped in threes by commas. Then an optional fraction. */
const PATTERN = /^(\d+|\d{1,3}(?:,\d{3})+)(?:\.(\d+))?$/;

export function parseMoneyInput(text: string): MoneyInputResult {
  const match = PATTERN.exec(text.trim());
  if (!match) return { ok: false, error: 'format' };
  const whole = (match[1] ?? '').replace(/,/g, '').replace(/^0+(?=\d)/, '');
  const fraction = match[2] ?? '';
  if (fraction.length > 2) return { ok: false, error: 'decimals' };
  // Compare as text first, so a very long number never becomes an unsafe integer.
  if (whole.length > String(MAX_PRICE_MINOR / 100).length) return { ok: false, error: 'range' };
  const amount = Number(whole + fraction.padEnd(2, '0'));
  if (amount < 1 || amount > MAX_PRICE_MINOR) return { ok: false, error: 'range' };
  return { ok: true, amount };
}

/** 125000 → "1250", 125050 → "1250.50": what the owner would type, without commas. */
export function minorToInput(amount: number): string {
  const whole = Math.floor(amount / 100);
  const cents = amount % 100;
  return cents === 0 ? String(whole) : `${whole}.${String(cents).padStart(2, '0')}`;
}
