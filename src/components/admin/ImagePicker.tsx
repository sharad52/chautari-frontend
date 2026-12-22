'use client';

import { TextInput } from '@astryxdesign/core/TextInput';
import Image from 'next/image';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { labelStyles } from '@/components/ui/formStyles';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import type { ImageRef } from '@/lib/schemas';
import type { Uploader } from './imageUpload';
import { MediaLibraryDialog } from './MediaLibraryDialog';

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
  altError?: string | undefined;
  /** When given, the library dialog offers "Upload new image". */
  upload?: Uploader | undefined;
  /** Tells the form about an image (new or chosen) so other pickers can offer it. */
  onUploaded?: ((option: MediaOption) => void) | undefined;
};

/**
 * Choose an image from the media library (or upload one), see it, and
 * describe it. Alt text is required: the server checks it again.
 */
export function ImagePicker({
  name,
  label,
  value,
  options,
  onChange,
  altError,
  upload,
  onUploaded,
}: ImagePickerProps) {
  const t = getDictionary('en').admin.imagePicker;
  const [current, setCurrent] = useState<ImageRef | null>(value);
  const [isOpen, setIsOpen] = useState(false);
  const chosen = current ? options.find((o) => o.mediaId === current.mediaId) : undefined;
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

      <MediaLibraryDialog
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        options={options}
        selectedId={current?.mediaId}
        upload={upload}
        onSelect={(o) => {
          onUploaded?.(o);
          update({ mediaId: o.mediaId, alt: current?.alt || o.alt });
        }}
      />
    </div>
  );
}
