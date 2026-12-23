'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { controlStyles } from '@/components/ui/formStyles';
import { Icon } from '@/components/ui/Icon';
import { fieldId } from '@/lib/admin/field-ids';
import { cn } from '@/lib/cn';
import { AdminField, fieldA11y } from './AdminField';

export type RowsColumn = {
  key: string;
  label: string;
  maxLength: number;
  type?: 'text' | 'url' | 'tel';
  inputMode?: 'url' | 'tel' | 'numeric';
};

export type RowsFieldProps = {
  /** API path of the list: each input is posted as `${prefix}.N.${key}`. */
  prefix: string;
  label: string;
  hint?: string | undefined;
  /** An error for the whole list, such as "a destination still uses a removed region". */
  error?: string | undefined;
  columns: RowsColumn[];
  /** Kept with each row but not shown, such as an id. */
  hiddenKeys?: string[];
  defaultRows: Array<Record<string, string>>;
  max: number;
  addLabel: string;
  rowLabel: (n: number) => string;
  removeLabel: (n: number) => string;
  errorFor: (path: string) => string | undefined;
};

/** A short list of small records (footer links, regions): labelled inputs per row, add and remove. */
export function RowsField({
  prefix,
  label,
  hint,
  error,
  columns,
  hiddenKeys = [],
  defaultRows,
  max,
  addLabel,
  rowLabel,
  removeLabel,
  errorFor,
}: RowsFieldProps) {
  const id = fieldId(prefix);
  // Keys stay with a row when others are removed; new ones count on from the start list.
  const nextKey = useRef(defaultRows.length);
  const [rows, setRows] = useState(() => defaultRows.map((data, key) => ({ key, data })));
  const list = useRef<HTMLUListElement>(null);
  const focusRow = (index: number) =>
    requestAnimationFrame(() => {
      const row = list.current?.children[index];
      const target = row?.querySelector('input:not([type=hidden])') ?? row?.querySelector('button');
      if (target instanceof HTMLElement) target.focus();
    });

  return (
    <AdminField id={id} label={label} hint={hint} error={error} isGroup isOptional>
      {rows.length > 0 ? (
        <ul ref={list} className="flex flex-col gap-3">
          {rows.map((row, i) => (
            <li key={row.key}>
              <fieldset className="rounded-card border border-stone-200 bg-stone-25 p-3 sm:p-4">
                <legend className="px-1 text-sm font-semibold text-stone-700">
                  {rowLabel(i + 1)}
                </legend>
                {hiddenKeys.map((k) => (
                  <input
                    key={k}
                    type="hidden"
                    name={`${prefix}.${i}.${k}`}
                    value={row.data[k] ?? ''}
                  />
                ))}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                  {columns.map((c) => {
                    const path = `${prefix}.${i}.${c.key}`;
                    const cid = fieldId(path);
                    const err = errorFor(path);
                    return (
                      <div key={c.key} className="flex min-w-0 flex-1 flex-col gap-1">
                        <label htmlFor={cid} className="text-sm font-semibold text-stone-900">
                          {c.label}
                        </label>
                        {err ? (
                          <p id={`${cid}-error`} className="text-sm font-semibold text-brick-700">
                            {err}
                          </p>
                        ) : null}
                        <input
                          {...fieldA11y(cid, { error: err })}
                          name={path}
                          type={c.type ?? 'text'}
                          inputMode={c.inputMode}
                          maxLength={c.maxLength}
                          autoComplete="off"
                          value={row.data[c.key] ?? ''}
                          onChange={(e) => {
                            const value = e.target.value;
                            setRows((xs) =>
                              xs.map((x) =>
                                x.key === row.key
                                  ? { ...x, data: { ...x.data, [c.key]: value } }
                                  : x,
                              ),
                            );
                          }}
                          className={controlStyles}
                        />
                      </div>
                    );
                  })}
                  <button
                    type="button"
                    aria-label={removeLabel(i + 1)}
                    onClick={() => {
                      setRows((xs) => xs.filter((x) => x.key !== row.key));
                      focusRow(Math.max(0, i - 1));
                    }}
                    className="inline-flex size-11 shrink-0 items-center justify-center self-end rounded-control text-stone-700 hover:bg-stone-100 hover:text-brick-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 sm:mt-6 sm:self-start"
                  >
                    <Icon name="x" className="size-5" />
                  </button>
                </div>
              </fieldset>
            </li>
          ))}
        </ul>
      ) : null}
      {rows.length < max ? (
        <Button
          variant="secondary"
          label={addLabel}
          icon={<Icon name="plus" className="size-5" />}
          className={cn('w-fit')}
          onClick={() => {
            const key = nextKey.current++;
            setRows((xs) => [...xs, { key, data: {} }]);
            focusRow(rows.length);
          }}
        />
      ) : null}
    </AdminField>
  );
}
