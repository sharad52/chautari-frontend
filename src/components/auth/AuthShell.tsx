import type { ReactNode } from 'react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';

export type AuthShellProps = {
  title: string;
  eyebrow?: string;
  lead?: string;
  /** A message from the previous step, such as "your session has ended". */
  notice?: string;
  children: ReactNode;
};

/** Narrow page header and one card: the frame of every login and account page. */
export function AuthShell({ title, eyebrow, lead, notice, children }: AuthShellProps) {
  const t = getDictionary('en');
  return (
    <>
      <PageHeader
        width="narrow"
        eyebrow={eyebrow}
        title={title}
        lead={lead}
        breadcrumbs={{
          label: t.breadcrumbs.label,
          items: [{ label: t.breadcrumbs.home, href: '/' }, { label: title }],
        }}
      />
      {/* Same column as the narrow PageHeader, so the card lines up with the title. */}
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="max-w-xl">
          {notice ? (
            <p
              role="status"
              className="mb-6 flex gap-3 rounded-card border border-marigold-600 bg-marigold-100 p-4 text-stone-900"
            >
              <Icon name="info" className="mt-0.5 size-5 shrink-0 text-stone-700" />
              {notice}
            </p>
          ) : null}
          <Card padding={8}>{children}</Card>
        </div>
      </div>
    </>
  );
}
