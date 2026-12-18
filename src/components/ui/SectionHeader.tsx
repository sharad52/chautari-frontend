import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type SectionHeaderProps = {
  /** id for the heading, so the section can use aria-labelledby. */
  id: string;
  title: string;
  /** A short label above the title, for example "Explore". */
  eyebrow?: string;
  lead?: string;
  /** A link shown at the end, for example "See all". */
  action?: ReactNode;
  /** Light text for dark bands. */
  inverse?: boolean;
  className?: string;
};

/** The h2 and short intro at the top of a page section. */
export function SectionHeader({
  id,
  title,
  eyebrow,
  lead,
  action,
  inverse = false,
  className,
}: SectionHeaderProps) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-x-8 gap-y-4', className)}>
      <div className="max-w-2xl">
        {eyebrow ? (
          <p
            className={cn(
              'text-sm font-semibold tracking-[0.18em] uppercase',
              inverse ? 'text-marigold-400' : 'text-pipal-700',
            )}
          >
            {eyebrow}
          </p>
        ) : null}
        <h2
          id={id}
          className={cn(
            'font-display text-3xl font-semibold sm:text-4xl',
            eyebrow && 'mt-2',
            inverse && 'text-stone-50',
          )}
        >
          {title}
        </h2>
        {lead ? (
          <p className={cn('mt-3 text-lg', inverse ? 'text-pipal-100' : 'text-stone-700')}>
            {lead}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
