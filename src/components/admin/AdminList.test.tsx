// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AdminList, type AdminListProps } from './AdminList';

vi.mock('next/navigation', () => ({ usePathname: () => '/admin/things' }));

type Row = { id: string; name: string; status: string };
const spec = {
  sorts: ['name', 'updatedAt'],
  defaultSort: 'name',
  statuses: ['draft', 'published'],
};
const base: AdminListProps<Row> = {
  basePath: '/admin/things',
  spec,
  params: { q: '', status: undefined, sort: 'name', page: 1, pageSize: 20, filters: {} },
  page: { page: 1, pageSize: 20, total: 0, totalPages: 0, items: [] },
  caption: 'Things',
  columns: [
    { key: 'name', header: 'Name', isPrimary: true, sortKey: 'name', cell: (r) => r.name },
    { key: 'status', header: 'Status', cell: (r) => r.status },
  ],
  rowKey: (r) => r.id,
  statuses: [
    { value: 'draft', label: 'Draft' },
    { value: 'published', label: 'Published' },
  ],
  empty: { title: 'No things yet', description: 'Add the first one.' },
};
const rows = (n: number): Row[] =>
  Array.from({ length: n }, (_, i) => ({ id: `t${i}`, name: `Thing ${i}`, status: 'draft' }));

describe('AdminList', () => {
  it('shows the "nothing here yet" state, without a search box, for an empty list', () => {
    render(<AdminList {...base} />);
    expect(screen.getByRole('heading', { name: 'No things yet' })).toBeInTheDocument();
    expect(screen.queryByRole('search')).toBeNull();
  });

  it('tells "nothing matches" apart, and offers to clear the search', () => {
    render(
      <AdminList
        {...base}
        params={{ ...base.params, q: 'zzz' }}
        page={{ ...base.page, total: 0, items: [] }}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Nothing matches “zzz”' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Clear search and filters' })).toHaveAttribute(
      'href',
      '/admin/things',
    );
  });

  it('shows the rows with sort links that keep the search, and pages', () => {
    render(
      <AdminList
        {...base}
        params={{ ...base.params, q: 'thing', page: 2 }}
        page={{ page: 2, pageSize: 20, total: 45, totalPages: 3, items: rows(20) }}
      />,
    );
    const table = screen.getByRole('table', { name: 'Things' });
    expect(within(table).getAllByRole('row')).toHaveLength(21);
    const nameHeader = within(table).getByRole('columnheader', { name: /Name/ });
    expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
    expect(within(nameHeader).getByRole('link')).toHaveAttribute(
      'href',
      '/admin/things?q=thing&sort=-name',
    );
    const pages = screen.getByRole('navigation', { name: 'Pages' });
    expect(pages).toHaveTextContent('Showing 21–40 of 45');
    expect(within(pages).getByRole('link', { name: /Previous/ })).toHaveAttribute(
      'href',
      '/admin/things?q=thing',
    );
    expect(within(pages).getByRole('link', { name: /Next/ })).toHaveAttribute(
      'href',
      '/admin/things?q=thing&page=3',
    );
  });

  it('offers the first page when a link points past the end', () => {
    render(
      <AdminList
        {...base}
        params={{ ...base.params, page: 9 }}
        page={{ page: 9, pageSize: 20, total: 45, totalPages: 3, items: [] }}
      />,
    );
    expect(screen.getByRole('link', { name: 'Go to the first page' })).toHaveAttribute(
      'href',
      '/admin/things',
    );
  });
});
