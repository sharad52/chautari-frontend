import { HimalayaMotif } from '@/components/ui/HimalayaMotif';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { formatDate } from '@/lib/dates';
import { formatMoney, multiplyMoney } from '@/lib/money';
import type { Money } from '@/types/domain';

export type BookingSidebarProps = {
  packageTitle: string;
  agencyName: string;
  durationDays: number;
  pricePerPerson: Money;
  departureDate: string | null;
  /** Null until the visitor has been asked. */
  people: number | null;
};

/** What is being booked so far, with the running total. Updated as each step changes. */
export function BookingSidebar({
  packageTitle,
  agencyName,
  durationDays,
  pricePerPerson,
  departureDate,
  people,
}: BookingSidebarProps) {
  const t = getDictionary('en');
  const s = t.booking.summary;
  const validPeople = people !== null && Number.isInteger(people) && people >= 1;
  const notChosen = <span className="font-normal text-stone-700">{s.notChosen}</span>;
  return (
    <aside
      aria-label={s.title}
      className="overflow-hidden rounded-card border border-stone-200 bg-stone-25 shadow-soft"
    >
      <div className="relative isolate overflow-hidden bg-pipal-900 p-card text-stone-50">
        <HimalayaMotif className="absolute -right-6 -bottom-8 -z-10 size-32 text-pipal-800" />
        <p className="font-semibold text-marigold-400">{s.title}</p>
        <p className="mt-1 text-balance font-display text-xl font-semibold">{packageTitle}</p>
        <p className="mt-1 text-sm text-pipal-100">
          {agencyName} · {t.units.days(durationDays, durationDays)}
        </p>
      </div>
      <dl className="grid gap-3 p-card text-sm">
        <div className="flex items-center justify-between gap-4">
          <dt className="flex items-center gap-2 text-stone-700">
            <Icon name="calendar" className="size-4 text-pipal-700" />
            {s.date}
          </dt>
          <dd className="font-semibold">
            {departureDate ? (
              <time dateTime={departureDate}>{formatDate(departureDate)}</time>
            ) : (
              notChosen
            )}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="flex items-center gap-2 text-stone-700">
            <Icon name="users" className="size-4 text-pipal-700" />
            {s.people}
          </dt>
          <dd className="font-semibold tabular-nums">
            {people === null ? notChosen : validPeople ? people : '—'}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="flex items-center gap-2 text-stone-700">
            <Icon name="tag" className="size-4 text-pipal-700" />
            {s.perPerson}
          </dt>
          <dd className="font-semibold tabular-nums">{formatMoney(pricePerPerson)}</dd>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-stone-200 pt-4">
          <dt className="font-semibold text-stone-900">{s.total}</dt>
          <dd className="font-display text-2xl font-semibold tabular-nums">
            {validPeople ? formatMoney(multiplyMoney(pricePerPerson, people)) : '—'}
          </dd>
        </div>
      </dl>
      <p className="flex gap-2 border-t border-stone-200 bg-stone-100 px-6 py-4 text-sm text-stone-700">
        <Icon name="shield" className="mt-0.5 size-4 text-pipal-700" />
        {s.note}
      </p>
    </aside>
  );
}
