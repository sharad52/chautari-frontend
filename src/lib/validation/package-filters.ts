import { currencyOrder } from '@/lib/money';
import type { CurrencyCode } from '@/types/domain';
import type { SearchParamsRecord } from './destination-filters';

/** Trip lengths on offer, in days, both ends included. */
export const packageLengths = {
  short: { min: 1, max: 9 },
  medium: { min: 10, max: 12 },
  long: { min: 13, max: Infinity },
} as const;
export type PackageLength = keyof typeof packageLengths;
export const packageLengthKeys = Object.keys(packageLengths) as PackageLength[];

export type PackageFilters = {
  /** Destination slug. */
  destination: string | null;
  length: PackageLength | null;
  currency: CurrencyCode | null;
};

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? '';
}

/**
 * Reads ?destination=, ?length= and ?currency= from the URL. Values that are not
 * on offer are dropped, so a bad link shows all packages.
 */
export function parsePackageFilters(
  params: SearchParamsRecord,
  destinationSlugs: string[],
): PackageFilters {
  const destination = first(params.destination).toLowerCase();
  const length = first(params.length).toLowerCase();
  const currency = first(params.currency).toUpperCase();
  return {
    destination: destinationSlugs.includes(destination) ? destination : null,
    length: packageLengthKeys.find((k) => k === length) ?? null,
    currency: currencyOrder.find((c) => c === currency) ?? null,
  };
}

export function countPackageFilters(f: PackageFilters): number {
  return Object.values(f).filter((v) => v !== null).length;
}

/** Length and currency only: the destination is matched by id on the page. */
export function matchesLengthAndCurrency(
  p: { durationDays: number; pricePerPerson: { currency: CurrencyCode } },
  f: PackageFilters,
): boolean {
  const range = f.length ? packageLengths[f.length] : null;
  return (
    (!range || (p.durationDays >= range.min && p.durationDays <= range.max)) &&
    (!f.currency || p.pricePerPerson.currency === f.currency)
  );
}
