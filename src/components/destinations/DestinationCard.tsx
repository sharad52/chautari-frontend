import Link from 'next/link';
import { Photo } from '@/components/ui/Photo';
import type { FeaturedDestination } from '@/content/home';
import type { Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { DifficultyMeter } from './DifficultyMeter';

export type DestinationCardProps = {
  destination: FeaturedDestination;
  t: Dictionary;
  className?: string;
};

/**
 * One destination in a grid. The title is the only link; it stretches over the
 * whole card so the card is clickable without nested links.
 */
export function DestinationCard({ destination: d, t, className }: DestinationCardProps) {
  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-card border border-stone-200 bg-stone-100',
        'has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-marigold-600',
        className,
      )}
    >
      <Photo
        src={d.photo.src}
        alt={d.photo.alt}
        sizes="(min-width: 1024px) 368px, (min-width: 640px) 50vw, 100vw"
        imageClassName="motion-safe:transition-transform motion-safe:duration-500 group-hover:scale-105"
      />
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <p className="text-sm font-semibold text-stone-700">{d.regionName}</p>
        <h3 className="mt-1 font-display text-2xl font-semibold">
          <Link
            href={`/destinations/${d.slug}`}
            className="after:absolute after:inset-0 hover:text-pipal-700 focus-visible:outline-none"
          >
            {d.name}
          </Link>
        </h3>
        <p className="mt-2 mb-5 text-stone-700">{d.summary}</p>
        <dl className="mt-auto grid grid-cols-3 gap-3 border-t border-stone-200 pt-4 text-sm">
          <div>
            <dt className="text-stone-700">{t.destinationCard.days}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">
              {t.units.days(d.typicalDays.min, d.typicalDays.max)}
            </dd>
          </div>
          <div>
            <dt className="text-stone-700">{t.destinationCard.maxAltitude}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums">
              {t.units.meters(formatNumber(d.maxAltitudeM))}
            </dd>
          </div>
          <div>
            <dt className="text-stone-700">{t.destinationCard.difficulty}</dt>
            <dd className="mt-0.5 font-semibold">
              <DifficultyMeter level={d.difficulty} label={t.difficulty[d.difficulty]} />
            </dd>
          </div>
        </dl>
      </div>
    </article>
  );
}
