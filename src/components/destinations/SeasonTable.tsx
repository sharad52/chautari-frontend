import Link from 'next/link';
import { Icon } from '@/components/ui/Icon';
import type { Dictionary } from '@/i18n';
import type { Destination, Season } from '@/types/domain';

export const seasonOrder: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];

export type SeasonTableProps = { destinations: Destination[]; t: Dictionary };

/** Each trek against the four seasons. The meaning of every cell is also in words. */
export function SeasonTable({ destinations, t }: SeasonTableProps) {
  const l = t.whenToGo.table;
  return (
    <div
      role="region"
      aria-label={l.caption}
      tabIndex={0}
      className="relative overflow-x-auto rounded-card border border-stone-200 bg-stone-25 shadow-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
    >
      <table className="w-full min-w-xl text-left">
        <caption className="sr-only">{l.caption}</caption>
        <thead className="bg-stone-100 text-sm text-stone-700">
          <tr>
            <th scope="col" className="px-5 py-3 font-semibold">
              {l.trek}
            </th>
            {seasonOrder.map((s) => (
              <th key={s} scope="col" className="px-3 py-3 text-center font-semibold">
                {t.whenToGo.seasons[s].name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {destinations.map((d) => (
            <tr key={d.slug} className="border-t border-stone-200">
              <th scope="row" className="px-5 py-1.5">
                <Link
                  href={`/destinations/${d.slug}`}
                  className="inline-flex min-h-11 items-center rounded-control font-semibold text-pipal-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-marigold-600"
                >
                  {d.name}
                </Link>
              </th>
              {seasonOrder.map((s) => {
                const good = d.bestSeasons.includes(s);
                return (
                  <td key={s} className="px-3 py-1.5 text-center text-stone-700">
                    {good ? (
                      <span className="inline-flex size-8 items-center justify-center rounded-full bg-pipal-100 text-pipal-700">
                        <Icon name="check" className="size-5" strokeWidth={2.25} />
                      </span>
                    ) : (
                      <span aria-hidden="true">–</span>
                    )}
                    <span className="sr-only">{good ? l.good : l.notBest}</span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
