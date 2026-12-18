const numberFormat = new Intl.NumberFormat('en');

/** 5364 → "5,364". Units and wording come from the dictionary. */
export function formatNumber(n: number): string {
  return numberFormat.format(n);
}
