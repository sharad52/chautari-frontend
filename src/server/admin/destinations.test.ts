import { beforeEach, describe, expect, it, vi } from 'vitest';

const list = vi.fn();
const settings = vi.fn();
vi.mock('@/server/api', () => ({
  getApi: () => ({ admin: { destinations: { list }, siteSettings: { get: settings } } }),
}));

const { loadDestinationList, metaOf } = await import('./destinations');

const R1 = '11111111-1111-4111-8111-111111111111';
const row = {
  id: 'd1',
  name: 'Langtang',
  slug: 'langtang',
  regionId: R1,
  difficulty: 'easy',
  status: 'draft',
  updatedAt: '2026-12-01T10:00:00Z',
  summary: 'secret admin field',
  version: 3,
};

beforeEach(() => {
  list
    .mockReset()
    .mockResolvedValue({ page: 1, pageSize: 20, total: 1, totalPages: 1, items: [row] });
  settings.mockReset().mockResolvedValue({ regions: [{ id: R1, name: 'Langtang', position: 0 }] });
});

describe('loadDestinationList', () => {
  it('sends the region filter as regionId and drops unknown values', async () => {
    const r = await loadDestinationList('tok', {
      region: R1,
      difficulty: 'impossible',
      sort: 'password',
      q: ' tang ',
    });
    expect(list).toHaveBeenCalledWith('tok', {
      page: 1,
      pageSize: 20,
      sort: '-updatedAt',
      q: 'tang',
      filters: { regionId: R1, difficulty: undefined },
    });
    expect(r.params.filters).toEqual({ region: R1 });
  });

  it('gives the table only the fields it shows', async () => {
    const r = await loadDestinationList('tok', {});
    expect(r.page.items).toEqual([
      {
        id: 'd1',
        name: 'Langtang',
        slug: 'langtang',
        regionName: 'Langtang',
        difficulty: 'easy',
        status: 'draft',
        updatedAt: '2026-12-01T10:00:00Z',
      },
    ]);
  });

  it('lets an outage reach the error state', async () => {
    list.mockRejectedValue(new Error('down'));
    await expect(loadDestinationList('tok', {})).rejects.toThrow('down');
  });
});

describe('metaOf', () => {
  it('allows delete only for a never-published item with nothing depending on it', () => {
    const base = { ...row, publishedAt: null, packageCount: 0, bookingCount: 0 } as never;
    expect(metaOf(base).isDeletable).toBe(true);
    expect(metaOf({ ...(base as object), packageCount: 1 } as never).isDeletable).toBe(false);
    expect(
      metaOf({ ...(base as object), publishedAt: '2026-01-01T00:00:00Z' } as never).isDeletable,
    ).toBe(false);
  });
});
