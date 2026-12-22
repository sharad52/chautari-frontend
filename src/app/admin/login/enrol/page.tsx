import type { Metadata } from 'next';
import { AdminAuthFrame } from '@/components/admin/AdminAuthFrame';
import { EnrolStep } from '@/components/admin/EnrolStep';
import { QrCode } from '@/components/admin/QrCode';
import { getDictionary } from '@/i18n';
import { safeReturnTo } from '@/lib/return-to';
import { enrolment } from '@/server/auth/admin-forms';

const t = getDictionary('en').admin;

export const metadata: Metadata = { title: t.enrol.metaTitle };

/**
 * First-login MFA setup. It renders the same component whatever the state, so
 * the recovery codes the confirm action returned stay on screen when the page
 * renders again after the pending cookie is gone.
 */
export default async function AdminEnrolPage({ searchParams }: PageProps<'/admin/login/enrol'>) {
  const { returnTo: raw } = await searchParams;
  const returnTo = safeReturnTo(raw, '/admin', { within: '/admin' });
  const step = await enrolment();
  return (
    <AdminAuthFrame title={t.enrol.title} lead={t.enrol.lead}>
      {step.status === 'ready' ? (
        <EnrolStep
          status="ready"
          secret={step.secret}
          qr={<QrCode value={step.otpauthUri} label={t.enrol.qrLabel} />}
          returnTo={returnTo}
        />
      ) : (
        <EnrolStep status={step.status} returnTo={returnTo} />
      )}
    </AdminAuthFrame>
  );
}
