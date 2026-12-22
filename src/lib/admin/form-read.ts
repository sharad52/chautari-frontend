import type { ImageRef } from '@/lib/schemas';

/**
 * Reads posted admin form data as the owner typed it. Field names are API
 * paths (`days.2.title`, `coverImage.alt`), so server and backend errors land
 * on the right field.
 */
export function formReader(fd: FormData) {
  const str = (name: string): string => {
    const v = fd.get(name);
    return typeof v === 'string' ? v : '';
  };
  const all = (name: string): string[] =>
    fd.getAll(name).filter((v): v is string => typeof v === 'string');
  const image = (prefix: string): ImageRef | null => {
    const mediaId = str(`${prefix}.mediaId`).trim();
    return mediaId ? { mediaId, alt: str(`${prefix}.alt`) } : null;
  };
  /** The row numbers posted under `${prefix}.N.${field}`, in order, at most `max`. */
  const indexes = (prefix: string, field: string, max: number): number[] => {
    const re = new RegExp(`^${prefix.replace(/\./g, '\\.')}\\.(\\d{1,3})\\.${field}$`);
    return [...new Set([...fd.keys()].flatMap((k) => re.exec(k)?.[1] ?? []))]
      .map(Number)
      .sort((x, y) => x - y)
      .slice(0, max);
  };
  return { str, all, image, indexes };
}

/** '' becomes undefined (so "required" is reported); anything else must be a whole number. */
export const whole = (s: string): number | undefined =>
  s.trim() === '' ? undefined : /^-?\d+$/.test(s.trim()) ? Number(s) : Number.NaN;

/** Like `whole`, but '' becomes null, for optional numbers. */
export const optionalWhole = (s: string): number | null =>
  s.trim() === '' ? null : (whole(s) ?? null);

/** '' becomes null; "5.5" and "5,5" are read as 5.5; anything else is NaN. No exponent forms. */
export const optionalDecimal = (s: string): number | null => {
  const t = s.trim().replace(',', '.');
  if (t === '') return null;
  return /^-?\d{1,6}(\.\d{1,3})?$/.test(t) ? Number(t) : Number.NaN;
};

/** '' becomes undefined; otherwise like `optionalDecimal`. */
export const decimal = (s: string): number | undefined => {
  const n = optionalDecimal(s);
  return n === null ? undefined : n;
};

/** Numbers shown back in the form exactly, and empty for null. */
export const numText = (n: number | null | undefined): string => (n == null ? '' : String(n));
