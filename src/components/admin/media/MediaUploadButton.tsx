'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { getUploadToken } from '@/app/admin/media-actions';
import { createUploader } from '@/components/admin/imageUpload';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { getDictionary } from '@/i18n';

/** Upload an image and open its details, to describe and credit it. The server checks the file again. */
export function MediaUploadButton() {
  const t = getDictionary('en').admin;
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const upload = useMemo(() => createUploader(getUploadToken), []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError('');
    const r = await upload(file);
    setBusy(false);
    if (input.current) input.current.value = '';
    if (r.ok) router.push(`/admin/media/${r.image.mediaId}`);
    else setError(t.imagePicker.uploadErrors[r.code]);
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => void onFile(e.target.files?.[0])}
      />
      <Button
        label={busy ? t.media.uploading : t.media.upload}
        icon={<Icon name="plus" className="size-5" />}
        isLoading={busy}
        onClick={() => input.current?.click()}
      />
      <p className="text-sm text-stone-700">{t.imagePicker.uploadHint}</p>
      {error ? (
        <p role="alert" className="text-sm font-semibold text-brick-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}
