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
import { formatTimestamp } from '@/lib/dates';
import { loadRouteList, type RouteRow } from '@/server/admin/routes';
import { requireSuperadmin } from '@/server/session/admin';

const t = getDictionary('en');
const l = t.admin.routes;

export const metadata: Metadata = { title: l.title };

const addButton = (
  <ButtonLink
    href="/admin/routes/new"
    label={l.add}
    icon={<Icon name="plus" className="size-5" />}
  />
);

export default async function RoutesAdminPage({ searchParams }: PageProps<'/admin/routes'>) {
  const { accessToken } = await requireSuperadmin('/admin/routes');
  const raw = await searchParams;
  const header = (
    <AdminPageHeader title={l.title} description={l.description} actions={addButton} />
  );

  let data: Awaited<ReturnType<typeof loadRouteList>>;
  try {
    data = await loadRouteList(accessToken, raw);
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
      <AdminList<RouteRow>
        basePath="/admin/routes"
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
            key: 'name',
            header: c.name,
            sortKey: 'name',
            isPrimary: true,
            cell: (r) => (
              <Link href={`/admin/routes/${r.id}`} className={rowActionStyles}>
                {r.name}
              </Link>
            ),
          },
          { key: 'destination', header: c.destination, cell: (r) => r.destinationName },
          { key: 'days', header: c.days, cell: (r) => l.daysCount(r.days) },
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
                href={`/admin/routes/${r.id}`}
                aria-label={l.editItem(r.name)}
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
