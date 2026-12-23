import 'server-only';
import { getDictionary } from '@/i18n';
import { addDays } from '@/lib/dates';
import { parseListParams, type ListParams, type ListSpec } from '@/lib/list-params';
import { AUDIT_ACTOR_TYPES, AUDIT_OUTCOMES, type AuditLog, type PageMeta } from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';

/*
 * The audit log, read only. Rows carry only what the screen shows; the full
 * IP address never reaches this server (the backend stores a prefix).
 */

type RawParams = Record<string, string | string[] | undefined>;
const t = getDictionary('en').admin.audit;

export const AUDIT_ENTITY_TYPES = [
  'destination',
  'route',
  'guide',
  'package',
  'departure',
  'page',
  'faq',
  'testimonial',
  'media',
  'site_settings',
  'homepage',
  'booking',
  'payment',
  'visitor',
  'session',
] as const;
export type AuditEntityType = (typeof AUDIT_ENTITY_TYPES)[number];

export const auditListSpec: ListSpec = {
  sorts: ['at'],
  defaultSort: '-at',
  statuses: AUDIT_OUTCOMES,
  filters: { who: AUDIT_ACTOR_TYPES, item: AUDIT_ENTITY_TYPES, from: 'date', to: 'date' },
};

/** Nepal is UTC+05:45 all year. */
const nepalMidnight = (date: string) => new Date(`${date}T00:00:00+05:45`).toISOString();

/** "From" and "to" are Nepal dates, both included; the backend takes a half-open time range. */
export function auditWindow(from: string | undefined, to: string | undefined) {
  return {
    ...(from ? { from: nepalMidnight(from) } : {}),
    ...(to ? { to: nepalMidnight(addDays(to, 1)) } : {}),
  };
}

const isEntity = (v: string | null | undefined): v is AuditEntityType =>
  (AUDIT_ENTITY_TYPES as readonly string[]).includes(v ?? '');

/** Plain words for an action code; unknown codes are shown as they are. */
export function actionLabel(action: string): string {
  const known = (t.actions as Record<string, string>)[action];
  if (known) return known;
  const dot = action.lastIndexOf('.');
  const entity = action.slice(0, dot);
  const verb = action.slice(dot + 1);
  const verbText = (t.verbs as Record<string, string>)[verb];
  if (dot > 0 && isEntity(entity) && verbText)
    return `${verbText} ${t.items[entity].toLowerCase()}`;
  return action;
}

const ADMIN_PATHS: Partial<Record<AuditEntityType, string>> = {
  destination: 'destinations',
  route: 'routes',
  guide: 'guides',
  package: 'packages',
  page: 'pages',
  faq: 'faqs',
  testimonial: 'testimonials',
  booking: 'bookings',
  visitor: 'visitors',
};

/** Where the item is edited, unless the entry deleted it. */
export function itemHref(entry: Pick<AuditLog, 'action' | 'entityType' | 'entityId'>) {
  if (!isEntity(entry.entityType) || !entry.entityId || entry.action.endsWith('.delete')) {
    return null;
  }
  if (entry.entityType === 'site_settings') return '/admin/settings';
  if (entry.entityType === 'homepage') return '/admin/homepage';
  const base = ADMIN_PATHS[entry.entityType];
  return base ? `/admin/${base}/${encodeURIComponent(entry.entityId)}` : null;
}

export type AuditRow = {
  id: string;
  at: string;
  who: string;
  actorType: AuditLog['actor']['type'];
  action: string;
  item: string;
  outcome: AuditLog['outcome'];
};

const itemText = (e: AuditLog) =>
  isEntity(e.entityType) ? t.items[e.entityType] : (e.entityType ?? '');

export async function loadAuditList(
  token: string,
  raw: RawParams,
): Promise<{ spec: ListSpec; params: ListParams; page: PageMeta & { items: AuditRow[] } }> {
  const params = parseListParams(raw, auditListSpec);
  const f = params.filters;
  const result = await getApi().audit.list(token, {
    page: params.page,
    pageSize: params.pageSize,
    sort: '-at',
    ...(params.q ? { q: params.q } : {}),
    ...(params.status ? { outcome: params.status as AuditLog['outcome'] } : {}),
    ...(f.who ? { actorType: f.who as AuditLog['actor']['type'] } : {}),
    ...(f.item ? { entityType: f.item } : {}),
    ...auditWindow(f.from, f.to),
  });
  return {
    spec: auditListSpec,
    params,
    page: {
      ...result,
      items: result.items.map((e) => ({
        id: e.id,
        at: e.at,
        who: e.actor.label,
        actorType: e.actor.type,
        action: actionLabel(e.action),
        item: itemText(e),
        outcome: e.outcome,
      })),
    },
  };
}

const MAX_VALUE = 300;
/** A changed value as text: long values are cut, objects shown as JSON. */
export function valueText(v: unknown): string {
  if (v === null || v === undefined || v === '') return t.detail.empty;
  const text = typeof v === 'string' ? v : JSON.stringify(v);
  return text.length > MAX_VALUE ? `${text.slice(0, MAX_VALUE)}…` : text;
}

export type AuditDetail = AuditRow & {
  code: string;
  itemId: string | null;
  itemHref: string | null;
  requestId: string;
  ipPrefix: string | null;
  userAgent: string | null;
  changes: Array<{ path: string; from: string; to: string; redacted: boolean }>;
};

/** One entry, or null when there is none with that id. */
export async function loadAuditDetail(token: string, id: string): Promise<AuditDetail | null> {
  let e: AuditLog;
  try {
    e = await getApi().audit.get(token, id);
  } catch (err) {
    if (isBackendError(err) && err.status === 404) return null;
    throw err;
  }
  return {
    id: e.id,
    at: e.at,
    who: e.actor.label,
    actorType: e.actor.type,
    action: actionLabel(e.action),
    code: e.action,
    item: itemText(e),
    itemId: e.entityId ?? null,
    itemHref: itemHref(e),
    outcome: e.outcome,
    requestId: e.requestId,
    ipPrefix: e.ipPrefix ?? null,
    userAgent: e.userAgent ?? null,
    changes: (e.changes ?? []).map((c) =>
      c.redacted
        ? { path: c.path, from: t.detail.hidden, to: t.detail.hidden, redacted: true }
        : { path: c.path, from: valueText(c.from), to: valueText(c.to), redacted: false },
    ),
  };
}
