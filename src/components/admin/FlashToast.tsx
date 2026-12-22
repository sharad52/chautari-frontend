'use client';

import { useToast } from '@astryxdesign/core/Toast';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { getDictionary } from '@/i18n';
import { FLASH_COOKIE, readFlash } from './flash';

/** Shows the message an action left for the next page, once, then deletes it. */
export function FlashToast() {
  const showToast = useToast();
  const pathname = usePathname();
  useEffect(() => {
    const code = readFlash(document.cookie);
    if (!code) return;
    document.cookie = `${FLASH_COOKIE}=; Path=/admin; Max-Age=0; SameSite=Strict`;
    showToast({ body: getDictionary('en').admin.toast[code], type: 'info', uniqueID: 'flash' });
  }, [pathname, showToast]);
  return null;
}
