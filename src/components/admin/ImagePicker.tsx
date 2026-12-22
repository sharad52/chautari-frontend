'use client';

import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { TextInput } from '@astryxdesign/core/TextInput';
import Image from 'next/image';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { controlStyles, labelStyles } from '@/components/ui/formStyles';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import type { ImageRef } from '@/lib/schemas';

/** An image the owner can pick, as the server passes it (a DTO, not the media record). */
export type MediaOption = {
  mediaId: string;
  src: string;
  /** The alt text stored with the image, offered as a starting point. */
  alt: string;
  width: number;
  height: number;
};

export type ImagePickerProps = {
  /** Field name: the form gets `${name}.mediaId` and `${name}.alt`. */
  name: string;
  label: string;
  value: ImageRef | null;
  options: MediaOption[];
  onChange?: (value: ImageRef | null) => void;
  /** An error from the server for the alt text. */
  altError?: string;
};

/**
 * Choose an image from the media library, see it, and describe it. Alt text
 * is required: the server checks it again. Uploading new images happens in
 * the Media library.
 */
export function ImagePicker({ name, label, value, options, onChange, altError }: ImagePickerProps) {
  const t = getDictionary('en').admin.imagePicker;
  const [current, setCurrent] = useState<ImageRef | null>(value);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const chosen = current ? options.find((o) => o.mediaId === current.mediaId) : undefined;
  const matches = options.filter((o) => o.alt.toLowerCase().includes(query.trim().toLowerCase()));
  const id = `image-${name}`;

  function update(next: ImageRef | null) {
    setCurrent(next);
    onChange?.(next);
  }

  return (
    <div role="group" aria-labelledby={`${id}-label`} className="flex flex-col gap-3">
      <p id={`${id}-label`} className={labelStyles}>
        {label}
      </p>
      {current && chosen ? (
        <div className="relative aspect-4/3 w-full max-w-sm overflow-hidden rounded-card bg-stone-200">
          <Image
            src={chosen.src}
            alt={current.alt}
            fill
            unoptimized
            sizes="24rem"
            className="object-cover"
          />
        </div>
      ) : (
        <p className="flex aspect-4/3 w-full max-w-sm items-center justify-center rounded-card border border-dashed border-stone-300 bg-stone-100 text-stone-700">
          {t.none}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          variant="secondary"
          label={current ? t.change : t.choose}
          icon={<Icon name="image" className="size-5" />}
          onClick={() => setIsOpen(true)}
        />
        {current ? <Button variant="ghost" label={t.remove} onClick={() => update(null)} /> : null}
      </div>
      {current ? (
        <TextInput
          id={`${id}-alt`}
          label={t.alt}
          description={t.altHint}
          value={current.alt}
          onChange={(alt) => update({ ...current, alt })}
          isRequired
          status={altError ? { type: 'error', message: altError } : undefined}
        />
      ) : null}
      <input type="hidden" name={`${name}.mediaId`} value={current?.mediaId ?? ''} />
      <input type="hidden" name={`${name}.alt`} value={current?.alt ?? ''} />

      <Dialog isOpen={isOpen} onOpenChange={setIsOpen} purpose="form" width={720} padding={6}>
        <DialogHeader title={t.dialogTitle} onOpenChange={setIsOpen} />
        <label htmlFor={`${id}-search`} className={cn(labelStyles, 'mt-4')}>
          {t.search}
        </label>
        <input
          id={`${id}-search`}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={cn(controlStyles, 'mt-1.5')}
        />
        {matches.length === 0 ? (
          <p className="mt-6 text-stone-700">{t.noImages}</p>
        ) : (
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {matches.map((o) => (
              <li key={o.mediaId}>
                <button
                  type="button"
                  aria-label={t.select(o.alt)}
                  aria-pressed={current?.mediaId === o.mediaId}
                  onClick={() => {
                    update({ mediaId: o.mediaId, alt: current?.alt || o.alt });
                    setIsOpen(false);
                  }}
                  className="relative block aspect-4/3 w-full overflow-hidden rounded-control bg-stone-200 ring-offset-2 hover:ring-2 hover:ring-pipal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 aria-pressed:ring-4 aria-pressed:ring-pipal-700"
                >
                  <Image
                    src={o.src}
                    alt=""
                    fill
                    unoptimized
                    sizes="12rem"
                    className="object-cover"
                  />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-6 flex justify-end">
          <Button variant="secondary" label={t.cancel} onClick={() => setIsOpen(false)} />
        </div>
      </Dialog>
    </div>
  );
}
