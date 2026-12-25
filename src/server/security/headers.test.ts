import { YOUTUBE_EMBED_ORIGIN, youtubeEmbedUrl } from '@/lib/youtube';
import { describe, expect, it } from 'vitest';
import {
  buildCsp,
  checkoutSources,
  imageSource,
  isDynamicArea,
  proxyDecision,
  staticHeaders,
} from './headers';

const directives = (csp: string) =>
  Object.fromEntries(
    csp
      .split(';')
      .map((d) => d.trim())
      .filter(Boolean)
      .map((d) => {
        const [name, ...values] = d.split(/\s+/);
        return [name, values];
      }),
  ) as Record<string, string[]>;

const tiles = 'https://tile.openstreetmap.org';

describe('buildCsp', () => {
  it('uses the nonce and strict-dynamic, with no unsafe-inline scripts', () => {
    const d = directives(
      buildCsp({ nonce: 'abc123', isDev: false, imgSources: [tiles], upgrade: true }),
    );
    expect(d['script-src']).toEqual(["'self'", "'nonce-abc123'", "'strict-dynamic'"]);
    expect(d['default-src']).toEqual(["'self'"]);
    expect(d['frame-ancestors']).toEqual(["'none'"]);
    expect(d['object-src']).toEqual(["'none'"]);
    expect(d['base-uri']).toEqual(["'self'"]);
    expect(d['form-action']).toEqual(["'self'"]);
    expect(d['img-src']).toEqual(["'self'", 'data:', 'blob:', tiles]);
    expect(d).toHaveProperty('upgrade-insecure-requests');
  });

  it('falls back to inline scripts on static pages, which cannot carry a nonce', () => {
    const d = directives(buildCsp({ isDev: false, imgSources: [tiles], upgrade: false }));
    expect(d['script-src']).toEqual(["'self'", "'unsafe-inline'"]);
    expect(d['frame-ancestors']).toEqual(["'none'"]);
    expect(d).not.toHaveProperty('upgrade-insecure-requests');
  });

  it("adds 'unsafe-eval' in development only", () => {
    expect(buildCsp({ nonce: 'n', isDev: true, imgSources: [], upgrade: false })).toContain(
      "'unsafe-eval'",
    );
    expect(buildCsp({ nonce: 'n', isDev: false, imgSources: [], upgrade: false })).not.toContain(
      'unsafe-eval',
    );
  });
});

describe('imageSource', () => {
  it('turns a tile URL template into a CSP source', () => {
    expect(imageSource('https://tile.openstreetmap.org/{z}/{x}/{y}.png')).toBe(tiles);
    expect(imageSource('https://{s}.tile.example.org/{z}/{x}/{y}.png')).toBe(
      'https://*.tile.example.org',
    );
    expect(imageSource('not a url')).toBeNull();
    expect(imageSource("https://x.org/{z}/{x}/{y}.png; script-src 'unsafe-inline'")).toBe(
      'https://x.org',
    );
  });
});

describe('staticHeaders', () => {
  const asMap = (isProduction: boolean) =>
    new Map(staticHeaders(isProduction).map((h) => [h.key, h.value]));

  it('sets the standard protections everywhere', () => {
    const h = asMap(false);
    expect(h.get('X-Content-Type-Options')).toBe('nosniff');
    expect(h.get('X-Frame-Options')).toBe('DENY');
    expect(h.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(h.get('Permissions-Policy')).toBe(
      'camera=(), microphone=(), geolocation=(), payment=()',
    );
    expect(h.has('Strict-Transport-Security')).toBe(false);
  });

  it('adds HSTS in production', () => {
    expect(asMap(true).get('Strict-Transport-Security')).toBe(
      'max-age=63072000; includeSubDomains',
    );
  });
});

describe('isDynamicArea', () => {
  it('covers the signed-in and auth areas only', () => {
    for (const p of [
      '/admin',
      '/admin/packages',
      '/account',
      '/account/bookings/HST-ABC234',
      '/booking/x',
      '/login',
      '/signup',
      '/forgot-password',
      '/reset-password',
      '/verify-email',
    ]) {
      expect(isDynamicArea(p), p).toBe(true);
    }
    for (const p of [
      '/',
      '/destinations',
      '/packages/x',
      '/bookings',
      '/administrator',
      '/loginx',
    ]) {
      expect(isDynamicArea(p), p).toBe(false);
    }
  });
});

describe('proxyDecision', () => {
  const none = { visitor: false, admin: false };

  it('sends /admin without admin cookies to the admin login, keeping the path', () => {
    expect(proxyDecision('/admin/packages', '?page=2', none).redirect).toBe(
      '/admin/login?returnTo=%2Fadmin%2Fpackages%3Fpage%3D2',
    );
    expect(proxyDecision('/admin', '', { visitor: true, admin: false }).redirect).toBe(
      '/admin/login?returnTo=%2Fadmin',
    );
  });

  it('lets the admin login and refresh through, and anyone with admin cookies (checked later)', () => {
    expect(proxyDecision('/admin/login', '', none).redirect).toBeUndefined();
    expect(proxyDecision('/admin/login/verify', '', none).redirect).toBeUndefined();
    expect(proxyDecision('/admin/auth/refresh', '', none).redirect).toBeUndefined();
    expect(
      proxyDecision('/admin/packages', '', { visitor: false, admin: true }).redirect,
    ).toBeUndefined();
  });

  it('sends /account and /booking without visitor cookies to login', () => {
    expect(proxyDecision('/account', '', none).redirect).toBe('/login?returnTo=%2Faccount');
    expect(proxyDecision('/booking/ebc', '', { visitor: false, admin: true }).redirect).toBe(
      '/login?returnTo=%2Fbooking%2Febc',
    );
    expect(proxyDecision('/account', '', { visitor: true, admin: false }).redirect).toBeUndefined();
  });

  it('marks /admin as private and leaves public pages alone', () => {
    expect(proxyDecision('/admin/login', '', none)).toMatchObject({ admin: true, dynamic: true });
    expect(proxyDecision('/destinations', '', none)).toEqual({
      admin: false,
      dynamic: false,
      noReferrer: false,
      checkout: false,
    });
  });

  it('sends no Referer from the pages whose links carry a token', () => {
    expect(proxyDecision('/verify-email', '', none).noReferrer).toBe(true);
    expect(proxyDecision('/reset-password', '', none).noReferrer).toBe(true);
    expect(proxyDecision('/login', '', none).noReferrer).toBe(false);
  });
});

describe('payment checkout in the CSP', () => {
  it('lets booking pages post on to the checkout hosts, and nothing else', () => {
    const hosts = checkoutSources(
      ' Pay.Example.com,checkout.wallet.example.np , bad host,javascript:x,',
    );
    expect(hosts).toEqual(['https://pay.example.com', 'https://checkout.wallet.example.np']);
    const d = directives(
      buildCsp({ nonce: 'n', isDev: false, imgSources: [], upgrade: true, formSources: hosts }),
    );
    expect(d['form-action']).toEqual(["'self'", ...hosts]);
    expect(
      proxyDecision('/booking/langtang-valley-trek/pay', '', { visitor: true, admin: false }),
    ).toMatchObject({ checkout: true, dynamic: true });
    expect(proxyDecision('/account', '', { visitor: true, admin: false })).toMatchObject({
      checkout: false,
    });
  });

  it('renders the return and the test checkout per request', () => {
    expect(isDynamicArea('/payments/return')).toBe(true);
    expect(isDynamicArea('/mock-checkout/abc')).toBe(true);
  });
});

describe('frame-src', () => {
  it('lets in only the no-cookie YouTube player, the host the header videos use', () => {
    const d = directives(buildCsp({ isDev: false, imgSources: [], upgrade: false }));
    expect(d['frame-src']).toEqual([YOUTUBE_EMBED_ORIGIN]);
    expect(youtubeEmbedUrl('gFVL2DdbJgs').startsWith(`${YOUTUBE_EMBED_ORIGIN}/`)).toBe(true);
  });
});
