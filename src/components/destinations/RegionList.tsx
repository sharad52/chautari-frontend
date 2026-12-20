import Image from 'next/image';
import Link from 'next/link';
import { HimalayaMotif } from '@/components/ui/HimalayaMotif';
import { swipeItemStyles, swipeRowStyles } from '@/components/ui/cardStyles';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';
import type { Region } from '@/types/domain';
import type { PhotoAsset } from '@/types/media';

export type RegionTile = Region & { photo: PhotoAsset | null; trekCount: number };

export type RegionListProps = {
  regions: RegionTile[];
  treksLabel: (n: number) => string;
  className?: string;
};

/** Regions as photo tiles linking into the destinations list, filtered by region. */
export function RegionList({ regions, treksLabel, className }: RegionListProps) {
  return (
    <ul className={cn(swipeRowStyles, 'lg:grid-cols-5 lg:gap-4', className)}>
      {regions.map((r) => (
        <li
          key={r.slug}
          className={cn(
            swipeItemStyles,
            'group relative isolate flex aspect-4/3 flex-col justify-end overflow-hidden rounded-card bg-pipal-900 shadow-soft has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-marigold-600 lg:aspect-3/4',
          )}
        >
          {r.photo ? (
            <Image
              src={r.photo.src}
              alt=""
              fill
              sizes="(min-width: 1024px) 220px, (min-width: 640px) 50vw, 100vw"
              placeholder="blur"
              className="-z-20 object-cover motion-safe:transition-transform motion-safe:duration-700 group-hover:scale-105"
            />
          ) : (
            <HimalayaMotif className="absolute inset-0 -z-20 m-auto size-24 text-pipal-800" />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-linear-to-t from-stone-900/95 via-stone-900/75 to-stone-900/0"
          />
          <div className="p-5 text-stone-50">
            <p className="text-sm font-semibold text-marigold-400">{treksLabel(r.trekCount)}</p>
            <h3 className="mt-1 flex items-center justify-between gap-2 font-display text-xl font-semibold text-stone-50 lg:text-[1.35rem]">
              <Link
                href={`/destinations?region=${r.slug}`}
                className="after:absolute after:inset-0 focus-visible:outline-none"
              >
                {r.name}
              </Link>
              <Icon
                name="arrowRight"
                className="size-5 motion-safe:transition-transform group-hover:translate-x-1"
              />
            </h3>
            <p className="mt-1 line-clamp-2 text-sm text-stone-100">{r.summary}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
