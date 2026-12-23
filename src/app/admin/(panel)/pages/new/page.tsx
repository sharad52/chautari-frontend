import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { PageForm } from '@/components/admin/pages/PageForm';
import { getDictionary } from '@/i18n';
import { emptyPageForm } from '@/lib/admin/page-form';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.pages;

export const metadata: Metadata = { title: l.newTitle };

export default async function NewPagePage() {
  await requireSuperadmin('/admin/pages/new');
  return (
    <div className="flex flex-col gap-8">
      <AdminPageHeader title={l.newTitle} description={l.newDescription} />
      <PageForm id={null} version={null} isPublished={false} initial={emptyPageForm} />
    </div>
  );
}
