import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminList } from '@/components/admin/AdminList';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { rowActionStyles } from '@/components/admin/rowActions';
import { BookingStatusBadge } from '@/components/booking/BookingStatusBadge';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { formatDate, formatTimestamp } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import {
  BOOKING_STATUSES,
  loadBookingList,
  WHEN_FILTERS,
  type BookingRow,
} from '@/server/admin/bookings';
import { requireSuperadmin } from '@/server/session/admin';

const t = getDictionary('en');
const l = t.admin.bookings;

export const metadata: Metadata = { title: l.title };

export default async function BookingsAdminPage({ searchParams }: PageProps<'/admin/bookings'>) {
  const { accessToken } = await requireSuperadmin('/admin/bookings');
  const raw = await searchParams;
  const header = <AdminPageHeader title={l.title} description={l.description} />;

  let data: Awaited<ReturnType<typeof loadBookingList>>;
  try {
    data = await loadBookingList(accessToken, raw);
  } catch {
    return (
      <div className="flex flex-col gap-8">
        {header}
        <ErrorState title={l.loadError} />
      </div>
    );
  }

  const c = l.columns;
  return (
    <div className="flex flex-col gap-8">
      {header}
      <AdminList<BookingRow>
        basePath="/admin/bookings"
        spec={data.spec}
        params={data.params}
        page={data.page}
        caption={l.caption}
        rowKey={(r) => r.id}
        searchPlaceholder={l.searchPlaceholder}
        statuses={BOOKING_STATUSES.map((s) => ({ value: s, label: t.bookingFlow.status[s] }))}
        filters={[
          {
            name: 'package',
            label: l.packageFilter,
            allLabel: l.allPackages,
            options: data.packages.map((p) => ({ value: p.id, label: p.name })),
          },
          {
            name: 'when',
            label: l.whenFilter,
            allLabel: l.anyTime,
            options: WHEN_FILTERS.map((w) => ({ value: w, label: l.when[w] })),
          },
        ]}
        empty={{ title: l.emptyTitle, description: l.emptyBody }}
        columns={[
          {
            key: 'number',
            header: c.number,
            isPrimary: true,
            cell: (r) => (
              <Link
                href={`/admin/bookings/${r.id}`}
                aria-label={l.open(r.bookingNumber)}
                className={`${rowActionStyles} tabular-nums`}
              >
                {r.bookingNumber}
              </Link>
            ),
          },
          { key: 'package', header: c.package, cell: (r) => r.packageTitle },
          {
            key: 'departure',
            header: c.departure,
            sortKey: 'departureDate',
            cell: (r) => <time dateTime={r.departureDate}>{formatDate(r.departureDate)}</time>,
          },
          { key: 'traveller', header: c.traveller, cell: (r) => r.leadName },
          {
            key: 'people',
            header: c.people,
            cell: (r) => <span className="tabular-nums">{r.people}</span>,
          },
          {
            key: 'total',
            header: c.total,
            cell: (r) => <span className="tabular-nums">{formatMoney(r.total)}</span>,
          },
          {
            key: 'status',
            header: c.status,
            cell: (r) => <BookingStatusBadge status={r.status} />,
          },
          {
            key: 'booked',
            header: c.booked,
            sortKey: 'createdAt',
            cell: (r) => <time dateTime={r.createdAt}>{formatTimestamp(r.createdAt)}</time>,
          },
        ]}
      />
    </div>
  );
}
