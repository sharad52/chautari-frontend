import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { ChautariMotif } from './ChautariMotif';

export type EmptyStateProps = {
  title: string;
  children?: ReactNode;
  /** Buttons or links shown under the text. */
  actions?: ReactNode;
  /** Use 1 when the empty state is the whole page (for example not-found). */
  headingLevel?: 1 | 2 | 3;
  className?: string;
};

/** Shown when there is nothing to list: no matches, no page, no data. */
export function EmptyState({
  title,
  children,
  actions,
  headingLevel = 2,
  className,
}: EmptyStateProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div
      className={cn(
        'flex flex-col items-center rounded-card border border-dashed border-stone-200 px-4 py-12 text-center sm:px-8',
        className,
      )}
    >
      <ChautariMotif className="size-20 text-stone-500" />
      <Heading
        className={cn(
          'mt-4 font-display',
          headingLevel === 1 ? 'text-3xl sm:text-4xl' : 'text-2xl',
        )}
      >
        {title}
      </Heading>
      {children ? <div className="mt-3 max-w-prose text-stone-700">{children}</div> : null}
      {actions ? <div className="mt-6 flex flex-wrap justify-center gap-3">{actions}</div> : null}
    </div>
  );
}
