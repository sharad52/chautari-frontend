import 'server-only';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

/**
 * Password hashing for the mock only. The real backend uses Argon2id (see
 * docs/api/backend-security-requirements.md); scrypt here keeps the mock free
 * of native dependencies while still never storing a password in clear.
 */
const N = 2 ** 14;
const KEY_LENGTH = 32;

export function hashPassword(password: string, salt: Buffer = randomBytes(16)): string {
  const key = scryptSync(password.normalize('NFKC'), salt, KEY_LENGTH, { N });
  return `scrypt$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, key] = stored.split('$');
  if (scheme !== 'scrypt' || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64url');
  const actual = scryptSync(
    password.normalize('NFKC'),
    Buffer.from(salt, 'base64url'),
    expected.length,
    { N },
  );
  return timingSafeEqual(expected, actual);
}

/** A hash to compare against when the email is unknown, so timing does not tell. */
export const DUMMY_HASH = hashPassword('dummy password for timing', Buffer.alloc(16));

/** One-way digest for tokens and recovery codes kept in the store. */
export const digest = (value: string) => createHash('sha256').update(value).digest('base64url');
