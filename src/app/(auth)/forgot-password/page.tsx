import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { AuthShell } from '@/components/auth/AuthShell';
import { EmailLinkForm } from '@/components/auth/EmailLinkForm';
import { linkClass } from '@/components/auth/LoginForm';
import { getDictionary } from '@/i18n';

const t = getDictionary('en').auth;

export const metadata: Metadata = {
  title: t.forgot.metaTitle,
  robots: { index: false, follow: false },
};

export default async function ForgotPasswordPage() {
  await connection();
  return (
    <AuthShell title={t.forgot.title} lead={t.forgot.lead}>
      <EmailLinkForm kind="forgot" />
      <p className="mt-6">
        <Link href="/login" className={linkClass}>
          {t.forgot.back}
        </Link>
      </p>
    </AuthShell>
  );
}
