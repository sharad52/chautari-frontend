import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { AuthShell } from '@/components/auth/AuthShell';
import { EmailLinkForm } from '@/components/auth/EmailLinkForm';
import { linkClass } from '@/components/auth/LoginForm';
import { getDictionary } from '@/i18n';

const t = getDictionary('en').auth;

export const metadata: Metadata = {
  title: t.checkEmail.metaTitle,
  robots: { index: false, follow: false },
};

export default async function CheckEmailPage() {
  await connection();
  return (
    <AuthShell title={t.checkEmail.title} lead={t.checkEmail.lead}>
      <ul className="list-disc space-y-2 pl-5 text-stone-900">
        {t.checkEmail.tips.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>
      <p className="mt-4">
        <Link href="/login" className={linkClass}>
          {t.checkEmail.login}
        </Link>
      </p>
      <h2 className="mt-8 mb-4 font-display text-2xl font-semibold text-stone-900">
        {t.checkEmail.resendTitle}
      </h2>
      <EmailLinkForm kind="resend" />
    </AuthShell>
  );
}
