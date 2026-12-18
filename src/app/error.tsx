'use client'; // Error boundaries must be Client Components

import { useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';

const t = getDictionary('en');

export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest =
    error instanceof Error && 'digest' in error && typeof error.digest === 'string'
      ? error.digest
      : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <ErrorState
        headingLevel={1}
        title={t.error.title}
        actions={
          <>
            <Button onClick={() => retry()}>{t.error.retry}</Button>
            <ButtonLink href="/" variant="secondary">
              {t.error.backHome}
            </ButtonLink>
          </>
        }
      >
        <p>{t.error.body}</p>
        {digest ? <p className="mt-2 text-sm text-stone-700">{t.error.reference(digest)}</p> : null}
      </ErrorState>
    </div>
  );
}
