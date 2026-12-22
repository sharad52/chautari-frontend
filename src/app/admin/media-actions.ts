'use server';

import { issueAdminCsrfToken } from '@/server/admin/upload';
import { assertSameOrigin } from '@/server/security/csrf';
import { requireSuperadmin } from '@/server/session/admin';

/**
 * A fresh CSRF token for the upload Route Handler. Asked for just before each
 * upload, because the token is bound to the admin access cookie, which
 * rotates while a page stays open.
 */
export async function getUploadToken(): Promise<string> {
  await assertSameOrigin();
  await requireSuperadmin('/admin');
  return issueAdminCsrfToken();
}
