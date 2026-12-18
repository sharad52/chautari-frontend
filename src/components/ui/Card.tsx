import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export type CardProps = ComponentProps<'div'> & {
  /** Render as an article when the card is a self-contained item, such as a destination. */
  as?: 'div' | 'article' | 'section';
};

/** A paper surface resting on the page with a soft shadow. */
export function Card({ as: Tag = 'div', className, ...rest }: CardProps) {
  return (
    <Tag
      className={cn(
        'rounded-card border border-stone-200 bg-stone-25 p-5 shadow-soft sm:p-6',
        className,
      )}
      {...rest}
    />
  );
}
