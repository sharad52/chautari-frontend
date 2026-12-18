import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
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
  /** Light text, for breadcrumbs over a photo. */
  inverse?: boolean;
  className?: string;
};

export function Breadcrumbs({ label, items, inverse = false, className }: BreadcrumbsProps) {
  return (
    <nav aria-label={label} className={cn('text-sm', className)}>
      <ol
        className={cn(
          'flex flex-wrap items-center gap-x-1 gap-y-1',
          inverse ? 'text-stone-100' : 'text-stone-700',
        )}
      >
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${item.label}-${i}`} className="flex items-center gap-1">
              {item.href && !last ? (
                <Link
                  href={item.href}
                  className={cn(
                    'inline-flex min-h-11 items-center rounded-control px-1 font-semibold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2',
                    inverse
                      ? 'text-stone-50 focus-visible:outline-marigold-400'
                      : 'text-pipal-700 focus-visible:outline-marigold-600',
                  )}
                >
                  {item.label}
                </Link>
              ) : (
                <span aria-current={last ? 'page' : undefined} className="px-1">
                  {item.label}
                </span>
              )}
              {!last ? (
                <Icon
                  name="chevronRight"
                  className={cn('size-4', inverse ? 'text-stone-200' : 'text-stone-500')}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
