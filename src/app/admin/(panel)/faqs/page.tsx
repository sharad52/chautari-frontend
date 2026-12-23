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
import { faqCategorySchema } from '@/lib/schemas';
import { faqListSpec, loadFaqList, type FaqRow } from '@/server/admin/faqs';
import { requireSuperadmin } from '@/server/session/admin';

const t = getDictionary('en');
const l = t.admin.faqs;

export const metadata: Metadata = { title: l.title };

const addButton = (
  <ButtonLink href="/admin/faqs/new" label={l.add} icon={<Icon name="plus" className="size-5" />} />
);
const actions = (
  <div className="flex flex-wrap gap-3">
    <ButtonLink href="/admin/faqs/order" variant="secondary" label={l.changeOrder} />
    {addButton}
  </div>
);

export default async function FaqsAdminPage({ searchParams }: PageProps<'/admin/faqs'>) {
  const { accessToken } = await requireSuperadmin('/admin/faqs');
  const raw = await searchParams;
  const header = <AdminPageHeader title={l.title} description={l.description} actions={actions} />;

  let data: Awaited<ReturnType<typeof loadFaqList>>;
  try {
    data = await loadFaqList(accessToken, raw);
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
      <AdminList<FaqRow>
        basePath="/admin/faqs"
        spec={faqListSpec}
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
            name: 'category',
            label: l.categoryFilter,
            allLabel: l.allCategories,
            options: faqCategorySchema.options.map((v) => ({ value: v, label: l.categories[v] })),
          },
          {
            name: 'scope',
            label: l.scopeFilter,
            allLabel: l.allScopes,
            options: (['general', 'destination', 'package'] as const).map((v) => ({
              value: v,
              label: l.scopes[v],
            })),
          },
        ]}
        empty={{ title: l.emptyTitle, description: l.emptyBody, action: addButton }}
        columns={[
          {
            key: 'question',
            header: c.question,
            isPrimary: true,
            cell: (r) => (
              <Link href={`/admin/faqs/${r.id}`} className={rowActionStyles}>
                {r.question}
              </Link>
            ),
          },
          { key: 'category', header: c.category, cell: (r) => l.categories[r.category] },
          { key: 'place', header: c.place, cell: (r) => r.place },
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
                href={`/admin/faqs/${r.id}`}
                aria-label={l.editItem(r.question)}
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
