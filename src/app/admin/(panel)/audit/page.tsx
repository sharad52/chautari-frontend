import type { Metadata } from 'next';
import Link from 'next/link';
import { AdminList } from '@/components/admin/AdminList';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { rowActionStyles } from '@/components/admin/rowActions';
import { Badge } from '@/components/ui/Badge';
import { ErrorState } from '@/components/ui/ErrorState';
import { getDictionary } from '@/i18n';
import { formatTimestamp } from '@/lib/dates';
import { AUDIT_ACTOR_TYPES, AUDIT_OUTCOMES } from '@/lib/schemas';
import { AUDIT_ENTITY_TYPES, loadAuditList, type AuditRow } from '@/server/admin/audit';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.audit;

export const metadata: Metadata = { title: l.title };

/** Read only, on purpose: there is no edit, delete or export here. */
export default async function AuditLogPage({ searchParams }: PageProps<'/admin/audit'>) {
  const { accessToken } = await requireSuperadmin('/admin/audit');
  const raw = await searchParams;
  const header = <AdminPageHeader title={l.title} description={l.description} />;

  let data: Awaited<ReturnType<typeof loadAuditList>>;
  try {
    data = await loadAuditList(accessToken, raw);
  } catch {
    return (
      <div className="flex flex-col gap-8">
        {header}
        <ErrorState title={l.loadError} />
      </div>
    );
  }

  const c = l.columns;
  const f = l.filters;
  return (
    <div className="flex flex-col gap-8">
      {header}
      <AdminList<AuditRow>
        basePath="/admin/audit"
        spec={data.spec}
        params={data.params}
        page={data.page}
        caption={l.caption}
        rowKey={(r) => r.id}
        searchPlaceholder={l.searchPlaceholder}
        statuses={AUDIT_OUTCOMES.map((o) => ({ value: o, label: l.outcomes[o] }))}
        filters={[
          {
            name: 'who',
            label: f.who,
            allLabel: f.allWho,
            options: AUDIT_ACTOR_TYPES.map((a) => ({ value: a, label: l.actorTypes[a] })),
          },
          {
            name: 'item',
            label: f.item,
            allLabel: f.allItems,
            options: AUDIT_ENTITY_TYPES.map((e) => ({ value: e, label: l.items[e] })),
          },
          { type: 'date', name: 'from', label: f.from },
          { type: 'date', name: 'to', label: f.to },
        ]}
        empty={{ title: l.emptyTitle, description: l.emptyBody }}
        columns={[
          {
            key: 'at',
            header: c.at,
            isPrimary: true,
            cell: (r) => (
              <Link
                href={`/admin/audit/${r.id}`}
                aria-label={l.open(r.action, formatTimestamp(r.at))}
                className={`${rowActionStyles} tabular-nums`}
              >
                <time dateTime={r.at}>{formatTimestamp(r.at)}</time>
              </Link>
            ),
          },
          { key: 'who', header: c.who, cell: (r) => r.who },
          { key: 'action', header: c.action, cell: (r) => r.action },
          { key: 'item', header: c.item, cell: (r) => r.item },
          {
            key: 'result',
            header: c.result,
            cell: (r) => (
              <Badge
                label={l.outcomes[r.outcome]}
                tone={r.outcome === 'failure' ? 'brick' : 'neutral'}
              />
            ),
          },
        ]}
      />
    </div>
  );
}
