import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendError } from '@/server/api/errors';

const list = vi.fn();
const get = vi.fn();
vi.mock('@/server/api', async () => {
  const errors = await import('@/server/api/errors');
  return { getApi: () => ({ audit: { list, get } }), isBackendError: errors.isBackendError };
});

const { actionLabel, auditWindow, itemHref, loadAuditDetail, loadAuditList, valueText } =
  await import('./audit');

const ID = '11111111-1111-4111-8111-111111111111';
const entry = {
  id: ID,
  at: '2026-12-22T10:00:00.000Z',
  actor: { type: 'admin', id: ID, label: 'Site owner' },
  action: 'destination.publish',
  entityType: 'destination',
  entityId: ID,
  changes: [
    { path: 'status', from: 'draft', to: 'published' },
    { path: 'contactEmail', redacted: true },
  ],
  ipPrefix: '203.0.113.0/24',
  userAgent: 'Firefox',
  requestId: 'req-1',
  outcome: 'success',
};

beforeEach(() => {
  list.mockReset();
  get.mockReset();
});

describe('audit helpers', () => {
  it('turns Nepal dates into a half-open UTC range, both days included', () => {
    expect(auditWindow('2026-12-01', '2026-12-02')).toEqual({
      from: '2026-11-30T18:15:00.000Z',
      to: '2026-12-02T18:15:00.000Z',
    });
    expect(auditWindow(undefined, undefined)).toEqual({});
  });

  it('names actions in plain words', () => {
    expect(actionLabel('admin.login')).toBe('Signed in with password');
    expect(actionLabel('destination.publish')).toBe('Published destination');
    expect(actionLabel('booking.status')).toBe('Changed the status of booking');
    expect(actionLabel('something.new')).toBe('something.new');
  });

  it('links to the item, except when the entry deleted it', () => {
    expect(itemHref({ action: 'package.update', entityType: 'package', entityId: ID })).toBe(
      `/admin/packages/${ID}`,
    );
    expect(itemHref({ action: 'package.delete', entityType: 'package', entityId: ID })).toBeNull();
    expect(itemHref({ action: 'admin.login', entityType: null, entityId: null })).toBeNull();
    expect(
      itemHref({ action: 'site_settings.update', entityType: 'site_settings', entityId: null }),
    ).toBeNull();
  });

  it('shows values as short text', () => {
    expect(valueText(null)).toBe('(empty)');
    expect(valueText({ a: 1 })).toBe('{"a":1}');
    expect(valueText('x'.repeat(400))).toHaveLength(301);
  });
});

describe('loadAuditList', () => {
  it('passes only known filters and maps rows without the IP or browser', async () => {
    list.mockResolvedValue({ page: 1, pageSize: 20, total: 1, totalPages: 1, items: [entry] });
    const r = await loadAuditList('tok', {
      status: 'failure',
      who: 'admin',
      item: 'nonsense',
      from: '2026-02-30',
      to: '2026-12-02',
      q: 'publish',
    });
    expect(list).toHaveBeenCalledWith('tok', {
      page: 1,
      pageSize: 20,
      sort: '-at',
      q: 'publish',
      outcome: 'failure',
      actorType: 'admin',
      to: '2026-12-02T18:15:00.000Z',
    });
    expect(r.page.items).toEqual([
      {
        id: ID,
        at: entry.at,
        who: 'Site owner',
        actorType: 'admin',
        action: 'Published destination',
        item: 'Destination',
        outcome: 'success',
      },
    ]);
  });
});

describe('loadAuditDetail', () => {
  it('shows hidden values as "Hidden" and keeps the IP prefix only', async () => {
    get.mockResolvedValue(entry);
    const d = await loadAuditDetail('tok', ID);
    expect(d?.changes).toEqual([
      { path: 'status', from: 'draft', to: 'published', redacted: false },
      { path: 'contactEmail', from: 'Hidden', to: 'Hidden', redacted: true },
    ]);
    expect(d).toMatchObject({ ipPrefix: '203.0.113.0/24', itemHref: `/admin/destinations/${ID}` });
  });

  it('answers null for an unknown entry and rethrows other errors', async () => {
    get.mockRejectedValueOnce(new BackendError(404, 'not_found'));
    expect(await loadAuditDetail('tok', ID)).toBeNull();
    get.mockRejectedValueOnce(new BackendError(500, 'server'));
    await expect(loadAuditDetail('tok', ID)).rejects.toMatchObject({ status: 500 });
  });
});
