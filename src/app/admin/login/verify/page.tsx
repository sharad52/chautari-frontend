import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AdminAuthFrame } from '@/components/admin/AdminAuthFrame';
import { MfaCodeForm } from '@/components/admin/MfaCodeForm';
import { getDictionary } from '@/i18n';
import { safeReturnTo } from '@/lib/return-to';
import { serverEnv } from '@/server/env';
import { readMfaPending } from '@/server/session/cookies';

const t = getDictionary('en').admin;

export const metadata: Metadata = { title: t.verify.metaTitle };

export default async function AdminVerifyPage({ searchParams }: PageProps<'/admin/login/verify'>) {
  // Only someone who just passed the password step has this cookie.
  if (!readMfaPending(await cookies(), serverEnv())) redirect('/admin/login?reason=step');
  const { returnTo: raw, method } = await searchParams;
  const returnTo = safeReturnTo(raw, '/admin', { within: '/admin' });
  const recovery = method === 'recovery';
  const query = new URLSearchParams();
  if (!recovery) query.set('method', 'recovery');
  if (returnTo !== '/admin') query.set('returnTo', returnTo);
  const switchHref = `/admin/login/verify${query.size ? `?${query}` : ''}`;

  return (
    <AdminAuthFrame
      title={recovery ? t.verify.recoveryTitle : t.verify.title}
      lead={recovery ? t.verify.recoveryLead : t.verify.lead}
    >
      <MfaCodeForm
        key={recovery ? 'recovery' : 'app'}
        method={recovery ? 'recovery' : 'app'}
        returnTo={returnTo}
        switchHref={switchHref}
      />
    </AdminAuthFrame>
  );
}
