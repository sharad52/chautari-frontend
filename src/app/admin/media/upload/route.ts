import { declaredTooLarge, forwardUpload, adminCsrfBinding } from '@/server/admin/upload';
import { assertCsrf } from '@/server/security/csrf';
import { authenticateSuperadmin } from '@/server/session/admin';

const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/**
 * Image upload: browser → here → backend `POST /admin/media`. Checks the
 * admin session, Origin and a CSRF token, the size (before reading the body)
 * and the type by its first bytes. The backend checks the real content.
 */
export async function POST(request: Request) {
  const auth = await authenticateSuperadmin();
  if (!auth.ok) return json(401, { error: 'failed' });
  try {
    assertCsrf(request, await adminCsrfBinding());
  } catch {
    return json(403, { error: 'failed' });
  }
  if (declaredTooLarge(request.headers)) return json(413, { error: 'too_large' });
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json(422, { error: 'bad_type' });
  }
  const result = await forwardUpload(auth.session.accessToken, form);
  return result.ok ? json(201, result.image) : json(result.status, { error: result.code });
}
