import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminList } from '@/components/admin/AdminList';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { rowActionStyles } from '@/components/admin/rowActions';
import { Badge } from '@/components/ui/Badge';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { countryName } from '@/lib/countries';
import { formatTimestamp } from '@/lib/dates';
import { loadVisitorList, VISITOR_STATUSES, type VisitorRow } from '@/server/admin/sales';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.visitors;

export const metadata: Metadata = { title: l.title };

export default async function VisitorsAdminPage({ searchParams }: PageProps<'/admin/visitors'>) {
  const { accessToken } = await requireSuperadmin('/admin/visitors');
  const raw = await searchParams;
  const header = <AdminPageHeader title={l.title} description={l.description} />;

  let data: Awaited<ReturnType<typeof loadVisitorList>>;
  try {
    data = await loadVisitorList(accessToken, raw);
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
      <AdminList<VisitorRow>
        basePath="/admin/visitors"
        spec={data.spec}
        params={data.params}
        page={data.page}
        caption={l.caption}
        rowKey={(r) => r.id}
        searchPlaceholder={l.searchPlaceholder}
        statuses={VISITOR_STATUSES.map((s) => ({ value: s, label: l.status[s] }))}
        empty={{ title: l.emptyTitle, description: l.emptyBody }}
        columns={[
          {
            key: 'name',
            header: c.name,
            sortKey: 'fullName',
            isPrimary: true,
            cell: (r) => (
              <Link
                href={`/admin/visitors/${r.id}`}
                aria-label={l.open(r.fullName)}
                className={rowActionStyles}
              >
                {r.fullName}
              </Link>
            ),
          },
          {
            key: 'email',
            header: c.email,
            cell: (r) => <span className="break-all">{r.email}</span>,
          },
          { key: 'country', header: c.country, cell: (r) => countryName(r.country) },
          {
            key: 'bookings',
            header: c.bookings,
            cell: (r) => <span className="tabular-nums">{r.bookingCount}</span>,
          },
          {
            key: 'status',
            header: c.status,
            cell: (r) => (
              <Badge
                label={l.status[r.status]}
                tone={r.status === 'disabled' ? 'brick' : 'green'}
              />
            ),
          },
          {
            key: 'joined',
            header: c.joined,
            sortKey: 'createdAt',
            cell: (r) => <time dateTime={r.createdAt}>{formatTimestamp(r.createdAt)}</time>,
          },
        ]}
      />
    </div>
  );
}
