import { EmptyState as AstryxEmptyState } from '@astryxdesign/core/EmptyState';
import type { ReactNode } from 'react';
import { Card } from './Card';
import { ChautariMotif } from './ChautariMotif';

export type EmptyStateProps = {
  title: string;
  description?: string;
  /** Buttons or links shown under the text. */
  actions?: ReactNode;
  /** Use 1 when the empty state is the whole page (for example not-found). */
  headingLevel?: 1 | 2 | 3;
  className?: string;
};

/** Shown when there is nothing to list: no matches, no page, no data. */
export function EmptyState({
  title,
  description,
  actions,
  headingLevel = 2,
  className,
}: EmptyStateProps) {
  return (
    <Card padding={10} elevation="none" className={className}>
      <AstryxEmptyState
        title={title}
        description={description}
        headingLevel={headingLevel}
        actions={actions}
        icon={
          <span className="flex size-24 items-center justify-center rounded-full bg-pipal-100 text-pipal-700">
            <ChautariMotif className="size-14" />
          </span>
        }
      />
    </Card>
  );
}
