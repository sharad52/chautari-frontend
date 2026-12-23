import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminList } from '@/components/admin/AdminList';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { rowActionStyles } from '@/components/admin/rowActions';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { formatTimestamp } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { loadPaymentList, PAYMENT_STATUSES, type PaymentRow } from '@/server/admin/sales';
import { requireSuperadmin } from '@/server/session/admin';

const t = getDictionary('en');
const l = t.admin.payments;

export const metadata: Metadata = { title: l.title };

/** Every payment attempt, read only. There is no refund or edit control here on purpose. */
export default async function PaymentsAdminPage({ searchParams }: PageProps<'/admin/payments'>) {
  const { accessToken } = await requireSuperadmin('/admin/payments');
  const raw = await searchParams;
  const header = <AdminPageHeader title={l.title} description={l.description} />;

  let data: Awaited<ReturnType<typeof loadPaymentList>>;
  try {
    data = await loadPaymentList(accessToken, raw);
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
      <AdminList<PaymentRow>
        basePath="/admin/payments"
        spec={data.spec}
        params={data.params}
        page={data.page}
        caption={l.caption}
        rowKey={(r) => r.id}
        searchPlaceholder={l.searchPlaceholder}
        statuses={PAYMENT_STATUSES.map((s) => ({
          value: s,
          label: t.bookingFlow.paymentStatus[s],
        }))}
        empty={{ title: l.emptyTitle, description: l.emptyBody }}
        columns={[
          {
            key: 'booking',
            header: c.booking,
            isPrimary: true,
            cell: (r) => (
              <Link
                href={`/admin/bookings?q=${encodeURIComponent(r.bookingNumber)}`}
                className={`${rowActionStyles} tabular-nums`}
              >
                {r.bookingNumber}
              </Link>
            ),
          },
          {
            key: 'amount',
            header: c.amount,
            cell: (r) => <span className="tabular-nums">{formatMoney(r.amount)}</span>,
          },
          { key: 'status', header: c.status, cell: (r) => t.bookingFlow.paymentStatus[r.status] },
          { key: 'provider', header: c.provider, cell: (r) => r.provider },
          { key: 'reference', header: c.reference, cell: (r) => r.providerReference ?? '' },
          {
            key: 'started',
            header: c.started,
            sortKey: 'createdAt',
            cell: (r) => <time dateTime={r.createdAt}>{formatTimestamp(r.createdAt)}</time>,
          },
          {
            key: 'verified',
            header: c.verified,
            cell: (r) =>
              r.verifiedAt ? (
                <time dateTime={r.verifiedAt}>{formatTimestamp(r.verifiedAt)}</time>
              ) : (
                ''
              ),
          },
        ]}
      />
    </div>
  );
}
