import Link from 'next/link';
import { cn } from '@/lib/cn';

export type BreadcrumbItem = {
  label: string;
  /** Leave out on the last item: it is the current page. */
  href?: string;
};

export type BreadcrumbsProps = {
  /** Accessible name of the nav, for example "Breadcrumb". */
  label: string;
  items: BreadcrumbItem[];
  className?: string;
};

export function Breadcrumbs({ label, items, className }: BreadcrumbsProps) {
  return (
    <nav aria-label={label} className={cn('text-sm', className)}>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-stone-700">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${item.label}-${i}`} className="flex items-center gap-2">
              {item.href && !last ? (
                <Link
                  href={item.href}
                  className="inline-flex min-h-11 items-center rounded-control text-pipal-700 underline underline-offset-4 hover:text-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
                >
                  {item.label}
                </Link>
              ) : (
                <span aria-current={last ? 'page' : undefined}>{item.label}</span>
              )}
              {!last ? (
                <span aria-hidden="true" className="text-stone-500">
                  /
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
