import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type SectionHeaderProps = {
  /** id for the heading, so the section can use aria-labelledby. */
  id: string;
  title: string;
  lead?: string;
  /** A link shown at the end, for example "See all". */
  action?: ReactNode;
  className?: string;
};

/** The h2 and short intro at the top of a page section. */
export function SectionHeader({ id, title, lead, action, className }: SectionHeaderProps) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-x-8 gap-y-3', className)}>
      <div className="max-w-prose">
        <h2 id={id} className="font-display text-3xl font-semibold sm:text-4xl">
          {title}
        </h2>
        {lead ? <p className="mt-2 text-lg text-stone-700">{lead}</p> : null}
      </div>
      {action}
    </div>
  );
}
