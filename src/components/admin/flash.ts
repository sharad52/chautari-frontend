/**
 * A short message to show after a redirect ("Changes saved."). The cookie
 * holds only one of these codes, never data, so the page script may read and
 * delete it; anything else in it is ignored.
 */
export const FLASH_COOKIE = 'hst_admin_flash';
export const FLASH_CODES = [
  'saved',
  'created',
  'deleted',
  'published',
  'unpublished',
  'archived',
] as const;
export type FlashCode = (typeof FLASH_CODES)[number];

export const isFlashCode = (v: unknown): v is FlashCode =>
  typeof v === 'string' && (FLASH_CODES as readonly string[]).includes(v);

/** The flash code in a document.cookie string, if any. */
export function readFlash(cookieHeader: string): FlashCode | null {
  for (const part of cookieHeader.split(';')) {
    const [k, v] = part.trim().split('=');
    if (k === FLASH_COOKIE) return isFlashCode(v) ? v : null;
  }
  return null;
}
