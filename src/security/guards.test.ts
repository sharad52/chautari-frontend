import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/*
 * Guards that keep the security review true (docs/security/review-2026-12-23.md).
 * They read the source, so a new Server Action, Route Handler or client
 * secret that skips the rules fails the tests instead of shipping.
 */

const ROOT = process.cwd();
const SRC = join(ROOT, 'src');

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}
const ALL = files(SRC);
const read = (path: string) => readFileSync(path, 'utf8');
const rel = (path: string) => relative(ROOT, path).replaceAll('\\', '/');

function resolve(spec: string): string | null {
  const base = join(SRC, spec.slice(2));
  for (const c of [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts')])
    if (existsSync(c)) return c;
  return null;
}

/** The text of `export (async) function name` up to the next top-level export. */
function exportedBody(text: string, name: string): string | null {
  const m = new RegExp(`export (?:async )?function ${name}\\b`).exec(text);
  if (!m) return null;
  const rest = text.slice(m.index + m[0].length);
  const next = /\nexport /.exec(rest);
  return next ? rest.slice(0, next.index) : rest;
}

/** A function body plus the module-local helpers it calls (one level), where checks often live. */
function withLocalHelpers(moduleText: string, body: string): string {
  const helpers = [...body.matchAll(/\b([a-z][A-Za-z0-9]*)\(/g)].map((m) => m[1]);
  const extra = [...new Set(helpers)].flatMap((h) => {
    const m = new RegExp(`(?:^|\\n)(?:export )?(?:async )?function ${h}\\b[\\s\\S]*?\\n}\\n`).exec(
      moduleText,
    );
    return m ? [m[0]] : [];
  });
  return [body, ...extra].join('\n');
}

const ORIGIN = /assertSameOrigin|originOk|sameOrigin\(/;
const SESSION = /requireSuperadmin|requireVisitor|currentAdmin|currentVisitor|readSession/;

/**
 * Actions a signed-out person must be able to run (they create the session
 * or start a reset). They still check the Origin; the backend rate limits them.
 */
const PRE_SESSION = new Set([
  'login',
  'signup',
  'resendVerification',
  'verifyEmail',
  'forgotPassword',
  'resetPassword',
  'logout',
  'adminLogin',
  // The MFA steps hold a short-lived pending-MFA cookie, not a session yet.
  'adminVerify',
  'adminEnrol',
  // Logging out clears the cookies even when the session has already ended.
  'adminLogout',
]);

type Action = { file: string; name: string; text: string };

/** Every exported function of every 'use server' file, with the code it really runs. */
function serverActions(): Action[] {
  return ALL.filter((f) => read(f).startsWith("'use server'")).flatMap((file) => {
    const text = read(file);
    const imports = new Map<string, string>();
    // `import * as forms from '@/server/…'`, called as forms.login(…).
    const namespaces = new Map<string, string>();
    for (const m of text.matchAll(/import \* as (\w+) from '(@\/server\/[^']+)'/g)) {
      const mod = resolve(m[2] ?? '');
      if (mod) namespaces.set(m[1] ?? '', mod);
    }
    for (const m of text.matchAll(/import \{([^}]*)\} from '(@\/server\/[^']+)'/g)) {
      const mod = resolve(m[2] ?? '');
      if (!mod) continue;
      for (const raw of (m[1] ?? '').split(',')) {
        const name = raw.trim().split(' as ')[0] ?? '';
        if (name && !name.startsWith('type ')) imports.set(name, mod);
      }
    }
    return [...text.matchAll(/export async function (\w+)/g)].map((m) => {
      const name = m[1] ?? '';
      const own = exportedBody(text, name) ?? '';
      const called = [...imports].flatMap(([imported, mod]) => {
        if (!new RegExp(`\\b${imported}\\(`).test(own)) return [];
        const modText = read(mod);
        const body = exportedBody(modText, imported);
        return body ? [withLocalHelpers(modText, body)] : [];
      });
      const viaNamespace = [...namespaces].flatMap(([ns, mod]) =>
        [...own.matchAll(new RegExp(`\\b${ns}\\.(\\w+)\\(`, 'g'))].flatMap((c) => {
          const modText = read(mod);
          const body = exportedBody(modText, c[1] ?? '');
          return body ? [withLocalHelpers(modText, body)] : [];
        }),
      );
      return { file: rel(file), name, text: [own, ...called, ...viaNamespace].join('\n') };
    });
  });
}

describe('Server Actions', () => {
  const actions = serverActions();

  it('finds the actions (so an empty scan cannot pass)', () => {
    expect(actions.length).toBeGreaterThan(40);
  });

  it('check the Origin before anything else changes', () => {
    const missing = actions.filter((a) => !ORIGIN.test(a.text)).map((a) => `${a.file} ${a.name}`);
    expect(missing).toEqual([]);
  });

  it('check the session and role on the server, except the few that create a session', () => {
    const missing = actions
      .filter((a) => !PRE_SESSION.has(a.name.replace(/Action$/, '')) && !SESSION.test(a.text))
      .map((a) => `${a.file} ${a.name}`);
    expect(missing).toEqual([]);
  });
});

describe('Route Handlers', () => {
  const routes = ALL.filter((f) => /[\\/]route\.ts$/.test(f) && f.includes(`${'app'}`));
  /** Each handler and why it may skip a check. */
  const RULES: Record<string, { session: boolean; origin: boolean; why?: string }> = {
    'src/app/api/session/route.ts': { session: true, origin: false, why: 'GET, reads only' },
    'src/app/payments/return/route.ts': {
      session: true,
      origin: false,
      why: 'GET from the provider',
    },
    'src/app/mock-checkout/[paymentId]/complete/route.ts': {
      session: false,
      origin: true,
      why: 'mock provider page; 404 outside mock mode',
    },
    'src/app/mock-media/[id]/route.ts': {
      session: false,
      origin: false,
      why: 'public images, mock only',
    },
    'src/app/admin/media/upload/route.ts': { session: true, origin: true },
    'src/app/admin/auth/refresh/route.ts': {
      session: true,
      origin: false,
      why: 'GET redirect, own cookie',
    },
    'src/app/auth/refresh/route.ts': {
      session: true,
      origin: false,
      why: 'GET redirect, own cookie',
    },
  };

  it('are all known, so a new one gets reviewed', () => {
    expect(routes.map(rel).sort()).toEqual(Object.keys(RULES).sort());
  });

  it.each(Object.entries(RULES))('%s keeps its checks', (file, rule) => {
    const text = read(join(ROOT, file));
    if (rule.session) {
      expect(text).toMatch(
        /requireSuperadmin|requireVisitor|authenticateSuperadmin|sessionSummary|handleRefresh/,
      );
    }
    if (rule.origin) expect(text).toMatch(/assertSameOrigin|csrf|Origin/i);
    // Handlers that change something are POST only.
    if (!rule.origin)
      expect(text).not.toMatch(/export (async )?function (POST|PUT|PATCH|DELETE)\b/);
  });
});

describe('client code', () => {
  const clientFiles = ALL.filter((f) => read(f).startsWith("'use client'"));

  it('never imports the backend client, session code or secrets', () => {
    // `import type` is erased at build time, so only value imports count.
    const bad = clientFiles.filter((f) =>
      /^import (?!type )[^;]*from '(@\/server\/[^']*|server-only)'|serverEnv\(/m.test(read(f)),
    );
    expect(bad.map(rel)).toEqual([]);
  });

  it('never stores anything in localStorage or sessionStorage', () => {
    const bad = ALL.filter((f) => /\b(localStorage|sessionStorage)\b/.test(read(f)));
    expect(bad.map(rel)).toEqual([]);
  });

  it('never uses dangerouslySetInnerHTML', () => {
    const bad = ALL.filter((f) => read(f).includes('dangerouslySetInnerHTML'));
    expect(bad.map(rel)).toEqual([]);
  });

  it('only reads public, non-secret NEXT_PUBLIC_ variables', () => {
    const names = new Set(
      ALL.flatMap((f) => [...read(f).matchAll(/NEXT_PUBLIC_([A-Z_]+)/g)].map((m) => m[1])),
    );
    names.delete(undefined);
    for (const name of names) expect(name).not.toMatch(/SECRET|KEY|TOKEN|PASSWORD|BFF/);
    expect([...names].sort()).toEqual(['MAP_TILE_URL', 'SITE_URL']);
  });
});

describe('route params', () => {
  it('admin detail pages validate the id before calling the backend', () => {
    const pages = ALL.filter((f) => /admin[\\/]\(panel\)[\\/].*\[id\][\\/]page\.tsx$/.test(f));
    expect(pages.length).toBeGreaterThan(8);
    const bad = pages.filter((f) => !(/uuid/i.test(read(f)) && /safeParse/.test(read(f))));
    expect(bad.map(rel)).toEqual([]);
  });
});

describe('server-only modules', () => {
  it('start with server-only: the API client, sessions and admin data', () => {
    const must = ALL.filter((f) =>
      /src[\\/]server[\\/](api|session|admin|booking|auth|public)[\\/]/.test(f),
    ).filter(
      (f) =>
        // Pure helpers with no secrets, also used by tests and Proxy:
        // cookie names (Proxy checks one is present), id, TOTP and hash maths, the photo list.
        !/[\\/](session[\\/]names|mock[\\/](ids|totp|password|photos))\.ts$/.test(f),
    );
    const bad = must.filter((f) => !read(f).includes("import 'server-only'"));
    expect(bad.map(rel)).toEqual([]);
  });
});

describe('.env.example', () => {
  it('holds no account, password, secret or key values (they go in .env.local only)', () => {
    const filled = read(join(ROOT, '.env.example'))
      .split('\n')
      .filter((line) =>
        /^[A-Z_]*(EMAIL|PASSWORD|SECRET|KEY|TOKEN|FIXED_CODE)[A-Z_]*=\S/.test(line),
      );
    expect(filled).toEqual([]);
  });
});
