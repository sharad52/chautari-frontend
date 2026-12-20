import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon } from './Icon';

export type FilterFoldProps = {
  /** The line that opens the filters, with how many are on. */
  label: string;
  children: ReactNode;
  className?: string;
};

/**
 * Filters folded behind one line on phones and tablets, always open from lg
 * (globals.css). A plain <details>, so it works without JavaScript.
 */
export function FilterFold({ label, children, className }: FilterFoldProps) {
  return (
    <details className={cn('filter-fold group', className)}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-control font-semibold text-pipal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 [&::-webkit-details-marker]:hidden">
        {label}
        <Icon
          name="chevronRight"
          className="size-5 rotate-90 group-open:-rotate-90 motion-safe:transition-transform"
        />
      </summary>
      {children}
    </details>
  );
}
