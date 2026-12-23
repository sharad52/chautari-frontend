import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { DataTable } from '@/components/admin/DataTable';
import { FormSection } from '@/components/admin/FormSection';
import { rowActionStyles } from '@/components/admin/rowActions';
import { Badge } from '@/components/ui/Badge';
import { ErrorState } from '@/components/ui/ErrorState';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { formatTimestamp } from '@/lib/dates';
import { uuidSchema } from '@/lib/schemas';
import { loadAuditDetail, type AuditDetail } from '@/server/admin/audit';
import { requireSuperadmin } from '@/server/session/admin';

const l = getDictionary('en').admin.audit;
const dl = l.detail;

async function load(rawId: string): Promise<{ ok: true; e: AuditDetail } | { ok: false }> {
  const { accessToken } = await requireSuperadmin(`/admin/audit/${encodeURIComponent(rawId)}`);
  const id = uuidSchema.safeParse(rawId);
  if (!id.success) notFound();
  let e: AuditDetail | null;
  try {
    e = await loadAuditDetail(accessToken, id.data);
  } catch {
    return { ok: false };
  }
  if (!e) notFound();
  return { ok: true, e };
}

export async function generateMetadata({
  params,
}: PageProps<'/admin/audit/[id]'>): Promise<Metadata> {
  const r = await load((await params).id);
  return { title: r.ok ? `${r.e.action} · ${l.title}` : l.title };
}

function Rows({ rows }: { rows: Array<{ label: string; value: React.ReactNode }> }) {
  return (
    <dl className="divide-y divide-stone-200">
      {rows.map((row) => (
        <div key={row.label} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:gap-4">
          <dt className="text-stone-700 sm:w-52 sm:shrink-0">{row.label}</dt>
          <dd className="font-semibold break-words text-stone-900">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function AuditEntryPage({ params }: PageProps<'/admin/audit/[id]'>) {
  const r = await load((await params).id);
  if (!r.ok) {
    return (
      <div className="flex flex-col gap-8">
        <AdminPageHeader title={l.title} />
        <ErrorState title={l.loadError} />
      </div>
    );
  }
  const e = r.e;
  const unknown = <span className="font-normal text-stone-700">{dl.unknown}</span>;

  return (
    <div className="flex flex-col gap-8">
      <AdminPageHeader
        title={e.action}
        actions={
          <Badge
            label={l.outcomes[e.outcome]}
            tone={e.outcome === 'failure' ? 'brick' : 'neutral'}
          />
        }
      />
      <p>
        <Link href="/admin/audit" className={rowActionStyles}>
          <Icon name="arrowLeft" className="size-4" />
          {dl.back}
        </Link>
      </p>
      <FormSection title={dl.what}>
        <Rows
          rows={[
            { label: dl.when, value: <time dateTime={e.at}>{formatTimestamp(e.at)}</time> },
            { label: dl.who, value: `${e.who} (${l.actorTypes[e.actorType]})` },
            { label: dl.action, value: e.action },
            { label: dl.code, value: <code className="font-mono text-sm">{e.code}</code> },
            { label: dl.result, value: l.outcomes[e.outcome] },
            {
              label: dl.item,
              value: e.item ? (
                <span className="flex flex-wrap items-center gap-x-3">
                  <span>{e.item}</span>
                  {e.itemHref ? (
                    <Link href={e.itemHref} className={rowActionStyles}>
                      {dl.openItem}
                    </Link>
                  ) : null}
                </span>
              ) : (
                unknown
              ),
            },
          ]}
        />
      </FormSection>
      <FormSection title={dl.request}>
        <Rows
          rows={[
            {
              label: dl.requestId,
              value: <code className="font-mono text-sm break-all">{e.requestId}</code>,
            },
            { label: dl.ipPrefix, value: e.ipPrefix ?? unknown },
            { label: dl.browser, value: e.userAgent ?? unknown },
          ]}
        />
      </FormSection>
      <FormSection title={dl.changes} description={dl.hiddenNote}>
        {e.changes.length === 0 ? (
          <p className="text-stone-700">{dl.noChanges}</p>
        ) : (
          <DataTable
            caption={dl.changesCaption}
            rows={e.changes}
            rowKey={(c) => c.path}
            columns={[
              {
                key: 'field',
                header: dl.field,
                isPrimary: true,
                cell: (c) => <code className="font-mono text-sm">{c.path}</code>,
              },
              {
                key: 'before',
                header: dl.before,
                cell: (c) => (
                  <span className={`break-all ${c.redacted ? 'italic text-stone-700' : ''}`}>
                    {c.from}
                  </span>
                ),
              },
              {
                key: 'after',
                header: dl.after,
                cell: (c) => (
                  <span className={`break-all ${c.redacted ? 'italic text-stone-700' : ''}`}>
                    {c.to}
                  </span>
                ),
              },
            ]}
          />
        )}
      </FormSection>
    </div>
  );
}
