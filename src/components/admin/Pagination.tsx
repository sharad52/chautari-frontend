import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/cn';

export type PaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  href: (page: number) => string;
};

const linkClass =
  'inline-flex min-h-11 items-center gap-1.5 rounded-full border border-stone-500 px-4 font-semibold text-pipal-800 hover:border-pipal-700 hover:bg-pipal-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600';

/** "Showing 21–40 of 63" with Previous and Next links. */
export function Pagination({ page, pageSize, total, totalPages, href }: PaginationProps) {
  const t = getDictionary('en').admin.table;
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav
      aria-label={t.pagination}
      className="flex flex-wrap items-center justify-between gap-3 text-stone-700"
    >
      <p aria-live="polite">{t.showing(from, to, total)}</p>
      {totalPages > 1 ? (
        <div className="flex gap-2">
          {page > 1 ? (
            <Link href={href(page - 1)} className={linkClass} rel="prev">
              <Icon name="arrowLeft" className="size-4" />
              {t.previous}
            </Link>
          ) : null}
          <span
            className={cn('inline-flex min-h-11 items-center px-2 font-semibold text-stone-900')}
          >
            {t.page(page)}
          </span>
          {page < totalPages ? (
            <Link href={href(page + 1)} className={linkClass} rel="next">
              {t.next}
              <Icon name="arrowRight" className="size-4" />
            </Link>
          ) : null}
        </div>
      ) : null}
    </nav>
  );
}
