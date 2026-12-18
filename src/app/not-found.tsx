import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { EmptyState } from '@/components/ui/EmptyState';
import { getDictionary } from '@/i18n';

const t = getDictionary('en');

export const metadata: Metadata = {
  title: t.notFound.metaTitle,
};

export default function NotFound() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <EmptyState
        headingLevel={1}
        title={t.notFound.title}
        actions={<ButtonLink href="/">{t.notFound.backHome}</ButtonLink>}
      >
        <p>{t.notFound.body}</p>
      </EmptyState>
    </div>
  );
}
