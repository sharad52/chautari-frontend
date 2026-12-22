import { describe, expect, it } from 'vitest';
import { listHref, parseListParams } from './list-params';

const spec = {
  sorts: ['name', 'updatedAt'],
  defaultSort: 'name',
  statuses: ['draft', 'published', 'archived'],
} as const;

describe('parseListParams', () => {
  it('reads search, status, sort, page and page size', () => {
    expect(
      parseListParams(
        { q: ' gokyo ', status: 'draft', sort: '-updatedAt', page: '3', pageSize: '50' },
        spec,
      ),
    ).toEqual({ q: 'gokyo', status: 'draft', sort: '-updatedAt', page: 3, pageSize: 50 });
  });

  it('falls back to defaults and ignores values it does not know, instead of failing', () => {
    expect(
      parseListParams(
        { q: '', status: 'deleted', sort: 'password', page: '-2', pageSize: '1000' },
        spec,
      ),
    ).toEqual({ q: '', status: undefined, sort: 'name', page: 1, pageSize: 20 });
    expect(parseListParams({ page: ['2', '9'], q: ['a', 'b'] }, spec)).toMatchObject({
      page: 2,
      q: 'a',
    });
    expect(parseListParams({ q: 'x'.repeat(300) }, spec).q).toHaveLength(100);
  });
});

describe('listHref', () => {
  const current = { q: 'gokyo', status: 'draft' as const, sort: 'name', page: 2, pageSize: 20 };

  it('keeps the other choices and leaves defaults out of the URL', () => {
    expect(listHref('/admin/destinations', current, { page: 3 }, spec)).toBe(
      '/admin/destinations?q=gokyo&status=draft&page=3',
    );
    expect(listHref('/admin/destinations', current, { page: 1 }, spec)).toBe(
      '/admin/destinations?q=gokyo&status=draft',
    );
  });

  it('goes back to page 1 when the sort, search or filter changes', () => {
    expect(listHref('/admin/destinations', current, { sort: '-updatedAt' }, spec)).toBe(
      '/admin/destinations?q=gokyo&status=draft&sort=-updatedAt',
    );
    expect(listHref('/admin/destinations', current, { q: '', status: undefined }, spec)).toBe(
      '/admin/destinations',
    );
  });
});
