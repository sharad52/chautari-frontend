import { describe, expect, it, vi } from 'vitest';
import type { AdminListQuery } from '@/server/api/types';
import { DRAFT_TYPES, listRecentDrafts, type DraftSource } from './dashboard';

const meta = { page: 1, pageSize: 8, totalPages: 1 };
const row = (id: string, updatedAt: string, extra: Record<string, unknown>) => ({
  id,
  updatedAt,
  status: 'draft',
  secret: 'never sent to the page',
  ...extra,
});

function source(lists: Partial<Record<(typeof DRAFT_TYPES)[number], ReturnType<typeof row>[]>>) {
  const calls: AdminListQuery[] = [];
  const make = (type: (typeof DRAFT_TYPES)[number]) => ({
    list: vi.fn(async (_token: string, query: AdminListQuery) => {
      calls.push(query);
      const items = lists[type] ?? [];
      return { ...meta, total: items.length, items };
    }),
  });
  const api = Object.fromEntries(DRAFT_TYPES.map((t) => [t, make(t)])) as unknown as DraftSource;
  return { api, calls };
}

describe('listRecentDrafts', () => {
  it('asks every content type for its newest drafts and merges them, newest first', async () => {
    const { api, calls } = source({
      destinations: [row('d1', '2026-12-20T10:00:00Z', { name: 'Gokyo Lakes' })],
      packages: [row('p1', '2026-12-21T10:00:00Z', { title: 'Gokyo in winter' })],
      faqs: [row('f1', '2026-12-19T10:00:00Z', { question: 'Do I need a permit?' })],
      testimonials: [row('t1', '2026-12-22T10:00:00Z', { authorName: 'Anna K.' })],
    });
    const drafts = await listRecentDrafts(api, 'token', 3);
    expect(calls).toHaveLength(DRAFT_TYPES.length);
    expect(calls.every((q) => q.status === 'draft' && q.sort === '-updatedAt')).toBe(true);
    expect(drafts).toEqual([
      {
        id: 't1',
        type: 'testimonials',
        name: 'Anna K.',
        updatedAt: '2026-12-22T10:00:00Z',
        href: '/admin/testimonials/t1',
      },
      {
        id: 'p1',
        type: 'packages',
        name: 'Gokyo in winter',
        updatedAt: '2026-12-21T10:00:00Z',
        href: '/admin/packages/p1',
      },
      {
        id: 'd1',
        type: 'destinations',
        name: 'Gokyo Lakes',
        updatedAt: '2026-12-20T10:00:00Z',
        href: '/admin/destinations/d1',
      },
    ]);
  });

  it('returns only the fields the page shows', async () => {
    const { api } = source({ guides: [row('g1', '2026-12-20T10:00:00Z', { name: 'Pasang' })] });
    const [draft] = await listRecentDrafts(api, 'token');
    expect(Object.keys(draft ?? {}).sort()).toEqual(['href', 'id', 'name', 'type', 'updatedAt']);
  });
});
