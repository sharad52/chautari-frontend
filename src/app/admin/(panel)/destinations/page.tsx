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
import { difficulties } from '@/types/domain';
import { loadDestinationList, type DestinationRow } from '@/server/admin/destinations';
import { requireSuperadmin } from '@/server/session/admin';

const t = getDictionary('en');
const l = t.admin.destinations;

export const metadata: Metadata = { title: l.title };

const addButton = (
  <ButtonLink
    href="/admin/destinations/new"
    label={l.add}
    icon={<Icon name="plus" className="size-5" />}
  />
);

export default async function DestinationsAdminPage({
  searchParams,
}: PageProps<'/admin/destinations'>) {
  const { accessToken } = await requireSuperadmin('/admin/destinations');
  const raw = await searchParams;
  const header = (
    <AdminPageHeader title={l.title} description={l.description} actions={addButton} />
  );

  let data: Awaited<ReturnType<typeof loadDestinationList>>;
  try {
    data = await loadDestinationList(accessToken, raw);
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
      <AdminList<DestinationRow>
        basePath="/admin/destinations"
        spec={data.spec}
        params={data.params}
        page={data.page}
        caption={l.caption}
        rowKey={(d) => d.id}
        searchPlaceholder={l.searchPlaceholder}
        statuses={(['draft', 'published', 'archived'] as const).map((s) => ({
          value: s,
          label: t.admin.status[s],
        }))}
        filters={[
          {
            name: 'region',
            label: l.regionFilter,
            allLabel: l.allRegions,
            options: data.regions.map((r) => ({ value: r.id, label: r.name })),
          },
          {
            name: 'difficulty',
            label: l.difficultyFilter,
            allLabel: l.allDifficulties,
            options: difficulties.map((d) => ({ value: d, label: t.difficulty[d] })),
          },
        ]}
        empty={{ title: l.emptyTitle, description: l.emptyBody, action: addButton }}
        columns={[
          {
            key: 'name',
            header: c.name,
            sortKey: 'name',
            isPrimary: true,
            cell: (d) => (
              <Link href={`/admin/destinations/${d.id}`} className={rowActionStyles}>
                {d.name}
              </Link>
            ),
          },
          { key: 'region', header: c.region, cell: (d) => d.regionName },
          { key: 'difficulty', header: c.difficulty, cell: (d) => t.difficulty[d.difficulty] },
          { key: 'status', header: c.status, cell: (d) => <StatusBadge status={d.status} /> },
          {
            key: 'updated',
            header: c.updated,
            sortKey: 'updatedAt',
            cell: (d) => <time dateTime={d.updatedAt}>{formatTimestamp(d.updatedAt)}</time>,
          },
          {
            key: 'actions',
            header: c.actions,
            align: 'end',
            isLabelHiddenOnPhones: true,
            cell: (d) => (
              <span className="flex flex-wrap justify-end gap-x-3">
                <Link
                  href={`/admin/destinations/${d.id}`}
                  aria-label={l.editItem(d.name)}
                  className={rowActionStyles}
                >
                  <Icon name="edit" className="size-4" />
                  {l.edit}
                </Link>
                <Link
                  href={`/admin/preview/destination/${d.id}`}
                  aria-label={l.previewItem(d.name)}
                  className={rowActionStyles}
                >
                  <Icon name="eye" className="size-4" />
                  {l.actions.preview}
                </Link>
                {d.status === 'published' ? (
                  <a
                    href={`/destinations/${d.slug}`}
                    target="_blank"
                    rel="noopener"
                    aria-label={l.viewItemOnSite(d.name)}
                    className={rowActionStyles}
                  >
                    <Icon name="external" className="size-4" />
                    {l.viewOnSite}
                  </a>
                ) : null}
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}
