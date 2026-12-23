import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|tsx)$/.test(name) && !name.endsWith('.test.ts') ? [path] : [];
  });
}

describe('site settings', () => {
  it('contact details and social links are no longer read from NEXT_PUBLIC_ variables', () => {
    const readers = sources(join(process.cwd(), 'src')).filter((f) =>
      /NEXT_PUBLIC_(CONTACT_|FACEBOOK|INSTAGRAM|YOUTUBE|TIKTOK|X_URL|TRIPADVISOR)/.test(
        readFileSync(f, 'utf8'),
      ),
    );
    expect(readers).toEqual([]);
  });
});
