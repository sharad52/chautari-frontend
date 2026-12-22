'use client';

import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import Image from 'next/image';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { controlStyles, labelStyles } from '@/components/ui/formStyles';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';
import { cn } from '@/lib/cn';
import type { MediaOption } from './ImagePicker';
import type { Uploader } from './imageUpload';

export type MediaLibraryDialogProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  options: MediaOption[];
  selectedId?: string | undefined;
  onSelect: (option: MediaOption) => void;
  /** When given, the dialog offers "Upload new image". */
  upload?: Uploader | undefined;
};

/** Choose an image from the library, or upload a new one and use it. */
export function MediaLibraryDialog({
  isOpen,
  onOpenChange,
  options,
  selectedId,
  onSelect,
  upload,
}: MediaLibraryDialogProps) {
  const t = getDictionary('en').admin.imagePicker;
  const id = useId();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<{ kind: 'idle' | 'busy' | 'error'; message: string }>({
    kind: 'idle',
    message: '',
  });
  const matches = options.filter((o) => o.alt.toLowerCase().includes(query.trim().toLowerCase()));

  async function onFile(file: File | undefined) {
    if (!file || !upload) return;
    setStatus({ kind: 'busy', message: t.uploading });
    const result = await upload(file);
    if (result.ok) {
      setStatus({ kind: 'idle', message: '' });
      onSelect(result.image);
      onOpenChange(false);
    } else {
      setStatus({ kind: 'error', message: t.uploadErrors[result.code] });
    }
  }

  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} purpose="form" width={720} padding={6}>
      <DialogHeader title={t.dialogTitle} onOpenChange={onOpenChange} />
      {upload ? (
        <div className="mt-4 flex flex-col gap-1.5 rounded-control border border-dashed border-stone-300 bg-stone-50 p-4">
          <label
            htmlFor={`${id}-file`}
            className="inline-flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded-full border border-stone-500 bg-stone-25 px-5 font-semibold text-pipal-800 hover:border-stone-900 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-marigold-600"
          >
            <Icon name="upload" className="size-5" />
            {t.upload}
          </label>
          <input
            id={`${id}-file`}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            aria-describedby={`${id}-file-hint ${id}-file-status`}
            disabled={status.kind === 'busy'}
            onChange={(e) => {
              void onFile(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="sr-only"
          />
          <p id={`${id}-file-hint`} className="text-sm text-stone-700">
            {t.uploadHint}
          </p>
          <p
            id={`${id}-file-status`}
            role={status.kind === 'error' ? 'alert' : 'status'}
            className={cn(
              'text-sm',
              status.kind === 'error' ? 'font-semibold text-brick-700' : 'text-stone-700',
            )}
          >
            {status.message}
          </p>
        </div>
      ) : null}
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
                aria-label={t.select(o.alt || o.mediaId)}
                aria-pressed={selectedId === o.mediaId}
                onClick={() => {
                  onSelect(o);
                  onOpenChange(false);
                }}
                className="relative block aspect-4/3 w-full overflow-hidden rounded-control bg-stone-200 ring-offset-2 hover:ring-2 hover:ring-pipal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 aria-pressed:ring-4 aria-pressed:ring-pipal-700"
              >
                <Image src={o.src} alt="" fill unoptimized sizes="12rem" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 flex justify-end">
        <Button variant="secondary" label={t.cancel} onClick={() => onOpenChange(false)} />
      </div>
    </Dialog>
  );
}
