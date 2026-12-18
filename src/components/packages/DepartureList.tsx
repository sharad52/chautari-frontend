import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/ButtonLink';
import type { Dictionary } from '@/i18n';
import { departureBlockReason } from '@/lib/booking-rules';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import type { Departure } from '@/types/domain';

export type DepartureListProps = {
  departures: Departure[];
  packageSlug: string;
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

/**
 * Every departure, past ones included, each with its state in words. Only
 * bookable dates get a link into the booking flow.
 */
export function DepartureList({
  departures,
  packageSlug,
  today,
  t,
  className,
}: DepartureListProps) {
  return (
    <ul className={cn('divide-y divide-stone-200 rounded-card border border-stone-200', className)}>
      {departures.map((d) => {
        const state = departureBlockReason(d, today) ?? 'open';
        const bookable = state === 'open';
        return (
          <li
            key={d.id}
            className={cn(
              'flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-5',
              !bookable && 'bg-stone-100 text-stone-700',
            )}
          >
            <time dateTime={d.startDate} className="min-w-40 font-semibold tabular-nums">
              {formatDate(d.startDate)}
            </time>
            <Badge tone={tones[state]}>{t.departure.status[state]}</Badge>
            {bookable ? (
              <span className="text-sm text-stone-700">{t.departure.seatsLeft(d.seatsLeft)}</span>
            ) : null}
            <span className="ml-auto">
              {bookable ? (
                <ButtonLink
                  href={`/packages/${packageSlug}/book?departure=${encodeURIComponent(d.id)}`}
                  variant="secondary"
                  aria-label={`${t.departure.book}: ${formatDate(d.startDate)}`}
                >
                  {t.departure.book}
                </ButtonLink>
              ) : null}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
