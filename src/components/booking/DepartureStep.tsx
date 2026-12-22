import { getDictionary } from '@/i18n';
import { bookableFirst, departureBlockReason, smallestParty } from '@/lib/booking-rules';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import type { Departure, Package } from '@/types/domain';

export type DepartureStepProps = {
  departures: Departure[];
  groupSize: Package['groupSize'];
  selectedId: string | null;
  onSelect: (id: string) => void;
  today: string;
  error?: string;
};

/**
 * Departures as radio cards in a fieldset. Dates that cannot be booked stay
 * visible, disabled, with the reason in text. Arrow keys move between open dates.
 */
export function DepartureStep({
  departures,
  groupSize,
  selectedId,
  onSelect,
  today,
  error,
}: DepartureStepProps) {
  const t = getDictionary('en');
  return (
    <fieldset aria-describedby={error ? 'departure-error' : undefined}>
      <legend className="text-base font-semibold">{t.booking.departureLegend}</legend>
      {error ? (
        <p id="departure-error" role="alert" className="mt-2 font-semibold text-brick-700">
          {error}
        </p>
      ) : null}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {bookableFirst(departures, today).map((d) => {
          const blocked = departureBlockReason(d, today);
          const id = `dep-${d.id}`;
          const reasonId = `${id}-reason`;
          return (
            <label
              key={d.id}
              htmlFor={id}
              className={cn(
                'flex min-h-11 gap-3 rounded-card border p-4',
                blocked
                  ? 'cursor-not-allowed border-stone-200 bg-stone-100 text-stone-700'
                  : 'cursor-pointer border-stone-500 bg-stone-25 hover:border-pipal-700 has-checked:border-2 has-checked:border-pipal-700 has-checked:bg-pipal-100',
                'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-marigold-600',
              )}
            >
              <input
                type="radio"
                id={id}
                name="departure"
                value={d.id}
                checked={selectedId === d.id}
                disabled={blocked !== null}
                onChange={() => onSelect(d.id)}
                aria-describedby={reasonId}
                className="mt-1 size-5 shrink-0 scroll-mt-20 accent-pipal-700 focus-visible:outline-none"
              />
              <span>
                <time dateTime={d.startDate} className="block font-semibold text-stone-900">
                  {formatDate(d.startDate)}
                </time>
                <span id={reasonId} className="text-sm">
                  {blocked
                    ? t.booking.cannotChoose(t.departure.status[blocked])
                    : t.departure.seatsLeft(d.seatsLeft)}
                  {blocked === null && groupSize.min > 1 ? (
                    <span className="block">
                      {t.departure.party(smallestParty(d, { groupSize }))}
                    </span>
                  ) : null}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
