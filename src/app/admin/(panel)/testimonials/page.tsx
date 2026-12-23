import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminList } from '@/components/admin/AdminList';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { rowActionStyles } from '@/components/admin/rowActions';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Badge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { countryName } from '@/lib/countries';
import { formatTimestamp } from '@/lib/dates';
import {
  loadTestimonialList,
  testimonialListSpec,
  type TestimonialRow,
} from '@/server/admin/testimonials';
import { requireSuperadmin } from '@/server/session/admin';

const t = getDictionary('en');
const l = t.admin.testimonials;

export const metadata: Metadata = { title: l.title };

const addButton = (
  <ButtonLink
    href="/admin/testimonials/new"
    label={l.add}
    icon={<Icon name="plus" className="size-5" />}
  />
);

export default async function TestimonialsAdminPage({
  searchParams,
}: PageProps<'/admin/testimonials'>) {
  const { accessToken } = await requireSuperadmin('/admin/testimonials');
  const raw = await searchParams;
  const header = (
    <AdminPageHeader title={l.title} description={l.description} actions={addButton} />
  );

  let data: Awaited<ReturnType<typeof loadTestimonialList>>;
  try {
    data = await loadTestimonialList(accessToken, raw);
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
      <AdminList<TestimonialRow>
        basePath="/admin/testimonials"
        spec={testimonialListSpec}
        params={data.params}
        page={data.page}
        caption={l.caption}
        rowKey={(r) => r.id}
        searchPlaceholder={l.searchPlaceholder}
        statuses={(['draft', 'published', 'archived'] as const).map((s) => ({
          value: s,
          label: t.admin.status[s],
        }))}
        empty={{ title: l.emptyTitle, description: l.emptyBody, action: addButton }}
        columns={[
          {
            key: 'author',
            header: c.author,
            isPrimary: true,
            cell: (r) => (
              <span className="flex flex-col">
                <Link href={`/admin/testimonials/${r.id}`} className={rowActionStyles}>
                  {r.authorName}
                </Link>
                <span className="text-sm text-stone-700">{countryName(r.authorCountry)}</span>
              </span>
            ),
          },
          { key: 'trip', header: c.trip, sortKey: 'tripMonth', cell: (r) => r.tripMonth },
          {
            key: 'consent',
            header: c.consent,
            cell: (r) => (
              <Badge
                label={r.hasConsent ? l.hasConsent : l.noConsent}
                tone={r.hasConsent ? 'green' : 'marigold'}
              />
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
                href={`/admin/testimonials/${r.id}`}
                aria-label={l.editItem(r.authorName)}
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
