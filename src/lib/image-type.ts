import { MAX_UPLOAD_BYTES } from '@/lib/schemas';

export type ImageMime = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif';
const ALLOWED: readonly string[] = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

const ascii = (b: Uint8Array, at: number, text: string) =>
  [...text].every((c, i) => b[at + i] === c.charCodeAt(0));

/**
 * The image type from the file's first bytes, or null. Only the four types the
 * site accepts are known, so SVG, GIF and everything else give null. This is a
 * first check; the backend checks the whole file and re-encodes it.
 */
export function sniffImageType(b: Uint8Array): ImageMime | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && ascii(b, 1, 'PNG') && b[4] === 0x0d && b[5] === 0x0a) return 'image/png';
  if (ascii(b, 0, 'RIFF') && ascii(b, 8, 'WEBP')) return 'image/webp';
  if (ascii(b, 4, 'ftyp') && (ascii(b, 8, 'avif') || ascii(b, 8, 'avis'))) return 'image/avif';
  return null;
}

const u16 = (b: Uint8Array, at: number) => ((b[at] ?? 0) << 8) | (b[at + 1] ?? 0);
const u24le = (b: Uint8Array, at: number) =>
  (b[at] ?? 0) | ((b[at + 1] ?? 0) << 8) | ((b[at + 2] ?? 0) << 16);
const u32 = (b: Uint8Array, at: number) => u16(b, at) * 65536 + u16(b, at + 2);

/** Width and height for PNG, JPEG and extended WebP; null when unknown. */
export function imageSize(b: Uint8Array): { width: number; height: number } | null {
  const type = sniffImageType(b);
  if (type === 'image/png' && ascii(b, 12, 'IHDR'))
    return { width: u32(b, 16), height: u32(b, 20) };
  if (type === 'image/webp' && ascii(b, 12, 'VP8X'))
    return { width: u24le(b, 24) + 1, height: u24le(b, 27) + 1 };
  if (type === 'image/jpeg') {
    let at = 2;
    while (at + 8 < b.length && b[at] === 0xff) {
      const marker = b[at + 1] ?? 0;
      const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
      if (isFrame) return { width: u16(b, at + 7), height: u16(b, at + 5) };
      at += 2 + u16(b, at + 2);
    }
  }
  return null;
}

export type UploadCheck =
  { ok: true; mimeType: ImageMime } | { ok: false; code: 'too_large' | 'bad_type' | 'empty' };

/** The upload rules the frontend checks before sending a file on: size, declared type, first bytes. */
export function checkUpload(file: { type: string; size: number; head: Uint8Array }): UploadCheck {
  if (file.size <= 0) return { ok: false, code: 'empty' };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, code: 'too_large' };
  if (file.type && !ALLOWED.includes(file.type)) return { ok: false, code: 'bad_type' };
  const sniffed = sniffImageType(file.head);
  return sniffed ? { ok: true, mimeType: sniffed } : { ok: false, code: 'bad_type' };
}
