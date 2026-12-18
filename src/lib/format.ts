const numberFormat = new Intl.NumberFormat('en');

/** 5364 → "5,364". Units and wording come from the dictionary. */
export function formatNumber(n: number): string {
  return numberFormat.format(n);
}

const languageNames = new Intl.DisplayNames(['en'], { type: 'language' });

/** 'ne' → 'Nepali'. Falls back to the code itself. */
export function languageName(code: string): string {
  try {
    return languageNames.of(code) ?? code;
  } catch {
    return code;
  }
}
