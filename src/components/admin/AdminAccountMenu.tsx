'use client';

import { DropdownMenu } from '@astryxdesign/core/DropdownMenu';
import { useRef } from 'react';
import { adminLogoutAction } from '@/app/admin/actions';
import { getDictionary } from '@/i18n';

/** Initials button: who is signed in, My security, View site and Log out (a POST). */
export function AdminAccountMenu({ name, initials }: { name: string; initials: string }) {
  const t = getDictionary('en').admin.shell;
  const logoutForm = useRef<HTMLFormElement>(null);
  return (
    <>
      <DropdownMenu
        alignment="end"
        menuWidth="16rem"
        renderTrigger={(props) => (
          <button
            {...props}
            type="button"
            aria-label={t.accountMenu(name)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full p-1 pr-1 font-semibold text-stone-900 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 lg:pr-3"
          >
            <span
              aria-hidden="true"
              className="inline-flex size-9 items-center justify-center rounded-full bg-pipal-700 text-stone-50"
            >
              {initials}
            </span>
            <span aria-hidden="true" className="max-lg:hidden">
              {name}
            </span>
          </button>
        )}
        items={[
          {
            type: 'section',
            title: t.signedInAs(name),
            items: [
              { label: t.mySecurity, description: t.mySecurityHint, href: '/admin/security' },
              {
                label: t.viewSite,
                description: t.opensNewTab,
                href: '/',
                target: '_blank',
                rel: 'noopener',
              },
            ],
          },
          { type: 'divider' },
          { label: t.logout, onClick: () => logoutForm.current?.requestSubmit() },
        ]}
      />
      <form ref={logoutForm} action={adminLogoutAction} hidden />
    </>
  );
}
