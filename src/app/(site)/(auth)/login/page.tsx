import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/AuthShell';
import { LoginForm } from '@/components/auth/LoginForm';
import { getDictionary } from '@/i18n';
import { safeReturnTo } from '@/lib/return-to';
import { serverEnv } from '@/server/env';
import { getVisitorSession } from '@/server/session/visitor';

const t = getDictionary('en').auth;

export const metadata: Metadata = {
  title: t.login.metaTitle,
  robots: { index: false, follow: false },
};

const NOTICES = {
  verified: t.login.emailVerified,
  'password-reset': t.login.passwordReset,
} as const;

export default async function LoginPage({ searchParams }: PageProps<'/login'>) {
  const { returnTo: raw, notice, reason } = await searchParams;
  const returnTo = safeReturnTo(raw, '/account');
  if (await getVisitorSession()) redirect(returnTo);

  const message =
    reason === 'expired'
      ? t.login.expired
      : typeof notice === 'string' && notice in NOTICES
        ? NOTICES[notice as keyof typeof NOTICES]
        : undefined;

  return (
    <AuthShell eyebrow={t.login.eyebrow} title={t.login.title} lead={t.login.lead} notice={message}>
      <LoginForm returnTo={returnTo} showStaffLink={serverEnv().showAdminLoginLink} />
    </AuthShell>
  );
}
