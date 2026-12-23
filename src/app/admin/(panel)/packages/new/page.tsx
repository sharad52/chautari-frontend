import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { DeparturesSection } from '@/components/admin/packages/DeparturesSection';
import { PackageForm } from '@/components/admin/packages/PackageForm';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { emptyPackageForm } from '@/lib/admin/package-form';
import { loadPackageEditorData, type PackageEditorData } from '@/server/admin/package-editor';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.packages;

export const metadata: Metadata = { title: l.newTitle };

export default async function NewPackagePage() {
  const { accessToken } = await requireSuperadmin('/admin/packages/new');
  const header = <AdminPageHeader title={l.newTitle} description={l.newDescription} />;
  let data: PackageEditorData;
  try {
    data = await loadPackageEditorData(accessToken);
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
      <PackageForm
        id={null}
        version={null}
        isPublished={false}
        initial={emptyPackageForm}
        {...data}
      />
      <DeparturesSection packageId={null} departures={[]} today="" />
    </div>
  );
}
