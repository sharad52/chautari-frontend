import { getDictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import type { Booking } from '@/types/domain';

export type BookingSummaryProps = {
  booking: Booking;
  className?: string;
};

/** The facts of one booking. Used by the confirmation and the lookup page. */
export function BookingSummary({ booking: b, className }: BookingSummaryProps) {
  const t = getDictionary('en');
  const r = t.booking.review;
  const rows: Array<[string, React.ReactNode]> = [
    [t.booking.done.statusLabel, t.booking.done.status[b.status]],
    [r.package, b.packageTitle],
    [
      r.date,
      <time key="d" dateTime={b.departureDate}>
        {formatDate(b.departureDate)}
      </time>,
    ],
    [r.people, b.people],
    // Left out after a reload: contact details are not kept once a booking is made.
    ...(b.contact.name
      ? [[r.contact, `${b.contact.name}, ${b.contact.email}`] as [string, React.ReactNode]]
      : []),
    [
      r.total,
      <span key="t" className="tabular-nums">
        {formatMoney(b.total)}
      </span>,
    ],
  ];
  return (
    <dl
      className={cn(
        'grid grid-cols-1 gap-x-6 gap-y-1 sm:gap-y-3 rounded-card border border-stone-200 bg-stone-100 p-4 sm:grid-cols-[12rem_1fr] sm:p-6',
        className,
      )}
    >
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-stone-700 max-sm:not-first:mt-2">{label}</dt>
          <dd className="min-w-0 font-semibold wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
