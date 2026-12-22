'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { controlStyles } from '@/components/ui/formStyles';
import { Icon, type IconName } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { fieldId } from '@/lib/admin/field-ids';
import { cn } from '@/lib/cn';
import type { ImageRef } from '@/lib/schemas';
import { AdminField } from './AdminField';
import type { MediaOption } from './ImagePicker';
import type { Uploader } from './imageUpload';
import { MediaLibraryDialog } from './MediaLibraryDialog';

export type GalleryFieldProps = {
  name: string;
  label: string;
  defaultValue: ImageRef[];
  options: MediaOption[];
  max: number;
  /** Errors by path, e.g. "gallery.2.alt". */
  errors: Record<string, string>;
  upload?: Uploader | undefined;
  onUploaded?: ((o: MediaOption) => void) | undefined;
  onEdit?: () => void;
};

type Item = ImageRef & { key: number };

/**
 * More photos, in order. Each has a required description and Move up, Move
 * down and Remove buttons (no drag and drop, so it works by keyboard and on
 * phones). After a move the focus stays on the moved photo's button and the
 * new position is announced.
 */
export function GalleryField({
  name,
  label,
  defaultValue,
  options,
  max,
  errors,
  upload,
  onUploaded,
  onEdit,
}: GalleryFieldProps) {
  const t = getDictionary('en').admin.destinations.gallery;
  const nextKey = useRef(defaultValue.length);
  const [items, setItems] = useState<Item[]>(() => defaultValue.map((g, key) => ({ ...g, key })));
  const [isOpen, setIsOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const list = useRef<HTMLOListElement>(null);
  const byId = new Map(options.map((o) => [o.mediaId, o]));
  const groupError = errors[name];

  function change(next: Item[]) {
    setItems(next);
    onEdit?.();
  }

  function move(from: number, to: number, control: 'up' | 'down') {
    const next = [...items];
    const [item] = next.splice(from, 1);
    if (!item) return;
    next.splice(to, 0, item);
    change(next);
    setAnnouncement(t.moved(to + 1, next.length));
    requestAnimationFrame(() => {
      const row = list.current?.querySelector<HTMLElement>(`[data-key="${item.key}"]`);
      const wanted = row?.querySelector<HTMLButtonElement>(
        `[data-control="${control}"]:not(:disabled)`,
      );
      (wanted ?? row?.querySelector<HTMLButtonElement>('[data-control]:not(:disabled)'))?.focus();
    });
  }

  function remove(index: number) {
    const next = items.filter((_, i) => i !== index);
    change(next);
    setAnnouncement(t.removed);
    requestAnimationFrame(() => {
      const buttons = list.current?.querySelectorAll<HTMLButtonElement>('[data-control="remove"]');
      buttons?.[Math.max(0, index - 1)]?.focus();
    });
  }

  return (
    <AdminField id={fieldId(name)} label={label} error={groupError} isOptional isGroup>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {items.length === 0 ? (
        <p className="rounded-control border border-dashed border-stone-300 bg-stone-50 px-4 py-5 text-stone-700">
          {t.empty}
        </p>
      ) : (
        <ol ref={list} className="flex flex-col gap-3">
          {items.map((item, i) => {
            const option = byId.get(item.mediaId);
            const altPath = `${name}.${i}.alt`;
            const altError = errors[altPath] ?? errors[`${name}.${i}.mediaId`];
            const altId = fieldId(altPath);
            return (
              <li
                key={item.key}
                data-key={item.key}
                className="grid gap-3 rounded-control border border-stone-200 bg-stone-25 p-3 sm:grid-cols-[8rem_1fr_auto] sm:items-start"
              >
                <div className="relative aspect-4/3 w-full overflow-hidden rounded-control bg-stone-200 sm:w-32">
                  {option ? (
                    <Image
                      src={option.src}
                      alt=""
                      fill
                      unoptimized
                      sizes="8rem"
                      className="object-cover"
                    />
                  ) : null}
                </div>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <p className="text-sm font-semibold text-stone-700">
                    {t.position(i + 1, items.length)}
                  </p>
                  <label htmlFor={altId} className="font-semibold text-stone-900">
                    {t.alt(i + 1)}
                  </label>
                  {altError ? (
                    <p id={`${altId}-error`} className="text-sm font-semibold text-brick-700">
                      {altError}
                    </p>
                  ) : null}
                  <input
                    id={altId}
                    name={altPath}
                    value={item.alt}
                    maxLength={200}
                    required
                    aria-invalid={altError ? true : undefined}
                    aria-describedby={altError ? `${altId}-error` : undefined}
                    onChange={(e) =>
                      change(
                        items.map((x) => (x.key === item.key ? { ...x, alt: e.target.value } : x)),
                      )
                    }
                    className={controlStyles}
                  />
                  <input type="hidden" name={`${name}.${i}.mediaId`} value={item.mediaId} />
                </div>
                <div className="flex gap-1 sm:flex-col">
                  <RowControl
                    icon="arrowUp"
                    label={t.up(i + 1)}
                    kind="up"
                    isDisabled={i === 0}
                    onClick={() => move(i, i - 1, 'up')}
                  />
                  <RowControl
                    icon="arrowDown"
                    label={t.down(i + 1)}
                    kind="down"
                    isDisabled={i === items.length - 1}
                    onClick={() => move(i, i + 1, 'down')}
                  />
                  <RowControl
                    icon="trash"
                    label={t.remove(i + 1)}
                    kind="remove"
                    onClick={() => remove(i)}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {items.length < max ? (
        <Button
          variant="secondary"
          label={t.add}
          icon={<Icon name="plus" className="size-5" />}
          className={cn('w-fit')}
          onClick={() => setIsOpen(true)}
        />
      ) : (
        <p className="text-stone-700">{t.full}</p>
      )}
      <MediaLibraryDialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        options={options}
        upload={upload}
        onSelect={(o) => {
          onUploaded?.(o);
          change([...items, { mediaId: o.mediaId, alt: o.alt, key: nextKey.current++ }]);
        }}
      />
    </AdminField>
  );
}

type RowControlProps = {
  icon: IconName;
  label: string;
  kind: 'up' | 'down' | 'remove';
  isDisabled?: boolean;
  onClick: () => void;
};

function RowControl({ icon, label, kind, isDisabled = false, onClick }: RowControlProps) {
  return (
    <button
      type="button"
      data-control={kind}
      aria-label={label}
      disabled={isDisabled}
      onClick={onClick}
      className="inline-flex size-11 items-center justify-center rounded-control text-stone-900 hover:bg-stone-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 disabled:cursor-not-allowed disabled:text-stone-300 disabled:hover:bg-transparent"
    >
      <Icon name={icon} className="size-5" />
    </button>
  );
}
