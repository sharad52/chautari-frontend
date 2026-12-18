import Link from 'next/link';
import type { HomeRegion } from '@/content/home';
import { cn } from '@/lib/cn';

export type RegionListProps = {
  regions: HomeRegion[];
  className?: string;
};

/** Regions as links into the destinations list, filtered by region. */
export function RegionList({ regions, className }: RegionListProps) {
  return (
    <ul className={cn('grid gap-3 sm:grid-cols-2 lg:grid-cols-5', className)}>
      {regions.map((r) => (
        <li
          key={r.slug}
          className="group relative flex flex-col rounded-card border border-stone-200 bg-stone-50 p-4 hover:border-pipal-600 hover:bg-pipal-100 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-marigold-600"
        >
          <h3 className="flex items-center justify-between gap-2 font-display text-xl font-semibold">
            <Link
              href={`/destinations?region=${r.slug}`}
              className="after:absolute after:inset-0 focus-visible:outline-none"
            >
              {r.name}
            </Link>
            <svg
              viewBox="0 0 16 16"
              className="size-4 shrink-0 text-pipal-700 motion-safe:transition-transform group-hover:translate-x-0.5"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              aria-hidden="true"
              focusable="false"
            >
              <path d="M3 8h10M9 4l4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </h3>
          <p className="mt-1 text-sm text-stone-700">{r.summary}</p>
        </li>
      ))}
    </ul>
  );
}
