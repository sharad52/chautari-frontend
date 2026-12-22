import type { ReactNode } from 'react';
import { BrandMark } from '@/components/brand/BrandMark';
import { SkipLink } from '@/components/layout/SkipLink';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';

export type AdminAuthFrameProps = {
  title: string;
  lead?: string;
  notice?: string;
  children: ReactNode;
};

/**
 * The admin login steps: a quiet page with no public navigation and no link
 * to signup or password reset. Admin accounts come from the backend CLI only.
 */
export function AdminAuthFrame({ title, lead, notice, children }: AdminAuthFrameProps) {
  const t = getDictionary('en');
  return (
    <>
      <SkipLink label={t.a11y.skipToContent} />
      <main id="main" className="min-h-dvh bg-stone-100 px-4 py-10 sm:px-6 sm:py-16">
        <div className="mx-auto max-w-md">
          <p className="flex items-center gap-3 font-semibold text-stone-700">
            <BrandMark className="size-10 ring-1 ring-stone-300" />
            <span>
              {t.site.name} <span aria-hidden="true">·</span> {t.admin.area}
            </span>
          </p>
          <h1 className="mt-8 font-display text-3xl font-semibold text-stone-900 sm:text-4xl">
            {title}
          </h1>
          {lead ? <p className="mt-2 text-lg text-stone-700">{lead}</p> : null}
          {notice ? (
            <p
              role="status"
              className="mt-6 flex gap-3 rounded-card border border-marigold-600 bg-marigold-100 p-4 text-stone-900"
            >
              <Icon name="info" className="mt-0.5 size-5 shrink-0 text-stone-700" />
              {notice}
            </p>
          ) : null}
          <Card padding={6} className="mt-6">
            {children}
          </Card>
        </div>
      </main>
    </>
  );
}
