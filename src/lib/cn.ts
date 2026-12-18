/** Joins class names, skipping falsy values. Deliberately tiny: no merging of conflicting classes. */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
