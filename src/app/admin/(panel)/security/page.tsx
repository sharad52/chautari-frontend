import type { Metadata } from 'next';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { FormSection } from '@/components/admin/FormSection';
import { AuthenticatorRotation } from '@/components/admin/security/AuthenticatorRotation';
import { PasswordForm } from '@/components/admin/security/PasswordForm';
import { RecoveryCodes } from '@/components/admin/security/RecoveryCodes';
import { SessionList } from '@/components/admin/security/SessionList';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { loadSessions, SECURITY_PATH, type SessionRow } from '@/server/admin/security';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.security;

export const metadata: Metadata = { title: l.title };

/** The signed-in admin's own security settings. Every action checks again on the server. */
export default async function MySecurityPage() {
  const { admin, accessToken } = await requireSuperadmin(SECURITY_PATH);
  let sessions: SessionRow[] | null;
  try {
    sessions = await loadSessions(accessToken);
  } catch {
    // One section failing must not hide the others.
    sessions = null;
  }

  return (
    <div className="flex flex-col gap-8">
      <AdminPageHeader title={l.title} description={l.description} />
      <FormSection title={l.password.title} description={l.password.lead}>
        <PasswordForm />
      </FormSection>
      <FormSection title={l.authenticator.title}>
        <AuthenticatorRotation />
      </FormSection>
      <FormSection title={l.codes.title}>
        <RecoveryCodes left={admin.recoveryCodesLeft ?? null} />
      </FormSection>
      <FormSection title={l.sessions.title}>
        {sessions ? <SessionList rows={sessions} /> : <ErrorState title={l.loadError} />}
      </FormSection>
    </div>
  );
}
