import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { DeparturesSection } from '@/components/admin/packages/DeparturesSection';
import { PackageForm } from '@/components/admin/packages/PackageForm';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { todayInNepal } from '@/lib/dates';
import { isBackendError } from '@/server/api';
import { loadPackageEditorData } from '@/server/admin/package-editor';
import { loadPackage } from '@/server/admin/packages';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.packages;

async function load(id: string) {
  if (!z.uuid().safeParse(id).success) notFound();
  const { accessToken } = await requireSuperadmin(`/admin/packages/${id}`);
  try {
    const [item, data] = await Promise.all([
      loadPackage(accessToken, id),
      loadPackageEditorData(accessToken),
    ]);
    return { ok: true as const, item, data };
  } catch (e) {
    if (isBackendError(e) && e.status === 404) notFound();
    return { ok: false as const };
  }
}

export async function generateMetadata({
  params,
}: PageProps<'/admin/packages/[id]'>): Promise<Metadata> {
  const r = await load((await params).id);
  return { title: r.ok ? r.item.meta.title : l.title };
}

export default async function EditPackagePage({ params }: PageProps<'/admin/packages/[id]'>) {
  const r = await load((await params).id);
  if (!r.ok) {
    return (
      <div className="flex flex-col gap-8">
        <AdminPageHeader title={l.title} />
        <ErrorState title={l.loadError} />
      </div>
    );
  }
  const { meta, values, departures } = r.item;
  return (
    <div className="flex flex-col gap-8">
      <AdminPageHeader
        title={meta.title}
        description={l.editDescription}
        actions={
          meta.status === 'published' ? (
            <ButtonLink
              href={`/packages/${meta.slug}`}
              target="_blank"
              rel="noopener"
              variant="secondary"
              label={l.viewOnSite}
              icon={<Icon name="external" className="size-5" />}
            />
          ) : undefined
        }
      />
      <PackageForm
        key={`form-${meta.version}`}
        id={meta.id}
        version={meta.version}
        isPublished={meta.status === 'published'}
        initial={values}
        {...r.data}
        publish={{
          id: meta.id,
          version: meta.version,
          status: meta.status,
          updatedAt: meta.updatedAt,
          isDeletable: meta.isDeletable,
        }}
      />
      <DeparturesSection packageId={meta.id} departures={departures} today={todayInNepal()} />
    </div>
  );
}
