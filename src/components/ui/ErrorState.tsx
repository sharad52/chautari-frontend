import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type ErrorStateProps = {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  headingLevel?: 1 | 2 | 3;
  className?: string;
};

/** Shown when loading data failed. The icon and heading say it is an error, not only the color. */
export function ErrorState({
  title,
  children,
  actions,
  headingLevel = 2,
  className,
}: ErrorStateProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div
      className={cn(
        'flex flex-col items-center rounded-card border border-brick-100 bg-brick-100 px-4 py-12 text-center sm:px-8',
        className,
      )}
    >
      <svg
        viewBox="0 0 24 24"
        className="size-10 text-brick-700"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M12 3 2.5 20h19L12 3Z" />
        <path d="M12 10v4.5M12 17.5v.01" />
      </svg>
      <Heading
        className={cn(
          'mt-4 font-display text-brick-700',
          headingLevel === 1 ? 'text-3xl sm:text-4xl' : 'text-2xl',
        )}
      >
        {title}
      </Heading>
      {children ? <div className="mt-3 max-w-prose text-stone-900">{children}</div> : null}
      {actions ? <div className="mt-6 flex flex-wrap justify-center gap-3">{actions}</div> : null}
    </div>
  );
}
