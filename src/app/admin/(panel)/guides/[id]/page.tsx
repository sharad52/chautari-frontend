import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { GuideForm } from '@/components/admin/guides/GuideForm';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { isBackendError } from '@/server/api';
import { loadDestinationOptions, loadMediaOptions } from '@/server/admin/editor-data';
import { loadGuide } from '@/server/admin/guides';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.guides;

async function load(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const { accessToken } = await requireSuperadmin(`/admin/guides/${id}`);
  try {
    const [item, destinations, media] = await Promise.all([
      loadGuide(accessToken, id),
      loadDestinationOptions(accessToken),
      loadMediaOptions(accessToken),
    ]);
    return { ok: true as const, item, destinations, media };
  } catch (e) {
    if (isBackendError(e) && e.status === 404) notFound();
    return { ok: false as const };
  }
}

export async function generateMetadata({
  params,
}: PageProps<'/admin/guides/[id]'>): Promise<Metadata> {
  const r = await load((await params).id);
  return { title: r.ok ? r.item.meta.name : l.title };
}

export default async function EditGuidePage({ params }: PageProps<'/admin/guides/[id]'>) {
  const r = await load((await params).id);
  if (!r.ok) {
    return (
      <div className="flex flex-col gap-8">
        <AdminPageHeader title={l.title} />
        <ErrorState title={l.loadError} />
      </div>
    );
  }
  const { meta, values } = r.item;
  return (
    <div className="flex flex-col gap-8">
      <AdminPageHeader
        title={meta.name}
        description={l.editDescription}
        actions={
          meta.status === 'published' ? (
            <ButtonLink
              href={`/guides/${meta.slug}`}
              target="_blank"
              rel="noopener"
              variant="secondary"
              label={l.viewOnSite}
              icon={<Icon name="external" className="size-5" />}
            />
          ) : undefined
        }
      />
      <GuideForm
        key={`form-${meta.version}`}
        id={meta.id}
        version={meta.version}
        isPublished={meta.status === 'published'}
        initial={values}
        destinations={r.destinations}
        media={r.media}
        publish={{
          id: meta.id,
          version: meta.version,
          status: meta.status,
          updatedAt: meta.updatedAt,
          isDeletable: meta.isDeletable,
        }}
      />
    </div>
  );
}
