import Link from 'next/link';
import { cardCueStyles, cardLinkStyles, linkCardStyles } from '@/components/ui/cardStyles';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Icon, type IconName } from '@/components/ui/Icon';
import { SampleDataBadge } from '@/components/ui/SampleDataBadge';
import type { Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import type { Departure, Package } from '@/types/domain';
import { PriceTag } from './PriceTag';

/** What the card shows. The old sample catalog and the public API both fit it. */
export type PackageCardData = Pick<
  Package,
  'slug' | 'title' | 'durationDays' | 'groupSize' | 'pricePerPerson'
> & {
  /** The next date that can still be booked, or null. */
  nextDeparture: Departure | null;
  /** Null when the site sells its own trips (the public API has no agencies). */
  agency: { name: string; basedIn: string; isSample: boolean } | null;
  guide: { name: string; yearsExperience: number } | null;
};

export type PackageCardProps = {
  pkg: PackageCardData;
  t: Dictionary;
  /** Adds a button straight to the booking page, when there is an open date. */
  hasBooking?: boolean;
  /** For lists that mix destinations: where the trek goes, where it starts and ends. */
  route?: { name: string; ends: string };
  className?: string;
};

/** One package: who runs it, how long, next date and price per person. */
export function PackageCard({ pkg: p, t, hasBooking = false, route, className }: PackageCardProps) {
  const l = t.destination.packages;
  const next = p.nextDeparture;
  const canBook = hasBooking && next !== null;
  const titleId = `package-${p.slug}`;
  const facts: Array<{ icon: IconName; label: string; value: React.ReactNode }> = [
    { icon: 'clock', label: l.duration, value: t.units.days(p.durationDays, p.durationDays) },
    { icon: 'users', label: l.group, value: l.groupRange(p.groupSize.min, p.groupSize.max) },
    {
      icon: 'user',
      label: l.guide,
      value: p.guide ? (
        <>
          {p.guide.name}
          {route ? (
            <span className="block font-normal text-stone-700">
              {t.destination.guides.experience(p.guide.yearsExperience)}
            </span>
          ) : null}
        </>
      ) : (
        l.noGuide
      ),
    },
    {
      icon: 'calendar',
      label: l.nextDeparture,
      value: next ? (
        <>
          <time dateTime={next.startDate}>{formatDate(next.startDate)}</time>
          <span className="block font-normal text-stone-700">{l.seatsLeft(next.seatsLeft)}</span>
        </>
      ) : (
        l.noDeparture
      ),
    },
  ];
  return (
    // Laid out by its own width (container query), so it fits a full page or a side column.
    <article className={cn(linkCardStyles, '@container p-card', className)}>
      <div className="grid gap-6 @3xl:grid-cols-[1fr_auto]">
        <div>
          {p.agency ? (
            <p className="flex flex-wrap items-center gap-2 text-sm text-stone-700">
              <span>
                {l.agency}: <span className="font-semibold text-stone-900">{p.agency.name}</span>,{' '}
                {p.agency.basedIn}
              </span>
              {p.agency.isSample ? <SampleDataBadge label={t.badges.sampleData} /> : null}
            </p>
          ) : null}
          <h3 id={titleId} className="mt-2 font-display text-2xl leading-tight font-semibold">
            <Link href={`/packages/${p.slug}`} className={cardLinkStyles}>
              {p.title}
            </Link>
          </h3>
          {route ? (
            <p className="mt-2 flex gap-2">
              <Icon name="route" className="mt-0.5 size-5 text-pipal-700" />
              <span>
                <span className="sr-only">{l.route}: </span>
                <span className="font-semibold">{route.name}</span>{' '}
                <span className="block text-sm text-stone-700 @md:inline @md:text-base">
                  <span aria-hidden="true" className="hidden @md:inline">
                    ·{' '}
                  </span>
                  {route.ends}
                </span>
              </span>
            </p>
          ) : null}
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-stone-200 pt-4 text-sm @2xl:grid-cols-4">
            {facts.map((f) => (
              <div key={f.label} className="flex gap-2.5">
                <Icon name={f.icon} className="mt-0.5 size-5 text-pipal-700" />
                <div>
                  <dt className="text-stone-700">{f.label}</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums">{f.value}</dd>
                </div>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-stone-200 pt-4 @3xl:flex-col @3xl:border-t-0 @3xl:border-l @3xl:pt-0 @3xl:pl-6">
          <PriceTag
            price={p.pricePerPerson}
            suffix={t.price.perPerson}
            emptyLabel={t.price.noPackages}
            tone="plain"
            className="@3xl:items-end @3xl:text-right"
          />
          {canBook ? (
            // Above the title link that covers the card.
            <ButtonLink
              href={`/packages/${p.slug}/book`}
              variant="secondary"
              label={l.book}
              aria-describedby={titleId}
              className="relative z-10 w-full @md:w-auto"
            />
          ) : (
            <span
              aria-hidden="true"
              className={cn(
                cardCueStyles,
                'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-5 font-semibold',
              )}
            >
              {l.view}
              <Icon name="arrowRight" className="size-4" />
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
