'use client';

import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { controlStyles } from '@/components/ui/formStyles';
import { Icon } from '@/components/ui/Icon';
import { cn } from '@/lib/cn';
import { AdminField } from './AdminField';

export type ListFieldProps = {
  id: string;
  name: string;
  label: string;
  hint?: string;
  error?: string | undefined;
  defaultValue: string[];
  max: number;
  maxLength: number;
  addLabel: string;
  itemLabel: (n: number) => string;
  removeLabel: (n: number) => string;
  onEdit?: () => void;
};

/** A short list of text items (permits): one input each, add and remove. Empty items are dropped on save. */
export function ListField({
  id,
  name,
  label,
  hint,
  error,
  defaultValue,
  max,
  maxLength,
  addLabel,
  itemLabel,
  removeLabel,
  onEdit,
}: ListFieldProps) {
  // Keys stay with an item when others are removed; new ones count on from the start list.
  const nextKey = useRef(defaultValue.length);
  const [items, setItems] = useState(() => defaultValue.map((text, key) => ({ key, text })));
  const list = useRef<HTMLUListElement>(null);

  const focusInput = (index: number) =>
    requestAnimationFrame(() => list.current?.querySelectorAll('input')[index]?.focus());

  return (
    <AdminField id={id} label={label} hint={hint} error={error} isOptional isGroup>
      {items.length > 0 ? (
        <ul ref={list} className="flex flex-col gap-2">
          {items.map((item, i) => (
            <li key={item.key} className="flex items-center gap-2">
              <input
                id={i === 0 ? `${id}-0` : undefined}
                name={name}
                aria-label={itemLabel(i + 1)}
                value={item.text}
                maxLength={maxLength}
                onChange={(e) => {
                  const text = e.target.value;
                  setItems((xs) => xs.map((x) => (x.key === item.key ? { ...x, text } : x)));
                  onEdit?.();
                }}
                className={cn(controlStyles, 'flex-1')}
              />
              <button
                type="button"
                aria-label={removeLabel(i + 1)}
                onClick={() => {
                  setItems((xs) => xs.filter((x) => x.key !== item.key));
                  onEdit?.();
                  focusInput(Math.max(0, i - 1));
                }}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-control text-stone-700 hover:bg-stone-100 hover:text-brick-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
              >
                <Icon name="x" className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {items.length < max ? (
        <Button
          variant="secondary"
          label={addLabel}
          icon={<Icon name="plus" className="size-5" />}
          className="w-fit"
          onClick={() => {
            const key = nextKey.current++;
            setItems((xs) => [...xs, { key, text: '' }]);
            onEdit?.();
            focusInput(items.length);
          }}
        />
      ) : null}
    </AdminField>
  );
}
