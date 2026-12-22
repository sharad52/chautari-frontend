import Link from 'next/link';
import { FilterAutoSubmit } from '@/components/destinations/FilterAutoSubmit';
import { Button } from '@/components/ui/Button';
import { controlStyles, labelStyles } from '@/components/ui/formStyles';
import { getDictionary } from '@/i18n';
import type { ListParams } from '@/lib/list-params';

export type ListToolbarProps = {
  basePath: string;
  params: ListParams;
  searchPlaceholder?: string;
  /** Status values and their labels, for the status filter. Leave out for no filter. */
  statuses?: { value: string; label: string }[];
  defaultSort: string;
};

/**
 * Search and filters as a plain GET form: it works without JavaScript, and the
 * results are a link anyone can bookmark. Choosing a status submits at once.
 */
export function ListToolbar({
  basePath,
  params,
  searchPlaceholder,
  statuses,
  defaultSort,
}: ListToolbarProps) {
  const t = getDictionary('en').admin.table;
  const isFiltered = Boolean(params.q || params.status);
  return (
    <form method="get" action={basePath} role="search" className="flex flex-wrap items-end gap-3">
      <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1.5">
        <label htmlFor="list-q" className={labelStyles}>
          {t.search}
        </label>
        <input
          id="list-q"
          name="q"
          type="search"
          defaultValue={params.q}
          maxLength={100}
          placeholder={searchPlaceholder ?? t.searchPlaceholder}
          className={controlStyles}
        />
      </div>
      {statuses ? (
        <div className="flex basis-48 flex-col gap-1.5 max-sm:flex-1">
          <label htmlFor="list-status" className={labelStyles}>
            {t.status}
          </label>
          <select
            id="list-status"
            name="status"
            defaultValue={params.status ?? ''}
            className={controlStyles}
          >
            <option value="">{t.allStatuses}</option>
            {statuses.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      {params.sort !== defaultSort ? <input type="hidden" name="sort" value={params.sort} /> : null}
      {params.pageSize !== 20 ? (
        <input type="hidden" name="pageSize" value={params.pageSize} />
      ) : null}
      <Button type="submit" variant="secondary" label={t.submitSearch} />
      {isFiltered ? (
        <Link
          href={basePath}
          className="inline-flex min-h-12 items-center rounded-control px-2 font-semibold text-pipal-700 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
        >
          {t.clear}
        </Link>
      ) : null}
      <FilterAutoSubmit values={{ q: params.q, status: params.status ?? '' }} />
    </form>
  );
}
