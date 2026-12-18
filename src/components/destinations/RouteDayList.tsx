import { Icon } from '@/components/ui/Icon';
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
    <ol className={cn('relative', className)}>
      {days.map((d, i) => (
        <li key={d.day} className="relative grid grid-cols-[3rem_1fr] gap-x-4 pb-8 last:pb-0">
          {i < days.length - 1 ? (
            <span
              aria-hidden="true"
              className="absolute top-12 bottom-0 left-6 -ml-px border-l-2 border-dashed border-stone-300"
            />
          ) : null}
          <span
            aria-hidden="true"
            className="relative flex size-12 flex-col items-center justify-center rounded-full bg-pipal-100 text-pipal-800 ring-4 ring-stone-50"
          >
            <span className="text-[0.65rem] leading-none font-semibold tracking-widest uppercase">
              {r.dayShort}
            </span>
            <span className="font-display text-lg leading-tight font-semibold">{d.day}</span>
          </span>
          <div className="pt-1">
            <h3 className="font-display text-xl font-semibold">
              <span className="sr-only">{r.day(d.day)}: </span>
              {d.title}
            </h3>
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-700">
              <span className="inline-flex items-center gap-1.5">
                <Icon name={d.from === d.to ? 'flag' : 'bed'} className="size-4 text-pipal-700" />
                {d.from === d.to ? r.highPoint : r.sleep}{' '}
                <span className="font-semibold text-stone-900 tabular-nums">
                  {t.units.meters(formatNumber(d.altitudeM))}
                </span>
              </span>
              {d.walkingHours ? (
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="clock" className="size-4 text-pipal-700" />
                  {r.hours(d.walkingHours)}
                </span>
              ) : null}
            </p>
            <p className="mt-2 max-w-prose text-stone-700">{d.description}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
