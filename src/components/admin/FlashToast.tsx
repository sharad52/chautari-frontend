'use client';

import { useToast } from '@astryxdesign/core/Toast';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { getDictionary } from '@/i18n';
import { FLASH_COOKIE, readFlash } from './flash';

const SUBMIT_WINDOW_MS = 60_000;

/**
 * Shows the message an action left for the next page, once, then deletes it.
 * Checks on every route change, and also when the cookie is set: after a save
 * the action redirects to the same address, so the route does not change.
 * (Where the Cookie Store API is missing, a same-address save shows no toast;
 * the page itself still shows the new state.)
 */
export function FlashToast() {
  const showToast = useToast();
  const pathname = usePathname();
  useEffect(() => {
    // Every admin tab hears the change; only the one that submitted, and has
    // not shown its message yet, shows it.
    let submittedAt = 0;
    function check() {
      const code = readFlash(document.cookie);
      if (!code) return;
      submittedAt = 0;
      document.cookie = `${FLASH_COOKIE}=; Path=/admin; Max-Age=0; SameSite=Strict`;
      showToast({ body: getDictionary('en').admin.toast[code], type: 'info', uniqueID: 'flash' });
    }
    check();
    const onSubmit = () => {
      submittedAt = Date.now();
    };
    const store = typeof window.cookieStore === 'undefined' ? null : window.cookieStore;
    const onChange = (e: CookieChangeEvent) => {
      if (Date.now() - submittedAt > SUBMIT_WINDOW_MS) return;
      if (e.changed.some((c) => c.name === FLASH_COOKIE)) check();
    };
    document.addEventListener('submit', onSubmit, true);
    store?.addEventListener('change', onChange);
    return () => {
      document.removeEventListener('submit', onSubmit, true);
      store?.removeEventListener('change', onChange);
    };
  }, [pathname, showToast]);
  return null;
}
