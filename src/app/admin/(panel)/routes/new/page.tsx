import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { RouteForm } from '@/components/admin/routes/RouteForm';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { env } from '@/lib/env';
import { emptyRouteForm } from '@/lib/admin/route-form';
import { loadDestinationOptions } from '@/server/admin/editor-data';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.routes;

export const metadata: Metadata = { title: l.newTitle };

export default async function NewRoutePage() {
  const { accessToken } = await requireSuperadmin('/admin/routes/new');
  const header = <AdminPageHeader title={l.newTitle} description={l.newDescription} />;
  let destinations;
  try {
    destinations = await loadDestinationOptions(accessToken);
  } catch {
    return (
      <div className="flex flex-col gap-8">
        {header}
        <ErrorState title={l.loadError} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-8">
      {header}
      <RouteForm
        id={null}
        version={null}
        isPublished={false}
        initial={emptyRouteForm}
        destinations={destinations}
        mapTileUrl={env.mapTileUrl}
      />
    </div>
  );
}
