import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { TestimonialForm } from '@/components/admin/testimonials/TestimonialForm';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { isBackendError } from '@/server/api';
import {
  loadDestinationOptions,
  loadMediaOptions,
  loadPackageOptions,
} from '@/server/admin/editor-data';
import { loadTestimonial } from '@/server/admin/testimonials';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.testimonials;

async function load(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const { accessToken } = await requireSuperadmin(`/admin/testimonials/${id}`);
  try {
    const [item, destinations, packages, media] = await Promise.all([
      loadTestimonial(accessToken, id),
      loadDestinationOptions(accessToken),
      loadPackageOptions(accessToken),
      loadMediaOptions(accessToken),
    ]);
    return { ok: true as const, item, destinations, packages, media };
  } catch (e) {
    if (isBackendError(e) && e.status === 404) notFound();
    return { ok: false as const };
  }
}

export async function generateMetadata({
  params,
}: PageProps<'/admin/testimonials/[id]'>): Promise<Metadata> {
  const r = await load((await params).id);
  return { title: r.ok ? r.item.meta.authorName : l.title };
}

export default async function EditTestimonialPage({
  params,
}: PageProps<'/admin/testimonials/[id]'>) {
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
      <AdminPageHeader title={meta.authorName} description={l.editDescription} />
      <TestimonialForm
        key={`form-${meta.version}`}
        id={meta.id}
        version={meta.version}
        initial={values}
        destinations={r.destinations}
        packages={r.packages}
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
