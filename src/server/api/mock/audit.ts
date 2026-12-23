import 'server-only';
import type { AuditLog } from '@/lib/schemas';
import { BackendError } from '../errors';
import type { AdminAuditApi, AuditLogQuery, CallContext } from '../types';
import { newUuid, type Random } from './ids';

/** Who did it, as the audit log shows it. Never an email address. */
export interface AuditActor {
  type: 'admin' | 'visitor' | 'system';
  id: string | null;
  label: string;
}

export interface AuditInput {
  actor: AuditActor;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  changes?: Array<{ path: string; from?: unknown; to?: unknown }>;
  outcome: 'success' | 'failure';
  ctx?: CallContext | undefined;
}

/** Field names whose values never reach the log: secrets and personal data. */
const HIDDEN =
  /password|token|secret|code|otp|email|phone|passport|card|note|reason|leadTraveller|address/i;
const UA_MAX = 200;
/** Entries are kept one year (decision Q7). */
const KEEP_MS = 365 * 24 * 60 * 60 * 1000;

/** IPv4 → /24, IPv6 → /48. The full address is never stored. */
export function ipPrefix(ip: string | undefined): string | null {
  if (!ip) return null;
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/.exec(ip);
  if (v4) return `${v4[1]}.${v4[2]}.${v4[3]}.0/24`;
  if (ip.includes(':')) {
    const [head = ''] = ip.split('::');
    const groups = head.split(':').filter(Boolean);
    const first = [...groups, '0', '0', '0'].slice(0, 3);
    return `${first.join(':')}::/48`;
  }
  return null;
}

/** Hides secret and personal values; keeps the field name so the change is still visible. */
export function redact(
  changes: AuditInput['changes'],
): Array<{ path: string; from?: unknown; to?: unknown; redacted?: boolean }> {
  return (changes ?? []).map((c) =>
    HIDDEN.test(c.path) ? { path: c.path, redacted: true } : { ...c },
  );
}

/** The top-level fields that differ between two versions of an item, for "What changed". */
export function diff(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): Array<{ path: string; from: unknown; to: unknown }> {
  const skip = new Set(['version', 'updatedAt', 'createdAt', 'updatedBy', 'createdBy']);
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys]
    .filter((k) => !skip.has(k) && JSON.stringify(before[k]) !== JSON.stringify(after[k]))
    .map((k) => ({ path: k, from: before[k] ?? null, to: after[k] ?? null }));
}

export interface AuditDeps {
  now: () => Date;
  random: Random;
  /** Throws 401/403 unless the token is a live superadmin session. */
  guard: (token: string) => unknown;
}

/** The append-only audit log. There is no update or delete, by design. */
export function createAudit({ now, random, guard }: AuditDeps) {
  const entries: AuditLog[] = [];

  function record(input: AuditInput): void {
    const at = now();
    // Older than a year: gone, as the real backend's retention job would do.
    while (entries.length > 0 && at.getTime() - Date.parse(entries[0]?.at ?? '') > KEEP_MS) {
      entries.shift();
    }
    entries.push({
      id: newUuid(random),
      at: at.toISOString(),
      actor: { ...input.actor },
      action: input.action,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      changes: redact(input.changes),
      ipPrefix: ipPrefix(input.ctx?.clientIp),
      userAgent: input.ctx?.userAgent?.slice(0, UA_MAX) ?? null,
      requestId: input.ctx?.requestId ?? newUuid(random),
      outcome: input.outcome,
    });
  }

  const matches = (e: AuditLog, q: AuditLogQuery) => {
    if (q.actorType && e.actor.type !== q.actorType) return false;
    if (q.entityType && e.entityType !== q.entityType) return false;
    if (q.outcome && e.outcome !== q.outcome) return false;
    if (q.action && !e.action.startsWith(q.action)) return false;
    if (q.from && e.at < q.from) return false;
    if (q.to && e.at >= q.to) return false;
    if (q.q) {
      const needle = q.q.toLowerCase();
      const hay = [e.action, e.entityType, e.entityId, e.actor.label, e.requestId]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  };

  const api: AdminAuditApi = {
    async list(token, query) {
      guard(token);
      const page = Math.max(1, query.page ?? 1);
      const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 20));
      const found = entries.filter((e) => matches(e, query)).reverse();
      return {
        items: structuredClone(found.slice((page - 1) * pageSize, page * pageSize)),
        page,
        pageSize,
        total: found.length,
        totalPages: Math.ceil(found.length / pageSize),
      };
    },
    async get(token, id) {
      guard(token);
      const e = entries.find((x) => x.id === id);
      if (!e) throw new BackendError(404, 'not_found');
      return structuredClone(e);
    },
  };

  return { record, api };
}

export type Audit = ReturnType<typeof createAudit>;

type AnyFn = (...args: unknown[]) => Promise<unknown>;
const asRecord = (v: unknown): Record<string, unknown> =>
  v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : {};
const idOf = (v: unknown) => {
  const id = asRecord(v).id;
  return typeof id === 'string' ? id : null;
};

export interface AuditGroupOptions {
  /** Who holds the token, worked out after the call succeeded. */
  actor: (token: string) => AuditActor;
  record: (input: AuditInput) => void;
}

/**
 * Wraps one API group so every successful change writes an audit entry:
 * create, update (with what changed), delete, publish/unpublish/archive,
 * reorder, upload, booking status and visitor access. Reads are not logged.
 */
export function auditGroup<T extends object>(
  group: T,
  entityType: string,
  { actor, record }: AuditGroupOptions,
): T {
  const g = group as Record<string, unknown>;
  const get = typeof g.get === 'function' ? (g.get as AnyFn).bind(group) : null;
  const wrapped: Record<string, unknown> = { ...g };
  const write = (
    token: string,
    action: string,
    entityId: string | null,
    changes?: AuditInput['changes'],
  ) =>
    record({
      actor: actor(token),
      action: `${entityType}.${action}`,
      entityType,
      entityId,
      ...(changes && changes.length > 0 ? { changes } : {}),
      outcome: 'success',
    });
  const before = async (args: unknown[]) => {
    if (!get) return null;
    try {
      return asRecord(await (args.length >= 2 ? get(args[0], args[1]) : get(args[0])));
    } catch {
      return null;
    }
  };

  for (const [name, value] of Object.entries(g)) {
    if (typeof value !== 'function') continue;
    const fn = (value as AnyFn).bind(group);
    const token = (args: unknown[]) => String(args[0]);
    switch (name) {
      case 'create':
      case 'upload':
        wrapped[name] = async (...args: unknown[]) => {
          const result = await fn(...args);
          write(token(args), name, idOf(result));
          return result;
        };
        break;
      case 'update':
      case 'put':
      case 'changeStatus':
        wrapped[name] = async (...args: unknown[]) => {
          // put(token, input) has no id; update(token, id, input) and changeStatus do.
          const old = await before(name === 'put' ? [args[0]] : args);
          const result = await fn(...args);
          const id = name === 'put' ? null : String(args[1]);
          const input = asRecord(name === 'put' ? args[1] : args[2]);
          const changes: NonNullable<AuditInput['changes']> = old
            ? diff(old, asRecord(result))
            : Object.keys(input)
                .filter((k) => k !== 'version')
                .map((k) => ({ path: k, to: input[k] }));
          if (name === 'changeStatus' && typeof input.reason === 'string') {
            changes.push({ path: 'reason', from: null, to: input.reason });
          }
          write(token(args), name === 'changeStatus' ? 'status' : 'update', id, changes);
          return result;
        };
        break;
      case 'updateSection':
        wrapped[name] = async (...args: unknown[]) => {
          const result = await fn(...args);
          write(token(args), 'update', String(args[1]));
          return result;
        };
        break;
      case 'remove':
        wrapped[name] = async (...args: unknown[]) => {
          const result = await fn(...args);
          write(token(args), 'delete', String(args[1]));
          return result;
        };
        break;
      case 'transition':
      case 'setStatus':
        wrapped[name] = async (...args: unknown[]) => {
          const result = await fn(...args);
          write(token(args), String(args[2]), String(args[1]));
          return result;
        };
        break;
      case 'cancel':
      case 'requestCancellation':
        wrapped[name] = async (...args: unknown[]) => {
          const result = await fn(...args);
          write(token(args), name === 'cancel' ? 'cancel' : 'cancellation_request', idOf(result));
          return result;
        };
        break;
      case 'order':
        wrapped[name] = async (...args: unknown[]) => {
          const result = await fn(...args);
          write(token(args), 'reorder', null);
          return result;
        };
        break;
      default:
        wrapped[name] = fn;
    }
  }
  return wrapped as T;
}
