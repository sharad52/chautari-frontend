import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { FaqForm } from '@/components/admin/faqs/FaqForm';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { isBackendError } from '@/server/api';
import { loadFaq, loadFaqPlaces } from '@/server/admin/faqs';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.faqs;

async function load(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const { accessToken } = await requireSuperadmin(`/admin/faqs/${id}`);
  try {
    const [item, places] = await Promise.all([
      loadFaq(accessToken, id),
      loadFaqPlaces(accessToken),
    ]);
    return { ok: true as const, item, places };
  } catch (e) {
    if (isBackendError(e) && e.status === 404) notFound();
    return { ok: false as const };
  }
}

export async function generateMetadata({
  params,
}: PageProps<'/admin/faqs/[id]'>): Promise<Metadata> {
  const r = await load((await params).id);
  return { title: r.ok ? r.item.meta.question : l.title };
}

export default async function EditFaqPage({ params }: PageProps<'/admin/faqs/[id]'>) {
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
      <AdminPageHeader title={meta.question} description={l.editDescription} />
      <FaqForm
        key={`form-${meta.version}`}
        id={meta.id}
        version={meta.version}
        initial={values}
        destinations={r.places.destinations}
        packages={r.places.packages}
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
