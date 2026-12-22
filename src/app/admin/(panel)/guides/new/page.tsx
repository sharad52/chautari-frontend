import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { GuideForm } from '@/components/admin/guides/GuideForm';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { emptyGuideForm } from '@/lib/admin/guide-form';
import { loadDestinationOptions, loadMediaOptions } from '@/server/admin/editor-data';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.guides;

export const metadata: Metadata = { title: l.newTitle };

export default async function NewGuidePage() {
  const { accessToken } = await requireSuperadmin('/admin/guides/new');
  const header = <AdminPageHeader title={l.newTitle} description={l.newDescription} />;
  let data;
  try {
    const [destinations, media] = await Promise.all([
      loadDestinationOptions(accessToken),
      loadMediaOptions(accessToken),
    ]);
    data = { destinations, media };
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
      <GuideForm
        id={null}
        version={null}
        isPublished={false}
        initial={emptyGuideForm}
        destinations={data.destinations}
        media={data.media}
      />
    </div>
  );
}
