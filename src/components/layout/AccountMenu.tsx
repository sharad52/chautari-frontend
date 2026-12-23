'use client';

import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { logoutAction } from '@/app/(site)/(auth)/actions';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import type { SessionSummary } from '@/server/session/summary';

const noopSubscribe = () => () => {};
const AUTH_PAGES = ['/login', '/signup', '/forgot-password', '/reset-password', '/verify-email'];

const pillClass =
  'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full border border-stone-500 px-2.5 sm:px-4 font-semibold text-pipal-800 hover:border-pipal-700 hover:bg-pipal-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 motion-safe:transition-colors';

function loginHref(pathname: string) {
  const skip =
    pathname === '/' || AUTH_PAGES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  return skip ? '/login' : `/login?returnTo=${encodeURIComponent(pathname)}`;
}

/**
 * The header's Login menu, or the visitor's avatar menu. It asks our own
 * server (GET /api/session) who is signed in, so the header stays static and
 * no token ever reaches the browser. Without JavaScript it is a Log in link.
 */
export function AccountMenu() {
  const t = getDictionary('en').auth.menu;
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
  const pathname = usePathname();
  const [session, setSession] = useState<SessionSummary | null>(null);
  const logoutForm = useRef<HTMLFormElement>(null);

  // Asked again after each navigation, so logging in or out shows at once.
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/session', { cache: 'no-store', signal: controller.signal })
      .then((r) => (r.ok ? (r.json() as Promise<SessionSummary>) : null))
      .then((s) => setSession(s ?? { signedIn: false, showAdminLink: false }))
      .catch((e: unknown) => {
        if (!(e instanceof DOMException && e.name === 'AbortError')) {
          setSession({ signedIn: false, showAdminLink: false });
        }
      });
    return () => controller.abort();
  }, [pathname]);

  if (!hydrated || !session) {
    return (
      <Link href={loginHref(pathname)} className={pillClass} aria-label={t.login}>
        <Icon name="user" className="size-5" />
        <span aria-hidden="true" className="max-sm:hidden">
          {t.login}
        </span>
      </Link>
    );
  }

  if (!session.signedIn) {
    return (
      <DropdownMenu
        renderTrigger={(props) => (
          <button {...props} type="button" aria-label={t.loginMenu} className={pillClass}>
            <Icon name="user" className="size-5" />
            <span aria-hidden="true" className="max-sm:hidden">
              {t.login}
            </span>
          </button>
        )}
        alignment="end"
        menuWidth="16rem"
        items={[
          { label: t.login, description: t.loginHint, href: loginHref(pathname) },
          { label: t.signup, description: t.signupHint, href: '/signup' },
          ...(session.showAdminLink
            ? [
                { type: 'divider' as const },
                { label: t.staff, description: t.staffHint, href: '/admin/login' },
              ]
            : []),
        ]}
      />
    );
  }

  return (
    <>
      <DropdownMenu
        alignment="end"
        menuWidth="14rem"
        renderTrigger={(props) => (
          <button
            {...props}
            type="button"
            aria-label={t.accountMenu(session.displayName)}
            className="inline-flex size-11 items-center justify-center rounded-full bg-pipal-700 font-semibold text-stone-50 hover:bg-pipal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 motion-safe:transition-colors"
          >
            <span aria-hidden="true">{session.initials}</span>
          </button>
        )}
        items={[
          { label: t.account, href: '/account' },
          { label: t.bookings, href: '/account/bookings' },
          { type: 'divider' },
          { label: t.logout, onClick: () => logoutForm.current?.requestSubmit() },
        ]}
      />
      <form ref={logoutForm} action={logoutAction} hidden />
    </>
  );
}
