import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { FormSection } from '@/components/admin/FormSection';
import { rowActionStyles } from '@/components/admin/rowActions';
import { VisitorAccess } from '@/components/admin/sales/VisitorAccess';
import { Badge } from '@/components/ui/Badge';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { countryName } from '@/lib/countries';
import { formatTimestamp } from '@/lib/dates';
import { uuidSchema } from '@/lib/schemas';
import { loadVisitorDetail, type VisitorDetail } from '@/server/admin/sales';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.visitors;
const dl = l.detail;

async function load(rawId: string): Promise<{ ok: true; v: VisitorDetail } | { ok: false }> {
  const { accessToken } = await requireSuperadmin(`/admin/visitors/${encodeURIComponent(rawId)}`);
  // Route params are input too: only an id goes to the backend.
  const id = uuidSchema.safeParse(rawId);
  if (!id.success) notFound();
  let v: VisitorDetail | null;
  try {
    v = await loadVisitorDetail(accessToken, id.data);
  } catch {
    return { ok: false };
  }
  if (!v) notFound();
  return { ok: true, v };
}

export async function generateMetadata({
  params,
}: PageProps<'/admin/visitors/[id]'>): Promise<Metadata> {
  const r = await load((await params).id);
  return { title: r.ok ? r.v.fullName : l.title };
}

export default async function VisitorAdminPage({ params }: PageProps<'/admin/visitors/[id]'>) {
  const r = await load((await params).id);
  if (!r.ok) {
    return (
      <div className="flex flex-col gap-8">
        <AdminPageHeader title={l.title} />
        <ErrorState title={l.loadError} />
      </div>
    );
  }
  const v = r.v;
  const rows = [
    { label: dl.name, value: v.fullName },
    { label: dl.email, value: v.email },
    { label: dl.phone, value: v.phone },
    { label: dl.country, value: countryName(v.country) },
    { label: dl.joined, value: formatTimestamp(v.createdAt) },
    { label: dl.lastLogin, value: v.lastLoginAt ? formatTimestamp(v.lastLoginAt) : dl.never },
  ];

  return (
    <div className="flex flex-col gap-8">
      <AdminPageHeader
        title={v.fullName}
        actions={
          <Badge label={l.status[v.status]} tone={v.status === 'disabled' ? 'brick' : 'green'} />
        }
      />
      <p>
        <Link href="/admin/visitors" className={rowActionStyles}>
          <Icon name="arrowLeft" className="size-4" />
          {dl.back}
        </Link>
      </p>
      <FormSection title={dl.details}>
        <dl className="divide-y divide-stone-200">
          {rows.map((row) => (
            <div key={row.label} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:gap-4">
              <dt className="text-stone-700 sm:w-44 sm:shrink-0">{row.label}</dt>
              <dd className="font-semibold break-words text-stone-900">{row.value}</dd>
            </div>
          ))}
        </dl>
      </FormSection>
      <FormSection title={dl.bookings}>
        {v.bookingNumbers.length === 0 ? (
          <p className="text-stone-700">{dl.noBookings}</p>
        ) : (
          <ul className="flex flex-wrap gap-3">
            {v.bookingNumbers.map((n) => (
              <li key={n}>
                <Link
                  href={`/admin/bookings?q=${encodeURIComponent(n)}`}
                  className={`${rowActionStyles} tabular-nums`}
                >
                  {n}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </FormSection>
      <FormSection title={l.access.title}>
        <VisitorAccess id={v.id} name={v.fullName} status={v.status} />
      </FormSection>
    </div>
  );
}
