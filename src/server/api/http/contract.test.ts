import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { createHttpApi } = await import('./index');

/**
 * Drift test: every request the HTTP client can send must be an operation in
 * docs/api/openapi.yaml, so the contract the backend builds from and the code
 * that calls it cannot drift apart unnoticed.
 */

const SPEC = readFileSync(join(process.cwd(), 'docs/api/openapi.yaml'), 'utf8');

/** `METHOD /path/{param}` for every operation, read without a YAML library. */
function specOperations(): string[] {
  const ops: string[] = [];
  let current: string | null = null;
  for (const line of SPEC.split('\n')) {
    const p = /^ {2}(\/\S*):\s*$/.exec(line);
    if (p) {
      current = p[1] ?? null;
      continue;
    }
    if (/^\S/.test(line)) current = null;
    const m = /^ {4}(get|post|put|patch|delete):/.exec(line);
    if (current && m) ops.push(`${(m[1] ?? '').toUpperCase()} ${current}`);
  }
  return ops;
}

/** Turns `GET /admin/x/{id}` into a pattern where each parameter is one segment. */
const asPattern = (op: string) =>
  new RegExp(`^${op.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{[^}]+\}/g, '[^/]+')}$`);

/** Every function in the API object, with its dotted name. */
function methods(obj: object, prefix = ''): [string, (...args: unknown[]) => unknown][] {
  return Object.entries(obj).flatMap(([key, value]) => {
    const name = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'function') return [[name, value as (...args: unknown[]) => unknown]];
    if (value && typeof value === 'object') return methods(value as object, name);
    return [];
  });
}

/** A client whose fetch records `METHOD /path` and answers 204. */
function recordingApi() {
  const sent: string[] = [];
  const api = createHttpApi({
    baseUrl: 'https://backend.test/api/v1',
    bffKey: 'k',
    fetchImpl: async (input, init) => {
      sent.push(`${init.method ?? 'GET'} ${new URL(input).pathname.replace(/^\/api\/v1/, '')}`);
      return new Response(null, { status: 204 });
    },
  });
  return { api, sent };
}

/**
 * Arguments for a call. Strings are "publish": a valid path segment that also
 * matches the literal /publish operations. The upload gets a small file.
 */
const argsFor = (name: string): unknown[] =>
  name === 'admin.media.upload'
    ? ['token', { file: new Blob(['x'], { type: 'image/png' }), filename: 'x.png' }]
    : ['publish', 'publish', 'publish', 'publish'];

describe('the HTTP client matches openapi.yaml', () => {
  const ops = specOperations();
  const patterns = ops.map(asPattern);

  it('reads the operations from the spec (so an empty parse cannot pass)', () => {
    expect(ops.length).toBeGreaterThan(80);
    expect(ops).toContain('POST /admin/auth/mfa/rotate');
  });

  it('sends only requests the spec describes', async () => {
    const recorded: { name: string; request: string | undefined }[] = [];
    for (const [name] of methods(recordingApi().api)) {
      const { api, sent } = recordingApi();
      const fn = methods(api).find(([n]) => n === name)?.[1];
      try {
        await fn?.(...argsFor(name));
      } catch {
        // The empty answer fails the response schema: only the request matters.
      }
      recorded.push({ name, request: sent[0] });
    }

    expect(recorded.length).toBeGreaterThan(60);
    expect(recorded.filter((r) => !r.request).map((r) => r.name)).toEqual([]);
    const unknown = recorded
      .filter((r) => !patterns.some((re) => re.test(r.request ?? '')))
      .map((r) => `${r.name}: ${r.request}`);
    expect(unknown).toEqual([]);
  });
});
