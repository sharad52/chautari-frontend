import Link from 'next/link';
import { Icon, type IconName } from '@/components/ui/Icon';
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

/** One package: who runs it, how long, next date and price per person. */
export function PackageCard({ pkg: p, t, className }: PackageCardProps) {
  const l = t.destination.packages;
  const next = p.nextDeparture;
  const facts: Array<{ icon: IconName; label: string; value: React.ReactNode }> = [
    { icon: 'clock', label: l.duration, value: t.units.days(p.durationDays, p.durationDays) },
    { icon: 'users', label: l.group, value: l.groupRange(p.groupSize.min, p.groupSize.max) },
    { icon: 'user', label: l.guide, value: p.guide?.name ?? l.noGuide },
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
    <article
      className={cn(
        'group @container relative rounded-card border border-stone-200 bg-stone-25 p-5 shadow-soft sm:p-6',
        'motion-safe:transition-shadow hover:shadow-lift has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-marigold-600',
        className,
      )}
    >
      <div className="grid gap-6 @3xl:grid-cols-[1fr_auto]">
        <div>
          <p className="flex flex-wrap items-center gap-2 text-sm text-stone-700">
            <span>
              {l.agency}: <span className="font-semibold text-stone-900">{p.agency.name}</span>,{' '}
              {p.agency.basedIn}
            </span>
            {p.agency.isSample ? <SampleDataBadge label={t.badges.sampleData} /> : null}
          </p>
          <h3 className="mt-2 font-display text-2xl font-semibold">
            <Link
              href={`/packages/${p.slug}`}
              className="after:absolute after:inset-0 group-hover:text-pipal-700 focus-visible:outline-none"
            >
              {p.title}
            </Link>
          </h3>
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 text-sm @2xl:grid-cols-4">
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
        <div className="flex items-end justify-between gap-4 border-t border-stone-200 pt-4 @3xl:flex-col @3xl:border-t-0 @3xl:border-l @3xl:pt-0 @3xl:pl-6">
          <PriceTag
            price={p.pricePerPerson}
            suffix={t.price.perPerson}
            emptyLabel={t.price.noPackages}
            tone="plain"
            className="@3xl:items-end @3xl:text-right"
          />
          <span
            aria-hidden="true"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-pipal-700 px-5 font-semibold text-stone-50 shadow-soft motion-safe:transition-colors group-hover:bg-pipal-800"
          >
            {l.view}
            <Icon name="arrowRight" className="size-4" />
          </span>
        </div>
      </div>
    </article>
  );
}
