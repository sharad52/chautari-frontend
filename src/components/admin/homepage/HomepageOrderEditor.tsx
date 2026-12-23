'use client';

import Link from 'next/link';
import { useActionState, useRef, useState } from 'react';
import { saveHomepageOrder } from '@/app/admin/(panel)/homepage/actions';
import { focusRowControl, RowControl } from '@/components/admin/RowControl';
import { rowActionStyles } from '@/components/admin/rowActions';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import type { HomepageOrderState, HomepageRow } from '@/server/admin/homepage';

const key = (rows: HomepageRow[]) => rows.map((r) => `${r.type}:${r.visible ? 1 : 0}`).join(',');

/**
 * The fixed home page sections in order: show or hide each, move it up or
 * down, then save the whole order with each section's version. The top
 * banner stays first and shown. A refused save keeps the order on screen.
 */
export function HomepageOrderEditor({ rows: initial }: { rows: HomepageRow[] }) {
  const l = getDictionary('en').admin.homepage;
  const [rows, setRows] = useState(initial);
  const [announce, setAnnounce] = useState('');
  const [state, action, pending] = useActionState<HomepageOrderState, FormData>(saveHomepageOrder, {
    status: 'idle',
  });
  // After a save the page re-renders with new versions; send those next time.
  const latest = new Map(initial.map((r) => [r.type, r.version]));
  const list = useRef<HTMLOListElement>(null);
  const [sent, setSent] = useState(() => key(initial));
  const [stored, setStored] = useState({ at: 0, key: sent });
  if (state.status === 'saved' && state.at !== stored.at) setStored({ at: state.at, key: sent });
  const isUnsaved = key(rows) !== stored.key;

  function move(index: number, by: -1 | 1) {
    const to = index + by;
    const row = rows[index];
    // Nothing moves above the top banner.
    if (!row || to < 1 || to >= rows.length) return;
    const next = [...rows];
    next.splice(index, 1);
    next.splice(to, 0, row);
    setRows(next);
    setAnnounce(l.moved(row.name, to + 1, next.length));
    focusRowControl(list.current, row.type, by < 0 ? 'up' : 'down');
  }

  return (
    <form action={action} onSubmit={() => setSent(key(rows))} className="flex flex-col gap-5">
      <ol
        ref={list}
        aria-label={l.listLabel}
        className="divide-y divide-stone-200 rounded-card border border-stone-200 bg-stone-25"
      >
        {rows.map((r, i) => {
          const isHero = r.type === 'hero';
          return (
            <li
              key={r.type}
              data-key={r.type}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-3 sm:flex-nowrap sm:px-4 sm:py-2"
            >
              <input type="hidden" name="types" value={r.type} />
              <input type="hidden" name="versions" value={latest.get(r.type) ?? r.version} />
              <span className="w-14 shrink-0 text-sm text-stone-700 tabular-nums">
                {l.position(i + 1, rows.length)}
              </span>
              <span className="order-first min-w-0 basis-full font-semibold sm:order-none sm:flex-1 sm:basis-auto">
                {r.name}
              </span>
              {isHero ? (
                <>
                  <input type="hidden" name="visible" value="hero" />
                  <span className="text-sm text-stone-700">{l.heroFixed}</span>
                </>
              ) : (
                <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    name="visible"
                    value={r.type}
                    checked={r.visible}
                    aria-label={l.show(r.name)}
                    onChange={(e) => {
                      const visible = e.target.checked;
                      setRows((xs) => xs.map((x) => (x.type === r.type ? { ...x, visible } : x)));
                    }}
                    className="size-5 accent-pipal-700"
                  />
                  <span aria-hidden="true">{r.visible ? l.shown : l.hidden}</span>
                </label>
              )}
              <Link
                href={`/admin/homepage/${r.type}`}
                aria-label={l.editItem(r.name)}
                className={rowActionStyles}
              >
                <Icon name="edit" className="size-4" />
                {l.edit}
              </Link>
              <span className="ml-auto flex">
                <RowControl
                  icon="arrowUp"
                  kind="up"
                  label={l.moveUp(r.name)}
                  isDisabled={isHero || i <= 1}
                  onClick={() => move(i, -1)}
                />
                <RowControl
                  icon="arrowDown"
                  kind="down"
                  label={l.moveDown(r.name)}
                  isDisabled={isHero || i === rows.length - 1}
                  onClick={() => move(i, 1)}
                />
              </span>
            </li>
          );
        })}
      </ol>
      <p role="status" className="sr-only">
        {announce}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <Button
          type="submit"
          label={l.saveOrder}
          isLoading={pending}
          isDisabled={!isUnsaved && state.status !== 'error'}
        />
        <p role="status" className="font-semibold text-pipal-700">
          {state.status === 'saved' && !isUnsaved ? l.orderSaved : ''}
        </p>
        {isUnsaved && state.status !== 'conflict' ? (
          <p className="text-stone-700">{l.unsaved}</p>
        ) : null}
      </div>
      {state.status === 'conflict' ? (
        <div
          role="alert"
          className="flex flex-col items-start gap-3 rounded-card border border-brick-600 bg-brick-100 p-4 text-brick-700"
        >
          <p className="font-semibold">{l.conflict}</p>
          <Button variant="secondary" label={l.reload} onClick={() => window.location.reload()} />
        </div>
      ) : null}
      {state.status === 'error' ? (
        <p role="alert" className="font-semibold text-brick-700">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
