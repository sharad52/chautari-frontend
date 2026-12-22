import Link from 'next/link';
import { PriceTag } from '@/components/packages/PriceTag';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { cardLinkStyles, linkCardStyles } from '@/components/ui/cardStyles';
import { Icon } from '@/components/ui/Icon';
import { SampleDataBadge } from '@/components/ui/SampleDataBadge';
import type { Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import { languageName } from '@/lib/format';
import type { Guide } from '@/types/domain';
import type { PackageCardData } from '@/components/packages/PackageCard';
import { GuideAvatar } from './GuideAvatar';

/** What the full guides list adds: where the guide walks and the next trip they lead. */
export type GuideTrips = {
  routes: string[];
  /** The soonest trip that can be booked, or null. */
  next: Pick<PackageCardData, 'slug' | 'title' | 'pricePerPerson' | 'nextDeparture'> | null;
  count: number;
};

/** What the card shows. The old sample catalog and the public API both fit it. */
/** `bio` is plain text here: the API's formatted bio goes through richTextToPlain first. */
export type GuideCardData = Pick<
  Guide,
  'slug' | 'name' | 'bio' | 'yearsExperience' | 'languages'
> & {
  photoUrl?: string | null;
  isSample: boolean;
};

export type GuideCardProps = {
  guide: GuideCardData;
  t: Dictionary;
  trips?: GuideTrips;
  className?: string;
};

/** A guide's name, experience, languages and short bio. No ratings or reviews. */
export function GuideCard({ guide: g, t, trips, className }: GuideCardProps) {
  const l = t.destination.guides;
  const c = t.guides.card;
  const next = trips?.next;
  const tripId = `trip-${g.slug}`;
  return (
    <article className={cn(linkCardStyles, 'flex h-full flex-col p-card', className)}>
      <div className="flex items-center gap-4">
        <GuideAvatar name={g.name} photoUrl={g.photoUrl} />
        <div className="min-w-0">
          <h3 className="font-display text-2xl leading-tight font-semibold">
            <Link href={`/guides/${g.slug}`} className={cardLinkStyles}>
              {g.name}
            </Link>
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-stone-700">
            {l.experience(g.yearsExperience)}
            {g.isSample ? <SampleDataBadge label={t.badges.sampleData} /> : null}
          </p>
        </div>
      </div>
      <p className="mt-4 text-stone-700">{g.bio}</p>
      {trips && trips.routes.length > 0 ? (
        <dl className="mt-4 flex gap-2 text-sm">
          <dt>
            <Icon name="route" className="size-5 text-pipal-700" />
            <span className="sr-only">{c.routes}</span>
          </dt>
          <dd className="font-semibold">{trips.routes.join(', ')}</dd>
        </dl>
      ) : null}
      <div className={cn(trips ? 'mt-3' : 'mt-auto pt-5')}>
        <div className={cn(!trips && 'border-t border-stone-200 pt-4')}>
          <p className="sr-only">{l.languages}:</p>
          <ul className="flex flex-wrap items-center gap-2">
            <li aria-hidden="true">
              <Icon name="languages" className="size-5 text-pipal-700" />
            </li>
            {g.languages.map((code) => (
              <li key={code}>
                <Badge label={languageName(code)} />
              </li>
            ))}
          </ul>
        </div>
      </div>
      {trips ? (
        <div className="mt-auto pt-5">
          <div className="border-t border-stone-200 pt-4">
            {next?.nextDeparture ? (
              <>
                <p className="text-sm text-stone-700">
                  {c.next(trips.count)}:{' '}
                  <time dateTime={next.nextDeparture.startDate} className="whitespace-nowrap">
                    {formatDate(next.nextDeparture.startDate)}
                  </time>
                </p>
                {/* Both links sit above the name link that covers the card. */}
                <Link
                  id={tripId}
                  href={`/packages/${next.slug}`}
                  className="relative z-10 inline-flex min-h-11 items-center rounded-control leading-snug font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
                >
                  {next.title}
                </Link>
                <PriceTag
                  price={next.pricePerPerson}
                  suffix={t.price.perPerson}
                  emptyLabel={t.price.noPackages}
                  tone="plain"
                  className="mt-1 flex"
                />
                <ButtonLink
                  href={`/packages/${next.slug}/book`}
                  variant="secondary"
                  label={t.destination.packages.book}
                  aria-describedby={tripId}
                  className="relative z-10 mt-4 w-full"
                />
              </>
            ) : (
              <p className="text-stone-700">{c.none}</p>
            )}
          </div>
        </div>
      ) : null}
    </article>
  );
}
