import type { Metadata } from 'next';
import { connection } from 'next/server';
import { AuthShell } from '@/components/auth/AuthShell';
import { ResetPasswordForm } from '@/components/auth/TokenForms';
import { getDictionary } from '@/i18n';

const t = getDictionary('en');

export const metadata: Metadata = {
  title: t.auth.reset.metaTitle,
  robots: { index: false, follow: false },
};

/** Opened from an emailed link; the token is in the fragment and read in the browser. */
export default async function ResetPasswordPage() {
  await connection();
  return (
    <AuthShell title={t.auth.reset.title} lead={t.auth.reset.lead}>
      <noscript>
        <p className="mb-4 font-semibold text-brick-700">{t.a11y.needsJavaScript}</p>
      </noscript>
      <ResetPasswordForm />
    </AuthShell>
  );
}
