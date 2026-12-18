import type { Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';

export type WordmarkProps = {
  t: Dictionary;
  /** Light text, for dark green bands. */
  inverse?: boolean;
  className?: string;
};

/** The site name as one word, with its middle part picked out in color. */
export function Wordmark({ t, inverse = false, className }: WordmarkProps) {
  const [first, middle, last] = t.site.nameParts;
  return (
    <span
      className={cn(
        'font-display font-semibold tracking-tight whitespace-nowrap',
        inverse ? 'text-stone-50' : 'text-pipal-900',
        className,
      )}
    >
      {first}
      <span className={inverse ? 'text-marigold-400' : 'text-brick-600'}>{middle}</span>
      {last}
    </span>
  );
}
