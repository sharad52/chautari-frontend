import type { Metadata } from 'next';
import { SiteFrame } from '@/components/layout/SiteFrame';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { EmptyState } from '@/components/ui/EmptyState';
import { getDictionary } from '@/i18n';

const t = getDictionary('en');

export const metadata: Metadata = {
  title: t.notFound.metaTitle,
};

export default function NotFound() {
  // Rendered by the root layout, outside the (site) group, so it brings the frame.
  return (
    <SiteFrame>
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <EmptyState
          description={t.notFound.body}
          headingLevel={1}
          title={t.notFound.title}
          actions={<ButtonLink href="/" label={t.notFound.backHome} />}
        />
      </div>
    </SiteFrame>
  );
}
