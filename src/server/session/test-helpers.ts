import 'server-only';
import type { CookieJar, CookieOptions } from './cookies';

/** Test doubles for next/headers and next/navigation. Not imported by app code. */

export class RedirectSignal extends Error {
  constructor(readonly url: string) {
    super(`redirect ${url}`);
  }
}

export function memoryJar(): CookieJar & {
  all: Map<string, { value: string; options?: CookieOptions }>;
} {
  const all = new Map<string, { value: string; options?: CookieOptions }>();
  return {
    all,
    get: (name) => {
      const c = all.get(name);
      return c ? { value: c.value } : undefined;
    },
    set: (name, value, options) => {
      all.set(name, { value, options });
    },
    delete: (name) => {
      all.delete(name);
    },
  };
}

export const testEnv = {
  isProduction: false,
  siteUrl: 'http://localhost:3000',
  csrfSecret: 's'.repeat(32),
};
