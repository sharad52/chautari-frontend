'use client';

import { useActionState, useRef, useState } from 'react';
import { saveFaqOrder } from '@/app/admin/(panel)/faqs/actions';
import { focusRowControl, RowControl } from '@/components/admin/RowControl';
import { StatusBadge } from '@/components/admin/StatusBadge';
import { Button } from '@/components/ui/Button';
import { getDictionary } from '@/i18n';
import type { ContentStatus } from '@/lib/schemas';
import type { FaqOrderState } from '@/server/admin/faqs';

type Item = { id: string; version: number; question: string; status: ContentStatus };

export type FaqOrderEditorProps = {
  scope: string;
  placeName: string;
  items: Item[];
};

/**
 * Moves FAQs of one place up or down, then saves the whole order with each
 * FAQ's version. A refused save keeps the order on screen.
 */
export function FaqOrderEditor({ scope, placeName, items: initial }: FaqOrderEditorProps) {
  const l = getDictionary('en').admin.faqs.order;
  const [items, setItems] = useState(initial);
  const [announce, setAnnounce] = useState('');
  const [state, action, pending] = useActionState<FaqOrderState, FormData>(saveFaqOrder, {
    status: 'idle',
  });
  // After a save the page re-renders with each FAQ's new version; send those next time.
  const latest = new Map(initial.map((x) => [x.id, x.version]));
  const list = useRef<HTMLOListElement>(null);
  // The order last stored: the loaded one, then whatever was sent with a save that worked.
  const [sent, setSent] = useState(() => initial.map((x) => x.id));
  const [stored, setStored] = useState({ at: 0, ids: sent });
  if (state.status === 'saved' && state.at !== stored.at) setStored({ at: state.at, ids: sent });
  const isUnsaved = items.some((x, i) => x.id !== stored.ids[i]);

  function move(index: number, by: -1 | 1) {
    const to = index + by;
    const item = items[index];
    if (!item || to < 0 || to >= items.length) return;
    const next = [...items];
    next.splice(index, 1);
    next.splice(to, 0, item);
    setItems(next);
    setAnnounce(l.moved(item.question, to + 1, next.length));
    focusRowControl(list.current, item.id, by < 0 ? 'up' : 'down');
  }

  if (items.length === 0) return <p className="text-stone-700">{l.empty}</p>;

  return (
    <form
      action={action}
      onSubmit={() => setSent(items.map((x) => x.id))}
      className="flex flex-col gap-5"
    >
      <input type="hidden" name="scope" value={scope} />
      <ol
        ref={list}
        aria-label={l.listLabel(placeName)}
        className="divide-y divide-stone-200 rounded-card border border-stone-200 bg-stone-25"
      >
        {items.map((x, i) => (
          <li
            key={x.id}
            data-key={x.id}
            className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-3 sm:flex-nowrap sm:px-4 sm:py-2"
          >
            <input type="hidden" name="ids" value={x.id} />
            <input type="hidden" name="versions" value={latest.get(x.id) ?? x.version} />
            <span className="w-14 shrink-0 text-sm text-stone-700 tabular-nums">
              {l.position(i + 1, items.length)}
            </span>
            {/* Phones: the question on its own line, then position, status and the controls. */}
            <span className="order-first min-w-0 basis-full font-semibold sm:order-none sm:flex-1 sm:basis-auto">
              {x.question}
            </span>
            <StatusBadge status={x.status} />
            <span className="ml-auto flex">
              <RowControl
                icon="arrowUp"
                kind="up"
                label={l.moveUp(x.question)}
                isDisabled={i === 0}
                onClick={() => move(i, -1)}
              />
              <RowControl
                icon="arrowDown"
                kind="down"
                label={l.moveDown(x.question)}
                isDisabled={i === items.length - 1}
                onClick={() => move(i, 1)}
              />
            </span>
          </li>
        ))}
      </ol>
      <p role="status" className="sr-only">
        {announce}
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <Button
          type="submit"
          label={l.save}
          isLoading={pending}
          isDisabled={!isUnsaved && state.status !== 'error'}
        />
        <p role="status" className="font-semibold text-pipal-700">
          {state.status === 'saved' && !isUnsaved ? l.saved : ''}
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
