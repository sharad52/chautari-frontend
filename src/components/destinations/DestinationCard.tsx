import Link from 'next/link';
import { PriceTag } from '@/components/packages/PriceTag';
import { Icon } from '@/components/ui/Icon';
import { Photo } from '@/components/ui/Photo';
import { PhotoPlaceholder } from '@/components/ui/PhotoPlaceholder';
import type { Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import type { Destination } from '@/types/domain';
import type { PhotoAsset } from '@/types/media';
import { DifficultyMeter } from './DifficultyMeter';

export type DestinationCardProps = {
  destination: Destination;
  regionName: string;
  photo: PhotoAsset | null;
  t: Dictionary;
  /** h2 on a page where the cards are the main list, h3 under a section heading. */
  headingLevel?: 2 | 3;
  className?: string;
};

/**
 * One destination in a grid. The title is the only link; it stretches over the
 * whole card so the card is clickable without nested links.
 */
export function DestinationCard({
  destination: d,
  regionName,
  photo,
  t,
  headingLevel = 3,
  className,
}: DestinationCardProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-card border border-stone-200 bg-stone-25 shadow-soft',
        'motion-safe:transition-[box-shadow,transform] motion-safe:duration-300 hover:shadow-lift motion-safe:hover:-translate-y-1',
        'has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-marigold-600',
        className,
      )}
    >
      <div className="relative">
        {photo ? (
          <Photo
            src={photo.src}
            alt={photo.alt}
            sizes="(min-width: 1024px) 368px, (min-width: 640px) 50vw, 100vw"
            imageClassName="motion-safe:transition-transform motion-safe:duration-700 group-hover:scale-105"
          />
        ) : (
          <PhotoPlaceholder label={d.name} className="rounded-none border-0" />
        )}
        <p className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-stone-50 px-3 py-1 text-sm font-semibold text-stone-900 shadow-soft">
          <Icon name="pin" className="size-4 text-pipal-700" />
          {regionName}
        </p>
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <Heading className="font-display text-2xl font-semibold">
          <Link
            href={`/destinations/${d.slug}`}
            className="after:absolute after:inset-0 group-hover:text-pipal-700 focus-visible:outline-none"
          >
            {d.name}
          </Link>
        </Heading>
        <p className="mt-2 line-clamp-2 text-stone-700">{d.summary}</p>

        <dl className="mt-5 mb-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-stone-900">
          <div className="flex items-center gap-1.5">
            <dt>
              <Icon name="calendar" className="size-4 text-pipal-700" />
              <span className="sr-only">{t.destinationCard.days}</span>
            </dt>
            <dd className="font-semibold tabular-nums">
              {t.units.days(d.typicalDays.min, d.typicalDays.max)}
            </dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt>
              <Icon name="mountain" className="size-4 text-pipal-700" />
              <span className="sr-only">{t.destinationCard.maxAltitude}</span>
            </dt>
            <dd className="font-semibold tabular-nums">
              {t.units.meters(formatNumber(d.maxAltitudeM))}
            </dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">{t.destinationCard.difficulty}</dt>
            <dd className="font-semibold">
              <DifficultyMeter level={d.difficulty} label={t.difficulty[d.difficulty]} />
            </dd>
          </div>
        </dl>

        <div className="mt-auto flex items-end justify-between gap-4 border-t border-stone-200 pt-4">
          <PriceTag
            price={d.fromPrice}
            prefix={t.price.from}
            suffix={t.price.perPerson}
            emptyLabel={t.price.noPackages}
            tone="plain"
          />
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-stone-300 text-pipal-700 motion-safe:transition-colors group-hover:border-pipal-700 group-hover:bg-pipal-700 group-hover:text-stone-50"
          >
            <Icon name="arrowRight" className="size-5" />
          </span>
        </div>
      </div>
    </article>
  );
}
