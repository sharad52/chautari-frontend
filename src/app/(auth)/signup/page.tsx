import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { AuthShell } from '@/components/auth/AuthShell';
import { SignupForm } from '@/components/auth/SignupForm';
import { getDictionary } from '@/i18n';
import { countryOptions } from '@/lib/countries';
import { getVisitorSession } from '@/server/session/visitor';

const t = getDictionary('en').auth;

export const metadata: Metadata = {
  title: t.signup.metaTitle,
  robots: { index: false, follow: false },
};

export default async function SignupPage() {
  await connection(); // rendered per request, for the nonce CSP
  if (await getVisitorSession()) redirect('/account');
  return (
    <AuthShell eyebrow={t.signup.eyebrow} title={t.signup.title} lead={t.signup.lead}>
      <SignupForm countries={countryOptions('en')} />
    </AuthShell>
  );
}
