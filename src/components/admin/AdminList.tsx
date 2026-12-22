import type { ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { EmptyState } from '@/components/ui/EmptyState';
import { getDictionary } from '@/i18n';
import { listHref, type ListParams, type ListSpec } from '@/lib/list-params';
import type { PageMeta } from '@/lib/schemas';
import { DataTable, type Column } from './DataTable';
import { ListToolbar, type ListFilter } from './ListToolbar';
import { Pagination } from './Pagination';

export type AdminListProps<Row> = {
  basePath: string;
  spec: ListSpec;
  params: ListParams;
  page: PageMeta & { items: Row[] };
  caption: string;
  columns: Column<Row>[];
  rowKey: (row: Row) => string;
  searchPlaceholder?: string;
  statuses?: { value: string; label: string }[];
  filters?: ListFilter[];
  /** For a list with nothing in it yet (no search or filter). */
  empty: { title: string; description?: string; action?: ReactNode };
};

/**
 * A module's list screen below its header: search and filters, the table,
 * pages. Tells "nothing here yet" apart from "nothing matches", and offers
 * the right way out of each.
 */
export function AdminList<Row>({
  basePath,
  spec,
  params,
  page,
  caption,
  columns,
  rowKey,
  searchPlaceholder,
  statuses,
  filters,
  empty,
}: AdminListProps<Row>) {
  const t = getDictionary('en').admin.table;
  const href = (change: Partial<ListParams>) => listHref(basePath, params, change, spec);
  const isFiltered = Boolean(params.q || params.status || Object.keys(params.filters).length);

  if (page.total === 0 && !isFiltered) {
    return (
      <EmptyState title={empty.title} description={empty.description} actions={empty.action} />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <ListToolbar
        basePath={basePath}
        params={params}
        searchPlaceholder={searchPlaceholder}
        statuses={statuses}
        filters={filters}
        defaultSort={spec.defaultSort}
      />
      {page.items.length === 0 && page.total > 0 ? (
        <EmptyState
          title={t.pastEndTitle}
          actions={<ButtonLink href={href({ page: 1 })} variant="secondary" label={t.firstPage} />}
        />
      ) : page.items.length === 0 ? (
        <EmptyState title={t.noResultsTitle(params.q)} description={t.noResultsBody} />
      ) : (
        <>
          <DataTable
            caption={caption}
            columns={columns}
            rows={page.items}
            rowKey={rowKey}
            sort={{ current: params.sort, href: (sort) => href({ sort }) }}
          />
          <Pagination
            page={page.page}
            pageSize={page.pageSize}
            total={page.total}
            totalPages={page.totalPages}
            href={(p) => href({ page: p })}
          />
        </>
      )}
    </div>
  );
}
