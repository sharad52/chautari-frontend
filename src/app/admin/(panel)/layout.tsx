import { cookies, headers } from 'next/headers';
import { AdminShell } from '@/components/admin/AdminShell';
import { NAV_COOKIE } from '@/components/admin/adminNav';
import { FlashToast } from '@/components/admin/FlashToast';
import { SessionTimer } from '@/components/admin/SessionTimer';
import { requireSuperadmin } from '@/server/session/admin';

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts;
  return letters.map((p) => p?.[0]?.toUpperCase() ?? '').join('') || '?';
}

/**
 * Every signed-in admin page. The guard runs here and again in each page and
 * action: a layout alone is not enough, and nothing below renders for anyone
 * but a superadmin who finished MFA.
 */
export default async function AdminPanelLayout({ children }: LayoutProps<'/admin'>) {
  // Set by Proxy from the request URL (never from the client); only a hint for returnTo.
  const path = (await headers()).get('x-hst-path') ?? '/admin';
  const { admin, checkedAt } = await requireSuperadmin(path);
  const isNavCollapsed = (await cookies()).get(NAV_COOKIE)?.value === 'collapsed';
  return (
    <AdminShell name={admin.name} initials={initialsOf(admin.name)} isNavCollapsed={isNavCollapsed}>
      <SessionTimer
        idleExpiresAt={admin.idleExpiresAt}
        absoluteExpiresAt={admin.absoluteExpiresAt}
        checkedAt={checkedAt}
      />
      <FlashToast />
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">{children}</div>
    </AdminShell>
  );
}
