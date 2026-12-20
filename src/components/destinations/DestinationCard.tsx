import Link from 'next/link';
import { PriceTag } from '@/components/packages/PriceTag';
import { cardCueStyles, cardLinkStyles, linkCardStyles } from '@/components/ui/cardStyles';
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
    <article className={cn(linkCardStyles, 'flex h-full flex-col overflow-hidden', className)}>
      {photo ? (
        <Photo
          src={photo.src}
          alt={photo.alt}
          sizes="(min-width: 1024px) 368px, (min-width: 640px) 50vw, 100vw"
        />
      ) : (
        <PhotoPlaceholder label={d.name} className="rounded-none border-0" />
      )}

      <div className="flex flex-1 flex-col p-card">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-pipal-700">
          <Icon name="pin" className="size-4" />
          {regionName}
        </p>
        <Heading className="mt-1.5 font-display text-2xl leading-tight font-semibold">
          <Link href={`/destinations/${d.slug}`} className={cardLinkStyles}>
            {d.name}
          </Link>
        </Heading>
        <p className="mt-2 line-clamp-2 text-stone-700">{d.summary}</p>

        <dl className="mt-auto flex flex-wrap gap-x-5 gap-y-2 pt-5 text-sm text-stone-900">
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

        <div className="mt-4 flex items-end justify-between gap-4 border-t border-stone-200 pt-4">
          <PriceTag
            price={d.fromPrice}
            prefix={t.price.from}
            suffix={t.price.perPerson}
            emptyLabel={t.price.noPackages}
            tone="plain"
          />
          <span
            aria-hidden="true"
            className={cn(
              cardCueStyles,
              'flex size-11 shrink-0 items-center justify-center rounded-full',
            )}
          >
            <Icon name="arrowRight" className="size-5" />
          </span>
        </div>
      </div>
    </article>
  );
}
