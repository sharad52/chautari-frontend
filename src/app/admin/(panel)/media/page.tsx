import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { AdminList } from '@/components/admin/AdminList';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { MediaUploadButton } from '@/components/admin/media/MediaUploadButton';
import { rowActionStyles } from '@/components/admin/rowActions';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { formatTimestamp } from '@/lib/dates';
import { loadMediaList, mediaListSpec, type MediaRow } from '@/server/admin/media';
import { requireSuperadmin } from '@/server/session/admin';

const t = getDictionary('en');
const l = t.admin.media;

export const metadata: Metadata = { title: l.title };

export default async function MediaAdminPage({ searchParams }: PageProps<'/admin/media'>) {
  const { accessToken } = await requireSuperadmin('/admin/media');
  const raw = await searchParams;
  const header = (
    <AdminPageHeader title={l.title} description={l.description} actions={<MediaUploadButton />} />
  );

  let data: Awaited<ReturnType<typeof loadMediaList>>;
  try {
    data = await loadMediaList(accessToken, raw);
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
      <AdminList<MediaRow>
        basePath="/admin/media"
        spec={mediaListSpec}
        params={data.params}
        page={data.page}
        caption={l.caption}
        rowKey={(r) => r.id}
        searchPlaceholder={l.searchPlaceholder}
        filters={[
          {
            name: 'usage',
            label: l.usageFilter,
            allLabel: l.allUsage,
            options: [{ value: 'unused', label: l.unused }],
          },
        ]}
        empty={{ title: l.emptyTitle, description: l.emptyBody }}
        columns={[
          {
            key: 'image',
            header: c.image,
            cell: (r) => (
              <span className="relative block size-16 overflow-hidden rounded-control bg-stone-100">
                <Image src={r.url} alt="" fill unoptimized sizes="4rem" className="object-cover" />
              </span>
            ),
          },
          {
            key: 'file',
            header: c.file,
            sortKey: 'filename',
            isPrimary: true,
            cell: (r) => (
              <span className="flex flex-col">
                <Link href={`/admin/media/${r.id}`} className={rowActionStyles}>
                  {r.filename}
                </Link>
                <span className="text-sm text-stone-700">{r.alt || l.noAlt}</span>
              </span>
            ),
          },
          { key: 'used', header: c.used, cell: (r) => l.usedCount(r.usedCount) },
          {
            key: 'added',
            header: c.added,
            sortKey: 'createdAt',
            cell: (r) => <time dateTime={r.createdAt}>{formatTimestamp(r.createdAt)}</time>,
          },
          {
            key: 'actions',
            header: c.actions,
            align: 'end',
            isLabelHiddenOnPhones: true,
            cell: (r) => (
              <Link
                href={`/admin/media/${r.id}`}
                aria-label={l.editItem(r.filename)}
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
