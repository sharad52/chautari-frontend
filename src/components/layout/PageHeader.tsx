import type { ReactNode } from 'react';
import { HimalayaMotif } from '@/components/ui/HimalayaMotif';
import { VideoButton } from '@/components/ui/VideoButton';
import { cn } from '@/lib/cn';
import type { PageVideo } from '@/lib/site-settings';
import { Breadcrumbs, type BreadcrumbItem } from './Breadcrumbs';

export type PageHeaderProps = {
  title: string;
  eyebrow?: string;
  lead?: ReactNode;
  breadcrumbs: { label: string; items: BreadcrumbItem[]; parentOnPhones?: boolean };
  /** Extra content under the lead, such as a notice. */
  children?: ReactNode;
  /** Narrow pages (booking, lookup) use a narrower column. */
  width?: 'wide' | 'narrow';
  /** A video from the site settings: a Watch button beside the title opens it in a pop-up. */
  video?: PageVideo | undefined;
  className?: string;
};

/**
 * The band at the top of inner pages: breadcrumbs, h1 and lead on stone, with
 * the motif as a watermark. Kept short so the page's content starts high.
 */
export function PageHeader({
  title,
  eyebrow,
  lead,
  breadcrumbs,
  children,
  width = 'wide',
  video,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        'relative isolate overflow-hidden border-b border-stone-200 bg-stone-100',
        className,
      )}
    >
      <HimalayaMotif className="absolute -top-16 -right-10 -z-10 hidden size-80 text-stone-200 lg:block" />
      <div
        className={cn(
          'mx-auto px-4 pt-2 pb-5 sm:px-6 sm:pt-4 sm:pb-8',
          width === 'wide' ? 'max-w-6xl' : 'max-w-3xl',
        )}
      >
        <Breadcrumbs {...breadcrumbs} />
        <div className="md:flex md:items-end md:justify-between md:gap-8">
          <div className="min-w-0">
            {eyebrow ? (
              <p className="mt-2 text-sm font-semibold tracking-[0.18em] text-pipal-700 uppercase sm:mt-4">
                {eyebrow}
              </p>
            ) : null}
            <h1
              className={cn(
                'font-display text-title font-semibold sm:text-title-lg',
                eyebrow ? 'mt-1' : 'mt-2 sm:mt-4',
              )}
            >
              {title}
            </h1>
            {lead ? (
              <div className="mt-2 max-w-2xl text-lg text-stone-700 sm:mt-3">{lead}</div>
            ) : null}
          </div>
          {video ? (
            <VideoButton video={video} className="mt-4 shrink-0 md:mt-0 md:max-w-xs" />
          ) : null}
        </div>
        {children}
      </div>
    </header>
  );
}
