import type { Metadata } from 'next';
import { connection } from 'next/server';
import { AuthShell } from '@/components/auth/AuthShell';
import { VerifyEmailForm } from '@/components/auth/TokenForms';
import { getDictionary } from '@/i18n';

const t = getDictionary('en');

export const metadata: Metadata = {
  title: t.auth.verify.metaTitle,
  robots: { index: false, follow: false },
};

/** Opened from an emailed link; the token is in the fragment and read in the browser. */
export default async function VerifyEmailPage() {
  await connection();
  return (
    <AuthShell title={t.auth.verify.title} lead={t.auth.verify.lead}>
      <noscript>
        <p className="mb-4 font-semibold text-brick-700">{t.a11y.needsJavaScript}</p>
      </noscript>
      <VerifyEmailForm />
    </AuthShell>
  );
}
