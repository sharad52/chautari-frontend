import type { Dictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import type { RouteDay } from '@/types/domain';

export type RouteDayListProps = {
  days: RouteDay[];
  t: Dictionary;
  className?: string;
};

/** The route as text, day by day. Always shown: the map is only an extra. */
export function RouteDayList({ days, t, className }: RouteDayListProps) {
  const r = t.destination.route;
  return (
    <ol className={cn('relative border-l-2 border-stone-200 pl-6', className)}>
      {days.map((d) => (
        <li key={d.day} className="relative pb-6 last:pb-0">
          <span
            aria-hidden="true"
            className="absolute top-1 -left-[calc(1.5rem+0.4375rem)] size-3 rounded-full border-2 border-pipal-700 bg-stone-50"
          />
          <h3 className="font-display text-lg font-semibold">
            <span className="text-pipal-700">{r.day(d.day)}:</span> {d.title}
          </h3>
          <p className="mt-1 text-sm text-stone-700">
            {d.from === d.to ? r.highPoint : r.sleep}{' '}
            <span className="font-semibold text-stone-900 tabular-nums">
              {t.units.meters(formatNumber(d.altitudeM))}
            </span>
            {d.walkingHours ? <> · {r.hours(d.walkingHours)}</> : null}
          </p>
          <p className="mt-1 max-w-prose text-stone-700">{d.description}</p>
        </li>
      ))}
    </ol>
  );
}
