import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { Pagination } from '@/components/admin/Pagination';
import { BookingStatusBadge } from '@/components/booking/BookingStatusBadge';
import { PageHeader } from '@/components/layout/PageHeader';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { EmptyState } from '@/components/ui/EmptyState';
import { getDictionary } from '@/i18n';
import { formatDate } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { listMyBookings, MY_BOOKINGS, myBookingPath } from '@/server/booking/account';

const d = getDictionary('en');
const t = d.bookingFlow.mine;

export const metadata: Metadata = {
  title: t.metaTitle,
  robots: { index: false, follow: false },
};

export default async function MyBookingsPage({ searchParams }: PageProps<'/account/bookings'>) {
  await connection();
  const raw = Number((await searchParams).page);
  const page = Number.isInteger(raw) && raw > 0 && raw < 10_000 ? raw : 1;
  const list = await listMyBookings(page);

  return (
    <>
      <PageHeader
        title={t.title}
        lead={<p className="max-w-prose text-stone-900">{t.lead}</p>}
        breadcrumbs={{
          label: d.breadcrumbs.label,
          parentOnPhones: true,
          items: [
            { label: d.breadcrumbs.home, href: '/' },
            { label: d.account.eyebrow, href: '/account' },
            { label: t.title },
          ],
        }}
      />
      <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
        {list.items.length === 0 ? (
          <EmptyState
            title={t.emptyTitle}
            description={t.emptyBody}
            actions={<ButtonLink href="/packages" label={t.browse} />}
          />
        ) : (
          <>
            <ul aria-label={t.listLabel} className="flex flex-col gap-3">
              {list.items.map((b) => (
                <li
                  key={b.bookingNumber}
                  className="relative flex flex-col gap-3 rounded-card border border-stone-200 bg-stone-25 p-4 shadow-soft has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-marigold-600 hover:shadow-lift sm:flex-row sm:items-center sm:justify-between sm:p-5"
                >
                  <div className="flex flex-col gap-1">
                    <h2 className="font-display text-xl font-semibold text-stone-900">
                      <Link
                        href={myBookingPath(b.bookingNumber)}
                        className="after:absolute after:inset-0 focus-visible:outline-none"
                      >
                        {b.snapshot.packageTitle}
                      </Link>
                    </h2>
                    <p className="text-sm text-stone-700 tabular-nums">
                      {b.bookingNumber} · {t.departure} {formatDate(b.snapshot.departureDate)} ·{' '}
                      {t.people} {b.people}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 sm:flex-col sm:items-end">
                    <BookingStatusBadge status={b.status} />
                    <span className="font-semibold tabular-nums">{formatMoney(b.total)}</span>
                  </div>
                </li>
              ))}
            </ul>
            <Pagination
              page={list.page}
              pageSize={list.pageSize}
              total={list.total}
              totalPages={list.totalPages}
              href={(p) => (p > 1 ? `${MY_BOOKINGS}?page=${p}` : MY_BOOKINGS)}
            />
          </>
        )}
      </div>
    </>
  );
}
