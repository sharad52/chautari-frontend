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
import { languageName } from '@/lib/format';
import { guideAvailabilitySchema } from '@/lib/schemas';
import { guideListSpec, loadGuideList, type GuideRow } from '@/server/admin/guides';
import { requireSuperadmin } from '@/server/session/admin';

const t = getDictionary('en');
const l = t.admin.guides;

export const metadata: Metadata = { title: l.title };

const addButton = (
  <ButtonLink
    href="/admin/guides/new"
    label={l.add}
    icon={<Icon name="plus" className="size-5" />}
  />
);

export default async function GuidesAdminPage({ searchParams }: PageProps<'/admin/guides'>) {
  const { accessToken } = await requireSuperadmin('/admin/guides');
  const raw = await searchParams;
  const header = (
    <AdminPageHeader title={l.title} description={l.description} actions={addButton} />
  );

  let data: Awaited<ReturnType<typeof loadGuideList>>;
  try {
    data = await loadGuideList(accessToken, raw);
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
      <AdminList<GuideRow>
        basePath="/admin/guides"
        spec={guideListSpec}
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
            name: 'availability',
            label: l.availabilityFilter,
            allLabel: l.allAvailability,
            options: guideAvailabilitySchema.options.map((a) => ({
              value: a,
              label: l.availability[a],
            })),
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
              <Link href={`/admin/guides/${r.id}`} className={rowActionStyles}>
                {r.name}
              </Link>
            ),
          },
          {
            key: 'languages',
            header: c.languages,
            cell: (r) => r.languages.map(languageName).join(', '),
          },
          {
            key: 'experience',
            header: c.experience,
            sortKey: 'experience',
            cell: (r) => l.years(r.yearsExperience),
          },
          {
            key: 'availability',
            header: c.availability,
            cell: (r) => l.availability[r.availability],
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
                href={`/admin/guides/${r.id}`}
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
