import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export type CardProps = ComponentProps<'div'> & {
  /** Render as an article when the card is a self-contained item, such as a destination. */
  as?: 'div' | 'article' | 'section';
};

/** A raised stone surface. No shadow: shadows are kept for real elevation. */
export function Card({ as: Tag = 'div', className, ...rest }: CardProps) {
  return (
    <Tag
      className={cn('rounded-card border border-stone-200 bg-stone-100 p-4 sm:p-6', className)}
      {...rest}
    />
  );
}
