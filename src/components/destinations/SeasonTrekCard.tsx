import Link from 'next/link';
import { PriceTag } from '@/components/packages/PriceTag';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { cardLinkStyles, linkCardStyles } from '@/components/ui/cardStyles';
import { Icon } from '@/components/ui/Icon';
import { SampleDataBadge } from '@/components/ui/SampleDataBadge';
import type { Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import { seasonOrder, type SeasonTrip } from '@/lib/seasons';
import type { SeasonTrekDestination } from '@/server/public/overview';

export type SeasonTrekCardProps = {
  destination: SeasonTrekDestination;
  trip: SeasonTrip | null;
  t: Dictionary;
  className?: string;
};

/** One trek: its good seasons at a glance, then the next trip to book in one of them. */
export function SeasonTrekCard({ destination: d, trip, t, className }: SeasonTrekCardProps) {
  const l = t.whenToGo.trek;
  const tripId = `season-trip-${d.slug}`;
  return (
    <article className={cn(linkCardStyles, 'flex h-full flex-col p-card', className)}>
      <h3 className="font-display text-2xl leading-tight font-semibold">
        <Link href={`/destinations/${d.slug}`} className={cardLinkStyles}>
          {d.name}
        </Link>
      </h3>
      <p className="mt-1.5 flex gap-2 text-stone-700">
        <Icon name="route" className="mt-0.5 size-5 text-pipal-700" />
        <span>
          <span className="sr-only">{l.route}: </span>
          {t.destination.startEnd(d.startPoint, d.endPoint)}
        </span>
      </p>

      {/* Every season, always in the same place, so cards can be compared. */}
      <ul aria-label={l.seasons} className="mt-4 grid grid-cols-4 gap-1.5 text-center text-sm">
        {seasonOrder.map((s) => {
          const good = d.bestSeasons.includes(s);
          return (
            <li
              key={s}
              className={cn(
                'flex flex-col items-center gap-0.5 rounded-control border py-2',
                good
                  ? 'border-pipal-700 bg-pipal-100 font-semibold text-pipal-800'
                  : 'border-stone-200 text-stone-700',
              )}
            >
              {good ? (
                <Icon name="check" className="size-5" />
              ) : (
                <span aria-hidden="true" className="block h-5 leading-5">
                  –
                </span>
              )}
              {t.whenToGo.seasons[s].short}
              <span className="sr-only">: {good ? l.good : l.notBest}</span>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto pt-5">
        <div className="border-t border-stone-200 pt-4">
          {trip ? (
            <>
              <p className="text-sm text-stone-700">
                {trip.inSeason ? l.nextInSeason : l.nextAny}:{' '}
                <time
                  dateTime={trip.departure.startDate}
                  className="font-semibold whitespace-nowrap text-stone-900"
                >
                  {formatDate(trip.departure.startDate)}
                </time>
                <span className="block">
                  {t.whenToGo.seasons[trip.season].short}: {trip.inSeason ? l.good : l.notBest}
                </span>
              </p>
              {/* Both links sit above the trek link that covers the card. */}
              <Link
                id={tripId}
                href={`/packages/${trip.pkg.slug}`}
                className="relative z-10 inline-flex min-h-11 items-center rounded-control leading-snug font-semibold text-pipal-700 underline underline-offset-4 hover:text-pipal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
              >
                {trip.pkg.title}
              </Link>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <Icon name="user" className="size-5 text-pipal-700" />
                <span>
                  <span className="sr-only">{t.destination.packages.guide}: </span>
                  {trip.pkg.guide ? (
                    <>
                      <span className="font-semibold">{trip.pkg.guide.name}</span>,{' '}
                      {t.destination.guides.experience(trip.pkg.guide.yearsExperience)}
                    </>
                  ) : (
                    l.noGuide
                  )}
                </span>
                {trip.pkg.agency?.isSample ? <SampleDataBadge label={t.badges.sampleData} /> : null}
              </p>
              <PriceTag
                price={trip.pkg.pricePerPerson}
                suffix={t.price.perPerson}
                emptyLabel={t.price.noPackages}
                tone="plain"
                className="mt-3 flex"
              />
              <ButtonLink
                href={`/packages/${trip.pkg.slug}/book?departure=${encodeURIComponent(trip.departure.id)}`}
                variant="secondary"
                label={t.departure.book}
                aria-describedby={tripId}
                className="relative z-10 mt-4 w-full"
              />
            </>
          ) : (
            <p className="text-stone-700">{l.none}</p>
          )}
        </div>
      </div>
    </article>
  );
}
