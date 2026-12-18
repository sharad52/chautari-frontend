import Link from 'next/link';
import { SampleDataBadge } from '@/components/ui/SampleDataBadge';
import type { Dictionary } from '@/i18n';
import type { PackageSummary } from '@/lib/api/types';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import { PriceTag } from './PriceTag';

export type PackageCardProps = {
  pkg: PackageSummary;
  t: Dictionary;
  className?: string;
};

/** One package on a destination page: who runs it, how long, next date and price per person. */
export function PackageCard({ pkg: p, t, className }: PackageCardProps) {
  const l = t.destination.packages;
  const next = p.nextDeparture;
  return (
    <article
      className={cn(
        'relative grid gap-4 rounded-card border border-stone-200 bg-stone-100 p-4 sm:p-6 md:grid-cols-[1fr_auto]',
        'hover:border-pipal-600 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-marigold-600',
        className,
      )}
    >
      <div>
        <h3 className="font-display text-xl font-semibold">
          <Link
            href={`/packages/${p.slug}`}
            className="after:absolute after:inset-0 hover:text-pipal-700 focus-visible:outline-none"
          >
            {p.title}
          </Link>
        </h3>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-stone-700">
          <span>
            {l.agency}: <span className="font-semibold text-stone-900">{p.agency.name}</span>,{' '}
            {p.agency.basedIn}
          </span>
          {p.agency.isSample ? <SampleDataBadge label={t.badges.sampleData} /> : null}
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-stone-700">{l.duration}</dt>
            <dd className="font-semibold tabular-nums">
              {t.units.days(p.durationDays, p.durationDays)}
            </dd>
          </div>
          <div>
            <dt className="text-stone-700">{l.group}</dt>
            <dd className="font-semibold tabular-nums">
              {l.groupRange(p.groupSize.min, p.groupSize.max)}
            </dd>
          </div>
          <div>
            <dt className="text-stone-700">{l.guide}</dt>
            <dd className="font-semibold">{p.guide?.name ?? l.noGuide}</dd>
          </div>
          <div>
            <dt className="text-stone-700">{l.nextDeparture}</dt>
            <dd className="font-semibold">
              {next ? (
                <>
                  <time dateTime={next.startDate}>{formatDate(next.startDate)}</time>
                  <span className="block font-normal text-stone-700">
                    {l.seatsLeft(next.seatsLeft)}
                  </span>
                </>
              ) : (
                l.noDeparture
              )}
            </dd>
          </div>
        </dl>
      </div>
      <div className="flex flex-col items-start gap-2 md:items-end md:justify-between">
        <PriceTag
          price={p.pricePerPerson}
          suffix={t.price.perPerson}
          emptyLabel={t.price.noPackages}
          size="lg"
        />
        <span aria-hidden="true" className="font-semibold text-pipal-700">
          {l.view} →
        </span>
      </div>
    </article>
  );
}
