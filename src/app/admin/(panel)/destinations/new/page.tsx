import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { DestinationForm } from '@/components/admin/destinations/DestinationForm';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { emptyDestinationForm } from '@/lib/admin/destination-form';
import { loadEditorData } from '@/server/admin/destinations';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.destinations;

export const metadata: Metadata = { title: l.newTitle };

export default async function NewDestinationPage() {
  const { accessToken } = await requireSuperadmin('/admin/destinations/new');
  const header = <AdminPageHeader title={l.newTitle} description={l.newDescription} />;
  let data;
  try {
    data = await loadEditorData(accessToken);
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
      <DestinationForm
        id={null}
        version={null}
        isPublished={false}
        initial={emptyDestinationForm}
        regions={data.regions}
        routes={[]}
        media={data.media}
      />
    </div>
  );
}
