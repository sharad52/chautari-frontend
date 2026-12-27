import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/server/security/csrf', () => ({ assertSameOrigin: vi.fn() }));
vi.mock('@/server/session/admin', () => ({ requireSuperadmin: vi.fn() }));
vi.mock('./editor-data', () => ({
  loadDestinationOptions: vi.fn(async () => []),
  loadPackageOptions: vi.fn(async () => []),
}));
const list = vi.fn();
vi.mock('@/server/api', () => ({
  getApi: () => ({ admin: { faqs: { list } } }),
  isBackendError: () => false,
}));

const { loadFaqOrder } = await import('./faqs');

const faqs = Array.from({ length: 230 }, (_, i) => ({
  id: `faq-${i}`,
  version: 1,
  question: `Question ${i}`,
  status: i === 0 ? 'archived' : 'published',
  scope: { type: 'general' },
}));

beforeEach(() => {
  list.mockReset().mockImplementation(async (_token: string, query: Record<string, number>) => {
    const { page = 1, pageSize = 20 } = query;
    if (pageSize > 100) throw new Error('422: a page has 100 items at most');
    return {
      page,
      pageSize,
      total: faqs.length,
      totalPages: Math.ceil(faqs.length / pageSize),
      items: faqs.slice((page - 1) * pageSize, page * pageSize),
    };
  });
});

describe('loadFaqOrder', () => {
  it('reads every page of 100, in order, and leaves out archived questions', async () => {
    const { items } = await loadFaqOrder('tok', undefined);
    expect(items.map((f) => f.id)).toEqual(faqs.slice(1).map((f) => f.id));
    expect(list).toHaveBeenCalledTimes(3);
  });
});
