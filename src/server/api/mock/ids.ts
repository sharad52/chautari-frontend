import 'server-only';
import { createHash, randomBytes } from 'node:crypto';

export type Random = (n: number) => Buffer;

function formatUuid(bytes: Buffer): string {
  const b = Buffer.from(bytes.subarray(0, 16));
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x40; // version 4
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80; // RFC 4122 variant
  const h = b.toString('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** A stable UUID for a seed key such as 'dst-ebc', so seeded ids survive restarts. */
export function seedId(key: string): string {
  return formatUuid(createHash('sha256').update(`hst-seed:${key}`).digest());
}

export function newUuid(random: Random = randomBytes): string {
  return formatUuid(random(16));
}

/** An opaque token: 32 random bytes, base64url (43 characters). */
export function newToken(random: Random = randomBytes): string {
  return random(32).toString('base64url');
}
