import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Reads `--color-*` tokens from the Tailwind `@theme` block, for places that
 * cannot use CSS variables (the generated Open Graph image). Keeps
 * globals.css the one source of colors.
 */
export function parseColorTokens(css: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of css.matchAll(/--color-([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,8})\b/g)) {
    out[m[1]!] = m[2]!.toLowerCase();
  }
  return out;
}

export async function readColorTokens(): Promise<Record<string, string>> {
  return parseColorTokens(await readFile(join(process.cwd(), 'src/app/globals.css'), 'utf8'));
}

/** A token's hex value; throws so a renamed token fails the build, not the image. */
export function token(tokens: Record<string, string>, name: string): string {
  const v = tokens[name];
  if (!v) throw new Error(`Unknown color token: ${name}`);
  return v;
}
