import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AdminAuthFrame } from '@/components/admin/AdminAuthFrame';
import { AdminLoginForm } from '@/components/admin/AdminLoginForm';
import { getDictionary } from '@/i18n';
import { safeReturnTo } from '@/lib/return-to';
import { getAdminSession } from '@/server/session/admin';

const t = getDictionary('en').admin;

export const metadata: Metadata = { title: t.login.metaTitle };

const isReason = (r: unknown): r is keyof typeof t.login.reasons =>
  typeof r === 'string' && Object.hasOwn(t.login.reasons, r);

/** There is no admin signup and no admin password reset: the backend CLI does both. */
export default async function AdminLoginPage({ searchParams }: PageProps<'/admin/login'>) {
  const { returnTo: raw, reason } = await searchParams;
  const returnTo = safeReturnTo(raw, '/admin', { within: '/admin' });
  if (await getAdminSession()) redirect(returnTo);
  return (
    <AdminAuthFrame
      title={t.login.title}
      lead={t.login.lead}
      notice={isReason(reason) ? t.login.reasons[reason] : undefined}
    >
      <AdminLoginForm returnTo={returnTo} />
    </AdminAuthFrame>
  );
}
