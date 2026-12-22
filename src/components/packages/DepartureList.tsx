import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/ButtonLink';
import type { Dictionary } from '@/i18n';
import { bookableFirst, departureBlockReason, smallestParty } from '@/lib/booking-rules';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import type { Departure, Package } from '@/types/domain';

export type DepartureListProps = {
  departures: Departure[];
  packageSlug: string;
  groupSize: Package['groupSize'];
  /** 'YYYY-MM-DD' in Nepal time. */
  today: string;
  t: Dictionary;
  className?: string;
};

const tones: Record<'open' | 'past_departure' | 'sold_out' | 'cancelled', BadgeTone> = {
  open: 'green',
  past_departure: 'neutral',
  sold_out: 'brick',
  cancelled: 'neutral',
};

const dayMonth = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/**
 * Every departure, each with its state in words: dates that can be booked first,
 * with a link into the booking flow, then the others.
 */
export function DepartureList({
  departures,
  packageSlug,
  groupSize,
  today,
  t,
  className,
}: DepartureListProps) {
  return (
    <ul className={cn('grid gap-3', className)}>
      {bookableFirst(departures, today).map((d) => {
        const state = departureBlockReason(d, today) ?? 'open';
        const bookable = state === 'open';
        const [day, month] = dayMonth.format(new Date(`${d.startDate}T00:00:00Z`)).split(' ');
        return (
          <li
            key={d.id}
            className={cn(
              'flex flex-wrap items-center gap-x-5 gap-y-3 rounded-card border p-3 pr-4 sm:pr-5',
              bookable
                ? 'border-stone-200 bg-stone-25 shadow-soft'
                : 'border-dashed border-stone-300 bg-stone-100 text-stone-700',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'flex size-14 shrink-0 flex-col items-center justify-center rounded-control leading-none',
                bookable ? 'bg-pipal-100 text-pipal-800' : 'bg-stone-200 text-stone-700',
              )}
            >
              <span className="font-display text-xl font-semibold">{day}</span>
              <span className="mt-0.5 text-xs font-semibold tracking-wider uppercase">{month}</span>
            </span>
            <div className="flex min-w-40 flex-1 flex-col gap-1">
              <time dateTime={d.startDate} className="font-semibold text-stone-900 tabular-nums">
                {formatDate(d.startDate)}
              </time>
              <span className="flex flex-wrap items-center gap-2 text-sm">
                <Badge tone={tones[state]} label={t.departure.status[state]} />
                {bookable ? <span>{t.departure.seatsLeft(d.seatsLeft)}</span> : null}
              </span>
              {bookable && groupSize.min > 1 ? (
                <span className="text-sm text-stone-700">
                  {t.departure.party(smallestParty(d, { groupSize }))}
                </span>
              ) : null}
            </div>
            {bookable ? (
              <ButtonLink
                href={`/packages/${packageSlug}/book?departure=${encodeURIComponent(d.id)}`}
                variant="secondary"
                size="sm"
                className="max-sm:w-full"
                label={`${t.departure.book}: ${formatDate(d.startDate)}`}
              >
                {t.departure.book}
              </ButtonLink>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
