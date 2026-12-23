import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { PageForm } from '@/components/admin/pages/PageForm';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { isBackendError } from '@/server/api';
import { loadPage } from '@/server/admin/pages';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.pages;

async function load(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const { accessToken } = await requireSuperadmin(`/admin/pages/${id}`);
  try {
    return { ok: true as const, item: await loadPage(accessToken, id) };
  } catch (e) {
    if (isBackendError(e) && e.status === 404) notFound();
    return { ok: false as const };
  }
}

export async function generateMetadata({
  params,
}: PageProps<'/admin/pages/[id]'>): Promise<Metadata> {
  const r = await load((await params).id);
  return { title: r.ok ? r.item.meta.title : l.title };
}

export default async function EditPagePage({ params }: PageProps<'/admin/pages/[id]'>) {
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
        title={meta.title}
        description={l.editDescription}
        actions={
          meta.status === 'published' ? (
            <ButtonLink
              href={`/${meta.slug}`}
              target="_blank"
              rel="noopener"
              variant="secondary"
              label={l.viewOnSite}
              icon={<Icon name="external" className="size-5" />}
            />
          ) : undefined
        }
      />
      <PageForm
        key={`form-${meta.version}`}
        id={meta.id}
        version={meta.version}
        isPublished={meta.status === 'published'}
        initial={values}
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
