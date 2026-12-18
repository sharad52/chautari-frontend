import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';
import type { Money } from '@/types/domain';

export type PriceTagProps = {
  price: Money | null;
  /** "From" for a destination's cheapest package; leave out for an exact package price. */
  prefix?: string;
  suffix?: string;
  /** Shown when price is null, for example "No packages yet". */
  emptyLabel: string;
  size?: 'sm' | 'lg';
  /** chip: marigold pill that catches the eye. plain: large figure for price panels. */
  tone?: 'chip' | 'plain';
  className?: string;
};

/** A price with its currency, never converted. Marigold marks it as the thing to find. */
export function PriceTag({
  price,
  prefix,
  suffix,
  emptyLabel,
  size = 'sm',
  tone = 'chip',
  className,
}: PriceTagProps) {
  if (!price) {
    return <span className={cn('text-sm text-stone-700', className)}>{emptyLabel}</span>;
  }
  if (tone === 'plain') {
    return (
      <span className={cn('inline-flex flex-col text-stone-900', className)}>
        {prefix ? (
          <span className="text-sm font-semibold tracking-[0.14em] text-stone-700 uppercase">
            {prefix}
          </span>
        ) : null}
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span
            className={cn(
              'font-display font-semibold tabular-nums',
              size === 'lg' ? 'text-4xl' : 'text-2xl',
            )}
          >
            {formatMoney(price)}
          </span>
          {suffix ? <span className="text-stone-700">{suffix}</span> : null}
        </span>
      </span>
    );
  }
  return (
    <span
      className={cn(
        'inline-flex flex-wrap items-baseline gap-x-1.5 rounded-full bg-marigold-100 px-3 py-1 text-stone-900 ring-1 ring-marigold-400/60',
        className,
      )}
    >
      {prefix ? <span className="text-sm">{prefix}</span> : null}
      <span className={cn('font-semibold tabular-nums', size === 'lg' ? 'text-2xl' : 'text-base')}>
        {formatMoney(price)}
      </span>
      {suffix ? <span className="text-sm">{suffix}</span> : null}
    </span>
  );
}
