import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { RouteForm } from '@/components/admin/routes/RouteForm';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { env } from '@/lib/env';
import { isBackendError } from '@/server/api';
import { loadDestinationOptions } from '@/server/admin/editor-data';
import { loadRoute } from '@/server/admin/routes';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.routes;

async function load(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const { accessToken } = await requireSuperadmin(`/admin/routes/${id}`);
  try {
    const [item, destinations] = await Promise.all([
      loadRoute(accessToken, id),
      loadDestinationOptions(accessToken),
    ]);
    return { ok: true as const, item, destinations };
  } catch (e) {
    if (isBackendError(e) && e.status === 404) notFound();
    return { ok: false as const };
  }
}

export async function generateMetadata({
  params,
}: PageProps<'/admin/routes/[id]'>): Promise<Metadata> {
  const r = await load((await params).id);
  return { title: r.ok ? r.item.meta.name : l.title };
}

export default async function EditRoutePage({ params }: PageProps<'/admin/routes/[id]'>) {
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
      <AdminPageHeader title={meta.name} description={l.editDescription} />
      <RouteForm
        key={`form-${meta.version}`}
        id={meta.id}
        version={meta.version}
        isPublished={meta.status === 'published'}
        initial={values}
        destinations={r.destinations}
        mapTileUrl={env.mapTileUrl}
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
