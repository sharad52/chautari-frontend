import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { FaqForm } from '@/components/admin/faqs/FaqForm';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { emptyFaqForm } from '@/lib/admin/faq-form';
import { loadFaqPlaces } from '@/server/admin/faqs';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.faqs;

export const metadata: Metadata = { title: l.newTitle };

export default async function NewFaqPage() {
  const { accessToken } = await requireSuperadmin('/admin/faqs/new');
  const header = <AdminPageHeader title={l.newTitle} description={l.newDescription} />;
  let places;
  try {
    places = await loadFaqPlaces(accessToken);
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
      <FaqForm
        id={null}
        version={null}
        initial={emptyFaqForm}
        destinations={places.destinations}
        packages={places.packages}
      />
    </div>
  );
}
