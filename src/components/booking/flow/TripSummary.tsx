import { Card } from '@/components/ui/Card';
import { getDictionary } from '@/i18n';
import { formatDate } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import type { Money } from '@/lib/schemas';

export type TripSummaryProps = {
  packageTitle: string;
  departureDate: string | null;
  people: number | null;
  /** The server's total, once there is a quote or a booking. */
  total: Money | null;
};

/** The trip as it stands, next to each step. The total is the server's, never worked out here. */
export function TripSummary({ packageTitle, departureDate, people, total }: TripSummaryProps) {
  const t = getDictionary('en').bookingFlow.trip;
  return (
    <Card padding={4} className="sm:p-6">
      <h2 className="font-display text-xl font-semibold text-stone-900">{t.title}</h2>
      <p className="mt-1 text-stone-900">{packageTitle}</p>
      <dl className="mt-4 divide-y divide-stone-200">
        {departureDate ? (
          <div className="flex justify-between gap-4 py-2">
            <dt className="text-stone-700">{t.date}</dt>
            <dd className="font-semibold tabular-nums">{formatDate(departureDate)}</dd>
          </div>
        ) : null}
        {people ? (
          <div className="flex justify-between gap-4 py-2">
            <dt className="text-stone-700">{t.people}</dt>
            <dd className="font-semibold tabular-nums">{people}</dd>
          </div>
        ) : null}
        {total ? (
          <div className="flex justify-between gap-4 py-2">
            <dt className="text-stone-700">{t.total}</dt>
            <dd className="text-lg font-semibold tabular-nums">{formatMoney(total)}</dd>
          </div>
        ) : null}
      </dl>
      <p className="mt-3 text-sm text-stone-700">{total ? t.currency : t.notPriced}</p>
    </Card>
  );
}
