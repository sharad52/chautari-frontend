import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { DashboardPanel } from '@/components/admin/DashboardPanel';
import { DataTable, DataTableSkeleton } from '@/components/admin/DataTable';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { formatTimestamp } from '@/lib/dates';
import { listRecentDrafts, type DraftSummary } from '@/server/admin/dashboard';
import { getApi } from '@/server/api';
import { requireSuperadmin } from '@/server/session/admin';

const t = getDictionary('en').admin;

export const metadata: Metadata = { title: t.dashboard.metaTitle };

const QUICK_ADD = [
  { href: '/admin/destinations/new', label: t.dashboard.quickAdd.destination },
  { href: '/admin/packages/new', label: t.dashboard.quickAdd.package },
  { href: '/admin/guides/new', label: t.dashboard.quickAdd.guide },
  { href: '/admin/pages/new', label: t.dashboard.quickAdd.page },
];

async function Drafts({ token }: { token: string }) {
  let drafts: DraftSummary[];
  try {
    drafts = await listRecentDrafts(getApi().admin, token);
  } catch {
    // One panel failing must not take the dashboard down; the rest still works.
    return (
      <p role="alert" className="flex items-start gap-2 text-brick-700">
        <Icon name="info" className="mt-0.5 size-5 shrink-0" />
        {t.dashboard.draftsError}
      </p>
    );
  }
  if (drafts.length === 0)
    return (
      <p className="rounded-control border border-dashed border-stone-300 bg-stone-50 px-4 py-5 text-stone-700">
        {t.dashboard.draftsEmpty}
      </p>
    );
  const c = t.dashboard.draftColumns;
  return (
    <DataTable
      caption={t.dashboard.draftsTitle}
      rows={drafts}
      rowKey={(d) => `${d.type}-${d.id}`}
      columns={[
        { key: 'name', header: c.name, isPrimary: true, cell: (d) => d.name },
        { key: 'type', header: c.type, cell: (d) => t.dashboard.types[d.type] },
        {
          key: 'edited',
          header: c.edited,
          cell: (d) => <time dateTime={d.updatedAt}>{formatTimestamp(d.updatedAt)}</time>,
        },
        {
          key: 'action',
          header: c.action,
          align: 'end',
          isLabelHiddenOnPhones: true,
          cell: (d) => (
            <Link
              href={d.href}
              aria-label={t.dashboard.editItem(d.name)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-control font-semibold text-pipal-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
            >
              <Icon name="edit" className="size-4" />
              {t.dashboard.edit}
            </Link>
          ),
        },
      ]}
    />
  );
}

export default async function AdminDashboardPage() {
  const { admin, accessToken } = await requireSuperadmin('/admin');
  return (
    <div className="flex flex-col gap-8">
      <AdminPageHeader title={t.dashboard.title(admin.name)} description={t.dashboard.lead} />

      <section aria-labelledby="quick-add" className="flex flex-col gap-3">
        <h2 id="quick-add" className="font-display text-xl font-semibold text-stone-900">
          {t.dashboard.quickAddTitle}
        </h2>
        <div className="flex flex-wrap gap-3">
          {QUICK_ADD.map((q) => (
            <ButtonLink
              key={q.href}
              href={q.href}
              variant="secondary"
              label={q.label}
              icon={<Icon name="plus" className="size-5" />}
            />
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <DashboardPanel title={t.dashboard.attentionTitle} lead={t.dashboard.attentionLead}>
          <p className="rounded-control border border-dashed border-stone-300 bg-stone-50 px-4 py-5 text-stone-700">
            {t.dashboard.bookingsNotYet}
          </p>
        </DashboardPanel>
        <DashboardPanel title={t.dashboard.recentTitle} lead={t.dashboard.recentLead}>
          <p className="rounded-control border border-dashed border-stone-300 bg-stone-50 px-4 py-5 text-stone-700">
            {t.dashboard.bookingsNotYet}
          </p>
        </DashboardPanel>
      </div>

      <DashboardPanel title={t.dashboard.draftsTitle} lead={t.dashboard.draftsLead}>
        <Suspense
          fallback={<DataTableSkeleton rows={4} label={getDictionary('en').loading.label} />}
        >
          <Drafts token={accessToken} />
        </Suspense>
      </DashboardPanel>
    </div>
  );
}
