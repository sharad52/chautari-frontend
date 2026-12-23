import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { FormSection } from '@/components/admin/FormSection';
import { rowActionStyles } from '@/components/admin/rowActions';
import { BookingMoves } from '@/components/admin/sales/BookingMoves';
import { BookingStatusBadge } from '@/components/booking/BookingStatusBadge';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { countryName } from '@/lib/countries';
import { formatDate, formatTime, formatTimestamp } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { uuidSchema } from '@/lib/schemas';
import { loadBookingDetail, type BookingDetail } from '@/server/admin/bookings';
import { requireSuperadmin } from '@/server/session/admin';

const t = getDictionary('en');
const l = t.admin.bookings;
const dl = l.detail;

async function load(rawId: string): Promise<{ ok: true; b: BookingDetail } | { ok: false }> {
  const { accessToken } = await requireSuperadmin(`/admin/bookings/${encodeURIComponent(rawId)}`);
  // Route params are input too: only an id goes to the backend.
  const id = uuidSchema.safeParse(rawId);
  if (!id.success) notFound();
  let b: BookingDetail | null;
  try {
    b = await loadBookingDetail(accessToken, id.data);
  } catch {
    return { ok: false };
  }
  if (!b) notFound();
  return { ok: true, b };
}

export async function generateMetadata({
  params,
}: PageProps<'/admin/bookings/[id]'>): Promise<Metadata> {
  const r = await load((await params).id);
  return { title: r.ok ? dl.metaTitle(r.b.bookingNumber) : l.title };
}

function Rows({ rows }: { rows: Array<{ label: string; value: string }> }) {
  return (
    <dl className="divide-y divide-stone-200">
      {rows.map((row) => (
        <div key={row.label} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:gap-4">
          <dt className="text-stone-700 sm:w-44 sm:shrink-0">{row.label}</dt>
          <dd className="font-semibold break-words text-stone-900 tabular-nums">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function BookingAdminPage({ params }: PageProps<'/admin/bookings/[id]'>) {
  const r = await load((await params).id);
  if (!r.ok) {
    return (
      <div className="flex flex-col gap-8">
        <AdminPageHeader title={l.title} />
        <ErrorState title={l.loadError} />
      </div>
    );
  }
  const b = r.b;
  const pc = dl.paymentColumns;

  return (
    <div className="flex flex-col gap-8">
      <AdminPageHeader
        title={dl.metaTitle(b.bookingNumber)}
        description={`${b.packageTitle}, ${formatDate(b.departureDate)}`}
        actions={<BookingStatusBadge status={b.status} />}
      />
      <p>
        <Link href="/admin/bookings" className={rowActionStyles}>
          <Icon name="arrowLeft" className="size-4" />
          {dl.back}
        </Link>
      </p>

      <FormSection title={l.moves.title} description={l.moves.lead}>
        <BookingMoves
          id={b.id}
          version={b.version}
          bookingNumber={b.bookingNumber}
          allowed={b.allowedTransitions}
          isPaid={b.amountPaid.amount > 0}
        />
      </FormSection>

      {b.cancellationRequest ? (
        <FormSection
          title={dl.cancellationRequest}
          description={dl.requestedOn(formatTimestamp(b.cancellationRequest.requestedAt))}
        >
          <p className="max-w-prose break-words text-stone-900">{b.cancellationRequest.reason}</p>
        </FormSection>
      ) : null}

      <FormSection title={dl.trip}>
        <Rows
          rows={[
            { label: dl.package, value: b.packageTitle },
            { label: dl.departure, value: formatDate(b.departureDate) },
            { label: dl.people, value: String(b.people) },
            { label: dl.perPerson, value: formatMoney(b.pricePerPerson) },
            { label: dl.total, value: formatMoney(b.total) },
            { label: dl.paid, value: formatMoney(b.amountPaid) },
            { label: dl.booked, value: formatTimestamp(b.createdAt) },
            { label: dl.updated, value: formatTimestamp(b.updatedAt) },
          ]}
        />
        {b.holdExpiresAt ? (
          <p className="mt-3 text-stone-700">{dl.held(formatTime(b.holdExpiresAt))}</p>
        ) : null}
      </FormSection>

      <FormSection title={dl.traveller}>
        <Rows
          rows={[
            { label: dl.name, value: b.leadTraveller.fullName },
            { label: dl.email, value: b.leadTraveller.email },
            { label: dl.phone, value: b.leadTraveller.phone },
            { label: dl.country, value: countryName(b.leadTraveller.country) },
            { label: dl.note, value: b.note ?? dl.noNote },
          ]}
        />
        <p className="mt-3">
          <Link href={`/admin/visitors/${b.visitorId}`} className={rowActionStyles}>
            {dl.openVisitor}
          </Link>
        </p>
      </FormSection>

      <FormSection title={dl.payments} description={dl.paymentsLead}>
        {b.payments.length === 0 ? (
          <p className="text-stone-700">{dl.noPayments}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <caption className="sr-only">{dl.payments}</caption>
              <thead>
                <tr className="border-b border-stone-300 text-sm text-stone-700">
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    {pc.amount}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    {pc.status}
                  </th>
                  <th scope="col" className="py-2 font-semibold">
                    {pc.verified}
                  </th>
                </tr>
              </thead>
              <tbody>
                {b.payments.map((p) => (
                  <tr key={p.id} className="border-b border-stone-200">
                    <td className="py-2 pr-4 tabular-nums">{formatMoney(p.amount)}</td>
                    <td className="py-2 pr-4">{t.bookingFlow.paymentStatus[p.status]}</td>
                    <td className="py-2 tabular-nums">
                      {p.verifiedAt ? formatTimestamp(p.verifiedAt) : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </FormSection>
    </div>
  );
}
