import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminList } from '@/components/admin/AdminList';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { rowActionStyles } from '@/components/admin/rowActions';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { formatDate, formatTimestamp } from '@/lib/dates';
import { formatMoney } from '@/lib/money';
import { loadPackageList, type PackageRow } from '@/server/admin/packages';
import { requireSuperadmin } from '@/server/session/admin';

const t = getDictionary('en');
const l = t.admin.packages;

export const metadata: Metadata = { title: l.title };

const addButton = (
  <ButtonLink
    href="/admin/packages/new"
    label={l.add}
    icon={<Icon name="plus" className="size-5" />}
  />
);

export default async function PackagesAdminPage({ searchParams }: PageProps<'/admin/packages'>) {
  const { accessToken } = await requireSuperadmin('/admin/packages');
  const raw = await searchParams;
  const header = (
    <AdminPageHeader title={l.title} description={l.description} actions={addButton} />
  );

  let data: Awaited<ReturnType<typeof loadPackageList>>;
  try {
    data = await loadPackageList(accessToken, raw);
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
      <AdminList<PackageRow>
        basePath="/admin/packages"
        spec={data.spec}
        params={data.params}
        page={data.page}
        caption={l.caption}
        rowKey={(r) => r.id}
        searchPlaceholder={l.searchPlaceholder}
        statuses={(['draft', 'published', 'archived'] as const).map((s) => ({
          value: s,
          label: t.admin.status[s],
        }))}
        filters={[
          {
            name: 'destination',
            label: l.destinationFilter,
            allLabel: l.allDestinations,
            options: data.destinations.map((d) => ({ value: d.id, label: d.name })),
          },
        ]}
        empty={{ title: l.emptyTitle, description: l.emptyBody, action: addButton }}
        columns={[
          {
            key: 'title',
            header: c.title,
            sortKey: 'title',
            isPrimary: true,
            cell: (r) => (
              <Link href={`/admin/packages/${r.id}`} className={rowActionStyles}>
                {r.title}
              </Link>
            ),
          },
          { key: 'destination', header: c.destination, cell: (r) => r.destinationName },
          {
            key: 'days',
            header: c.days,
            sortKey: 'duration',
            cell: (r) => l.daysCount(r.durationDays),
          },
          {
            key: 'price',
            header: c.price,
            cell: (r) => <span className="tabular-nums">{formatMoney(r.price)}</span>,
          },
          {
            key: 'next',
            header: c.next,
            cell: (r) =>
              r.nextDepartureDate ? (
                <time dateTime={r.nextDepartureDate}>{formatDate(r.nextDepartureDate)}</time>
              ) : (
                l.noNextDate
              ),
          },
          { key: 'status', header: c.status, cell: (r) => <StatusBadge status={r.status} /> },
          {
            key: 'updated',
            header: c.updated,
            sortKey: 'updatedAt',
            cell: (r) => <time dateTime={r.updatedAt}>{formatTimestamp(r.updatedAt)}</time>,
          },
          {
            key: 'actions',
            header: c.actions,
            align: 'end',
            isLabelHiddenOnPhones: true,
            cell: (r) => (
              <Link
                href={`/admin/packages/${r.id}`}
                aria-label={l.editItem(r.title)}
                className={rowActionStyles}
              >
                <Icon name="edit" className="size-4" />
                {l.edit}
              </Link>
            ),
          },
        ]}
      />
    </div>
  );
}
