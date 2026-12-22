import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/cn';

export type Column<Row> = {
  key: string;
  header: string;
  cell: (row: Row) => ReactNode;
  /** A sort key from the list's spec: makes the header a sort link. */
  sortKey?: string;
  /** The row's name: shown first and in bold. */
  isPrimary?: boolean;
  align?: 'start' | 'end';
  /** Hide the label on phones, where each row becomes a card (for actions). */
  isLabelHiddenOnPhones?: boolean;
};

export type DataTableProps<Row> = {
  /** Names the table for screen readers. */
  caption: string;
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string;
  /** The current sort ("name" or "-name") and the link for another one. */
  sort?: { current: string; href: (sort: string) => string };
};

function SortHeader({
  header,
  sortKey,
  sort,
}: {
  header: string;
  sortKey: string;
  sort: NonNullable<DataTableProps<unknown>['sort']>;
}) {
  const t = getDictionary('en').admin.table;
  const asc = sort.current === sortKey;
  const desc = sort.current === `-${sortKey}`;
  return (
    <Link
      href={sort.href(asc ? `-${sortKey}` : sortKey)}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-control font-semibold text-stone-900 hover:text-pipal-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
    >
      {header}
      <span className="sr-only">
        {asc
          ? `, ${t.sortedAscending}`
          : desc
            ? `, ${t.sortedDescending}`
            : `, ${t.sortBy(header)}`}
      </span>
      <Icon
        name="chevronRight"
        className={cn(
          'size-4 motion-safe:transition-transform',
          asc ? '-rotate-90' : desc ? 'rotate-90' : 'rotate-90 text-stone-300',
        )}
      />
    </Link>
  );
}

/**
 * Rows of records. A real table on wider screens; on phones each row becomes
 * a card with the column names as labels. Server-rendered: sorting is links.
 */
export function DataTable<Row>({ caption, columns, rows, rowKey, sort }: DataTableProps<Row>) {
  return (
    <div className="overflow-x-auto rounded-card border border-stone-200 bg-stone-25 max-md:border-0 max-md:bg-transparent">
      <table className="w-full border-collapse text-left max-md:block">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-stone-200 bg-stone-100 max-md:hidden">
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                aria-sort={
                  !c.sortKey || !sort
                    ? undefined
                    : sort.current === c.sortKey
                      ? 'ascending'
                      : sort.current === `-${c.sortKey}`
                        ? 'descending'
                        : 'none'
                }
                className={cn(
                  'px-4 py-2 text-sm font-semibold text-stone-900',
                  c.align === 'end' && 'text-right',
                )}
              >
                {c.sortKey && sort ? (
                  <SortHeader header={c.header} sortKey={c.sortKey} sort={sort} />
                ) : (
                  c.header
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="max-md:flex max-md:flex-col max-md:gap-3">
          {rows.map((row) => (
            <tr
              key={rowKey(row)}
              className="border-b border-stone-200 last:border-b-0 hover:bg-stone-50 max-md:flex max-md:flex-col max-md:gap-2 max-md:rounded-card max-md:border max-md:bg-stone-25 max-md:p-4 max-md:last:border-b"
            >
              {columns.map((c) => (
                <td
                  key={c.key}
                  className={cn(
                    'px-4 py-3 align-middle text-stone-900 max-md:p-0',
                    c.isPrimary && 'font-semibold',
                    c.align === 'end' && 'md:text-right',
                  )}
                >
                  {!c.isPrimary && !c.isLabelHiddenOnPhones ? (
                    <span className="mr-2 text-sm text-stone-700 md:hidden">{c.header}:</span>
                  ) : null}
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Grey bars the size of the table, shown while a list loads. */
export function DataTableSkeleton({ rows = 6, label }: { rows?: number; label: string }) {
  return (
    <div role="status" aria-label={label} className="flex flex-col gap-3">
      <span className="h-12 w-full max-w-md animate-pulse rounded-control bg-stone-200 motion-reduce:animate-none" />
      <div className="rounded-card border border-stone-200 bg-stone-25 p-4">
        {Array.from({ length: rows }, (_, i) => (
          <span
            key={i}
            className="mb-3 block h-6 animate-pulse rounded-control bg-stone-100 last:mb-0 motion-reduce:animate-none"
          />
        ))}
      </div>
    </div>
  );
}
