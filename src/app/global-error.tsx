'use client'; // Replaces the root layout when the layout itself fails

import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import './globals.css';

const t = getDictionary('en');

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        <title>{t.error.title}</title>
        <main id="main" className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <ErrorState
            headingLevel={1}
            title={t.error.title}
            actions={<Button onClick={() => retry()}>{t.error.retry}</Button>}
          >
            <p>{t.error.body}</p>
          </ErrorState>
        </main>
      </body>
    </html>
  );
}
