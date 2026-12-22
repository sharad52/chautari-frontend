import { headers } from 'next/headers';
import { AdminTopBar } from '@/components/admin/AdminTopBar';
import { SessionTimer } from '@/components/admin/SessionTimer';
import { requireSuperadmin } from '@/server/session/admin';

/**
 * Every signed-in admin page. The guard runs here and again in each page and
 * action: a layout alone is not enough, and nothing below renders for anyone
 * but a superadmin who finished MFA.
 */
export default async function AdminPanelLayout({ children }: LayoutProps<'/admin'>) {
  // Set by Proxy from the request URL (never from the client); only a hint for returnTo.
  const path = (await headers()).get('x-hst-path') ?? '/admin';
  const { admin, checkedAt } = await requireSuperadmin(path);
  return (
    <div className="min-h-dvh bg-stone-50">
      <AdminTopBar name={admin.name} />
      <SessionTimer
        idleExpiresAt={admin.idleExpiresAt}
        absoluteExpiresAt={admin.absoluteExpiresAt}
        checkedAt={checkedAt}
      />
      <main id="main" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        {children}
      </main>
    </div>
  );
}
