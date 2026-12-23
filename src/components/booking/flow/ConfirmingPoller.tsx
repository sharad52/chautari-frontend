'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { getDictionary } from '@/i18n';

const EVERY_MS = 3000;
const FOR_MS = 120_000;

/**
 * While a payment is being confirmed: asks the server for the page again
 * every 3 seconds for up to 2 minutes. The server decides what the page
 * shows; when the status settles this component is no longer rendered.
 */
export function ConfirmingPoller() {
  const t = getDictionary('en').bookingFlow.result.confirming;
  const router = useRouter();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const started = Date.now();
    const id = window.setInterval(() => {
      if (Date.now() - started >= FOR_MS) {
        window.clearInterval(id);
        setSlow(true);
        return;
      }
      router.refresh();
    }, EVERY_MS);
    return () => window.clearInterval(id);
  }, [router]);
  return (
    <p role="status" className={slow ? 'font-semibold text-stone-900' : 'text-sm text-stone-700'}>
      {slow ? t.slow : t.checking}
    </p>
  );
}
