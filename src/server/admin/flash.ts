import 'server-only';
import { cookies } from 'next/headers';
import { FLASH_COOKIE, type FlashCode } from '@/components/admin/flash';
import { serverEnv } from '@/server/env';

/** For admin Server Actions that redirect: the next page shows this as a toast. */
export async function setFlash(code: FlashCode): Promise<void> {
  (await cookies()).set(FLASH_COOKIE, code, {
    path: '/admin',
    maxAge: 60,
    sameSite: 'strict',
    secure: serverEnv().isProduction,
    // Read by the page script, which shows the toast and deletes it. It holds a code only.
    httpOnly: false,
  });
}
