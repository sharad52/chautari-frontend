import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { HomepageOrderEditor } from '@/components/admin/homepage/HomepageOrderEditor';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { loadHomepageRows } from '@/server/admin/homepage';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.homepage;

export const metadata: Metadata = { title: l.title };

export default async function HomepageAdminPage() {
  const { accessToken } = await requireSuperadmin('/admin/homepage');
  const header = <AdminPageHeader title={l.title} description={l.description} />;
  let rows;
  try {
    rows = await loadHomepageRows(accessToken);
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
      <HomepageOrderEditor rows={rows} />
    </div>
  );
}
