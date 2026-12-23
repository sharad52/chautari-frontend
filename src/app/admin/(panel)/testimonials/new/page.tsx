import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { TestimonialForm } from '@/components/admin/testimonials/TestimonialForm';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { emptyTestimonialForm } from '@/lib/admin/testimonial-form';
import {
  loadDestinationOptions,
  loadMediaOptions,
  loadPackageOptions,
} from '@/server/admin/editor-data';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.testimonials;

export const metadata: Metadata = { title: l.newTitle };

export default async function NewTestimonialPage() {
  const { accessToken } = await requireSuperadmin('/admin/testimonials/new');
  const header = <AdminPageHeader title={l.newTitle} description={l.newDescription} />;
  let data;
  try {
    const [destinations, packages, media] = await Promise.all([
      loadDestinationOptions(accessToken),
      loadPackageOptions(accessToken),
      loadMediaOptions(accessToken),
    ]);
    data = { destinations, packages, media };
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
      <TestimonialForm id={null} version={null} initial={emptyTestimonialForm} {...data} />
    </div>
  );
}
