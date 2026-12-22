import type { MediaOption } from './ImagePicker';

export type UploadErrorCode = 'too_large' | 'bad_type' | 'empty' | 'rate_limited' | 'failed';
export type UploadOutcome = { ok: true; image: MediaOption } | { ok: false; code: UploadErrorCode };
export type Uploader = (file: File) => Promise<UploadOutcome>;

const MAX = 10 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const CODES: readonly UploadErrorCode[] = [
  'too_large',
  'bad_type',
  'empty',
  'rate_limited',
  'failed',
];

/**
 * Uploads through our Route Handler. The quick checks here only save a slow
 * upload on a phone; the server checks everything again.
 */
export function createUploader(
  getToken: () => Promise<string>,
  fetchImpl: typeof fetch = fetch,
): Uploader {
  return async (file) => {
    if (file.size === 0) return { ok: false, code: 'empty' };
    if (file.size > MAX) return { ok: false, code: 'too_large' };
    if (!TYPES.includes(file.type)) return { ok: false, code: 'bad_type' };
    try {
      const body = new FormData();
      body.set('file', file);
      const res = await fetchImpl('/admin/media/upload', {
        method: 'POST',
        headers: { 'x-csrf-token': await getToken() },
        body,
      });
      const data: unknown = await res.json().catch(() => null);
      if (res.ok && data && typeof data === 'object' && 'mediaId' in data) {
        return { ok: true, image: data as MediaOption };
      }
      const code =
        data && typeof data === 'object' && 'error' in data
          ? (data as { error: unknown }).error
          : null;
      return { ok: false, code: CODES.find((c) => c === code) ?? 'failed' };
    } catch {
      return { ok: false, code: 'failed' };
    }
  };
}
