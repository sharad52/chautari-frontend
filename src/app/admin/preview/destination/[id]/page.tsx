import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { DestinationView } from '@/components/destinations/DestinationView';
import { SkipLink } from '@/components/layout/SkipLink';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { env } from '@/lib/env';
import { isBackendError } from '@/server/api';
import { loadDestinationPreview } from '@/server/admin/destination-preview';
import { requireSuperadmin } from '@/server/session/admin';

const t = getDictionary('en');
const p = t.admin.destinations.preview;

export const metadata: Metadata = { title: t.admin.destinations.actions.preview };

/**
 * A destination in any status, drawn with the public page's components. Only
 * for the signed-in owner; the admin area is noindex and never cached.
 */
export default async function DestinationPreviewPage({
  params,
}: PageProps<'/admin/preview/destination/[id]'>) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const { accessToken } = await requireSuperadmin(`/admin/preview/destination/${id}`);
  let preview;
  try {
    preview = await loadDestinationPreview(accessToken, id);
  } catch (e) {
    if (isBackendError(e) && e.status === 404) notFound();
    throw e;
  }
  const notice = (
    <div
      role="note"
      className="sticky top-0 z-30 border-b border-marigold-600 bg-marigold-100 text-stone-900"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <p className="flex items-center gap-2 font-semibold">
          <Icon name="eye" className="size-5 shrink-0" />
          {preview.status === 'published' ? p.bannerPublished : p.banner}
        </p>
        <Link
          href={`/admin/destinations/${id}`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-control font-semibold text-pipal-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
        >
          <Icon name="arrowLeft" className="size-4" />
          {p.back}
        </Link>
      </div>
      <p className="mx-auto max-w-6xl px-4 pb-2 text-sm sm:px-6">{p.noPackages}</p>
    </div>
  );
  return (
    <>
      <SkipLink label={t.a11y.skipToContent} />
      {notice}
      <main id="main" tabIndex={-1}>
        <DestinationView d={preview.page} t={t} mapTileUrl={env.mapTileUrl} />
      </main>
    </>
  );
}
