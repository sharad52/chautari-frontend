import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const OLD_SOURCES = /from '(@\/lib\/api(\/[^']*)?|@\/lib\/mock-data(\/[^']*)?|@\/content\/[^']*)'/;

describe('content sources', () => {
  it('public pages, booking and components read content only from the server API', () => {
    const offenders = [join(root, 'src/app/(site)'), join(root, 'src/components')]
      .flatMap(sources)
      .map((f) => relative(root, f).replace(/\\/g, '/'))
      .filter((f) => OLD_SOURCES.test(readFileSync(join(root, f), 'utf8')));
    expect(offenders).toEqual([]);
  });
});
