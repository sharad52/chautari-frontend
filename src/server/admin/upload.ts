import 'server-only';
import { cookies } from 'next/headers';
import { z } from 'zod';
import type { MediaOption } from '@/components/admin/ImagePicker';
import { checkUpload } from '@/lib/image-type';
import { MAX_UPLOAD_BYTES, type Media } from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';
import { serverEnv } from '@/server/env';
import { createCsrfToken, csrfBinding } from '@/server/security/csrf';
import { readSession } from '@/server/session/cookies';

export type UploadErrorCode = 'too_large' | 'bad_type' | 'empty' | 'rate_limited' | 'failed';

/** The image picker gets only these fields, never the whole media record. */
export const toMediaOption = (
  m: Pick<Media, 'id' | 'url' | 'defaultAlt' | 'width' | 'height'>,
): MediaOption => ({
  mediaId: m.id,
  src: m.url,
  alt: m.defaultAlt,
  width: m.width,
  height: m.height,
});

/** CSRF tokens for admin Route Handlers are bound to the admin access cookie. */
export async function adminCsrfBinding(): Promise<string> {
  return csrfBinding(readSession(await cookies(), 'admin', serverEnv()).access);
}

export async function issueAdminCsrfToken(): Promise<string> {
  return createCsrfToken(await adminCsrfBinding(), serverEnv().csrfSecret);
}

/** Multipart overhead allowed on top of the file itself. */
const ENVELOPE_BYTES = 64 * 1024;

/** Refuses a body that says it is too large before anything is read. */
export function declaredTooLarge(headers: Headers): boolean {
  const length = Number(headers.get('content-length'));
  return Number.isFinite(length) && length > MAX_UPLOAD_BYTES + ENVELOPE_BYTES;
}

const uploadFormSchema = z.object({
  file: z.instanceof(File),
  alt: z.string().trim().max(200).optional(),
});

export type UploadResult =
  { ok: true; image: MediaOption } | { ok: false; status: number; code: UploadErrorCode };

/** Checks an upload form and sends it to the backend. The token never leaves the server. */
export async function forwardUpload(token: string, form: FormData): Promise<UploadResult> {
  const parsed = uploadFormSchema.safeParse({
    file: form.get('file'),
    alt: form.get('alt') ?? undefined,
  });
  if (!parsed.success) return { ok: false, status: 422, code: 'bad_type' };
  const { file, alt } = parsed.data;
  const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const check = checkUpload({ type: file.type, size: file.size, head });
  if (!check.ok)
    return { ok: false, status: check.code === 'too_large' ? 413 : 422, code: check.code };
  try {
    const media = await getApi().admin.media.upload(token, {
      file,
      filename: file.name,
      ...(alt ? { defaultAlt: alt } : {}),
    });
    return { ok: true, image: toMediaOption(media) };
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (e.status === 413) return { ok: false, status: 413, code: 'too_large' };
    if (e.status === 422) return { ok: false, status: 422, code: 'bad_type' };
    if (e.status === 429) return { ok: false, status: 429, code: 'rate_limited' };
    if (e.status === 401 || e.status === 403) return { ok: false, status: 401, code: 'failed' };
    return { ok: false, status: 502, code: 'failed' };
  }
}
