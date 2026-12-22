import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { DestinationForm } from '@/components/admin/destinations/DestinationForm';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { isBackendError } from '@/server/api';
import { loadDestination, loadEditorData } from '@/server/admin/destinations';
import { loadRouteOptions } from '@/server/admin/editor-data';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.destinations;

async function load(id: string) {
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) notFound();
  const { accessToken } = await requireSuperadmin(`/admin/destinations/${id}`);
  try {
    const [item, data, routes] = await Promise.all([
      loadDestination(accessToken, parsed.data),
      loadEditorData(accessToken),
      loadRouteOptions(accessToken, parsed.data),
    ]);
    return { ok: true as const, item, data, routes };
  } catch (e) {
    if (isBackendError(e) && e.status === 404) notFound();
    return { ok: false as const };
  }
}

export async function generateMetadata({
  params,
}: PageProps<'/admin/destinations/[id]'>): Promise<Metadata> {
  const r = await load((await params).id);
  return { title: r.ok ? r.item.meta.name : l.title };
}

export default async function EditDestinationPage({
  params,
}: PageProps<'/admin/destinations/[id]'>) {
  const { id } = await params;
  const r = await load(id);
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
          <>
            <ButtonLink
              href={`/admin/preview/destination/${meta.id}`}
              variant="secondary"
              label={l.actions.preview}
              icon={<Icon name="eye" className="size-5" />}
            />
            {meta.status === 'published' ? (
              <ButtonLink
                href={`/destinations/${meta.slug}`}
                target="_blank"
                rel="noopener"
                variant="ghost"
                label={l.viewOnSite}
                icon={<Icon name="external" className="size-5" />}
              />
            ) : null}
          </>
        }
      />
      <DestinationForm
        key={`form-${meta.version}`}
        id={meta.id}
        version={meta.version}
        isPublished={meta.status === 'published'}
        initial={values}
        regions={r.data.regions}
        routes={r.routes}
        media={r.data.media}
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
