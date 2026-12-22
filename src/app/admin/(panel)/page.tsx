import type { Metadata } from 'next';
import { getDictionary } from '@/i18n';
import { requireSuperadmin } from '@/server/session/admin';

const t = getDictionary('en').admin;

export const metadata: Metadata = { title: t.dashboard.metaTitle };

export default async function AdminDashboardPage() {
  const { admin } = await requireSuperadmin('/admin');
  return (
    <>
      <h1 className="font-display text-3xl font-semibold text-stone-900 sm:text-4xl">
        {t.dashboard.title(admin.name)}
      </h1>
      <p className="mt-3 max-w-prose text-lg text-stone-700">{t.dashboard.lead}</p>
    </>
  );
}
