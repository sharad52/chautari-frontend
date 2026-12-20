import type { ReactNode } from 'react';
import { HimalayaMotif } from '@/components/ui/HimalayaMotif';
import { cn } from '@/lib/cn';
import { Breadcrumbs, type BreadcrumbItem } from './Breadcrumbs';

export type PageHeaderProps = {
  title: string;
  eyebrow?: string;
  lead?: ReactNode;
  breadcrumbs: { label: string; items: BreadcrumbItem[] };
  /** Extra content under the lead, such as a notice. */
  children?: ReactNode;
  /** Narrow pages (booking, lookup) use a narrower column. */
  width?: 'wide' | 'narrow';
  className?: string;
};

/** The band at the top of inner pages: breadcrumbs, h1 and lead, with the motif as a watermark. */
export function PageHeader({
  title,
  eyebrow,
  lead,
  breadcrumbs,
  children,
  width = 'wide',
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        'relative isolate overflow-hidden border-b border-stone-200 bg-stone-100',
        className,
      )}
    >
      <HimalayaMotif className="absolute -top-10 -right-10 -z-10 hidden size-96 text-stone-200 lg:block" />
      <div
        className={cn(
          'mx-auto px-4 pt-2 pb-6 sm:px-6 sm:pt-6 sm:pb-12',
          width === 'wide' ? 'max-w-6xl' : 'max-w-3xl',
        )}
      >
        <Breadcrumbs label={breadcrumbs.label} items={breadcrumbs.items} />
        {eyebrow ? (
          <p className="mt-2 text-sm font-semibold sm:mt-6 tracking-[0.18em] text-pipal-700 uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1
          className={cn(
            'font-display text-title font-semibold sm:text-title-lg',
            eyebrow ? 'mt-2' : 'mt-2 sm:mt-6',
          )}
        >
          {title}
        </h1>
        {lead ? <div className="mt-2 max-w-2xl text-lg sm:mt-4 text-stone-700">{lead}</div> : null}
        {children}
      </div>
    </header>
  );
}
