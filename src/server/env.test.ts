import { describe, expect, it } from 'vitest';
import { parseServerEnv } from './env';

const secret = 'x'.repeat(32);
const base = { NEXT_PUBLIC_SITE_URL: 'https://himalayanstoriestrek.example' };

describe('parseServerEnv', () => {
  it('refuses to start in mock mode in production', () => {
    expect(() =>
      parseServerEnv({ ...base, NODE_ENV: 'production', API_MODE: 'mock', CSRF_SECRET: secret }),
    ).toThrow(/refuses to start in mock mode/);
  });

  it('refuses a production build with no API_MODE at all', () => {
    expect(() => parseServerEnv({ ...base, NODE_ENV: 'production', CSRF_SECRET: secret })).toThrow(
      /API_MODE/,
    );
  });

  it('allows mock mode in production only with ALLOW_MOCK_API=true (local builds, e2e)', () => {
    const env = parseServerEnv({
      ...base,
      NODE_ENV: 'production',
      API_MODE: 'mock',
      ALLOW_MOCK_API: 'true',
      CSRF_SECRET: secret,
    });
    expect(env.apiMode).toBe('mock');
    expect(env.isProduction).toBe(true);
  });

  it('defaults to mock mode in development', () => {
    expect(parseServerEnv({ ...base, NODE_ENV: 'development' }).apiMode).toBe('mock');
  });

  it('needs BACKEND_URL and a long BFF_API_KEY in http mode', () => {
    const http = { ...base, NODE_ENV: 'production', API_MODE: 'http', CSRF_SECRET: secret };
    expect(() => parseServerEnv({ ...http, BFF_API_KEY: 'k'.repeat(32) })).toThrow(/BACKEND_URL/);
    expect(() =>
      parseServerEnv({ ...http, BACKEND_URL: 'https://api.internal', BFF_API_KEY: 'short' }),
    ).toThrow(/BFF_API_KEY/);
    const env = parseServerEnv({
      ...http,
      BACKEND_URL: 'https://api.internal/',
      BFF_API_KEY: 'k'.repeat(32),
      PAYMENT_CHECKOUT_HOSTS: 'pay.example.com',
      MEDIA_URL: 'https://photos.example.com/m',
    });
    expect(env.backendUrl).toBe('https://api.internal');
  });

  it('needs the address of the photos in http mode', () => {
    const http = {
      ...base,
      NODE_ENV: 'production',
      API_MODE: 'http',
      CSRF_SECRET: secret,
      BACKEND_URL: 'https://api.internal',
      BFF_API_KEY: 'k'.repeat(32),
      PAYMENT_CHECKOUT_HOSTS: 'pay.example.com',
    };
    expect(() => parseServerEnv(http)).toThrow(/MEDIA_URL is required/);
    expect(() => parseServerEnv({ ...http, MEDIA_URL: 'photos.example.com' })).toThrow(/MEDIA_URL/);
    expect(() =>
      parseServerEnv({ ...http, MEDIA_URL: 'https://photos.example.com/m' }),
    ).not.toThrow();
    expect(() => parseServerEnv({ ...base, NODE_ENV: 'development' })).not.toThrow();
  });

  it('needs the payment checkout hosts in http mode, as plain host names', () => {
    const http = {
      ...base,
      NODE_ENV: 'production',
      API_MODE: 'http',
      CSRF_SECRET: secret,
      BACKEND_URL: 'https://api.internal',
      BFF_API_KEY: 'k'.repeat(32),
      MEDIA_URL: 'https://photos.example.com/m',
    };
    expect(() => parseServerEnv(http)).toThrow(/PAYMENT_CHECKOUT_HOSTS/);
    for (const bad of [
      'https://pay.example.com',
      'pay.example.com/path',
      'localhost',
      '*.example.com',
    ]) {
      expect(() => parseServerEnv({ ...http, PAYMENT_CHECKOUT_HOSTS: bad })).toThrow();
    }
    const env = parseServerEnv({
      ...http,
      PAYMENT_CHECKOUT_HOSTS: ' Pay.Example.com , checkout.example.org ',
    });
    expect(env.paymentCheckoutHosts).toEqual(['pay.example.com', 'checkout.example.org']);
    expect(parseServerEnv({ ...base, NODE_ENV: 'development' }).paymentCheckoutHosts).toEqual([]);
  });

  it('reads extra mock visitors as a comma list', () => {
    const env = parseServerEnv({
      ...base,
      MOCK_VISITOR_EMAIL: 'v@e2e.test',
      MOCK_VISITOR_PASSWORD: 'pw',
      MOCK_VISITOR_EXTRA_EMAILS: 'A@e2e.test, b@e2e.test',
    });
    expect(env.mock.visitor?.extraEmails).toEqual(['a@e2e.test', 'b@e2e.test']);
  });

  it('needs CSRF_SECRET of 32+ characters in production', () => {
    const prod = { ...base, NODE_ENV: 'production', API_MODE: 'mock', ALLOW_MOCK_API: 'true' };
    expect(() => parseServerEnv(prod)).toThrow(/CSRF_SECRET/);
    expect(() => parseServerEnv({ ...prod, CSRF_SECRET: 'short' })).toThrow(/CSRF_SECRET/);
  });

  it('makes a random CSRF secret in development', () => {
    const a = parseServerEnv({ ...base, NODE_ENV: 'development' });
    const b = parseServerEnv({ ...base, NODE_ENV: 'development' });
    expect(a.csrfSecret.length).toBeGreaterThanOrEqual(32);
    expect(a.csrfSecret).not.toBe(b.csrfSecret);
  });

  it('hides the superadmin login link unless SHOW_ADMIN_LOGIN_LINK=true', () => {
    expect(parseServerEnv({ ...base }).showAdminLoginLink).toBe(false);
    expect(parseServerEnv({ ...base, SHOW_ADMIN_LOGIN_LINK: 'true' }).showAdminLoginLink).toBe(
      true,
    );
  });

  it('reads mock credentials only when all parts are given', () => {
    const env = parseServerEnv({
      ...base,
      MOCK_VISITOR_EMAIL: 'Visitor@Example.test',
      MOCK_VISITOR_PASSWORD: 'correct horse battery',
      MOCK_ADMIN_EMAIL: 'owner@example.test',
      MOCK_ADMIN_PASSWORD: 'another long password',
      MOCK_ADMIN_TOTP_SECRET: 'JBSWY3DPEHPK3PXP',
    });
    expect(env.mock.visitor).toEqual({
      email: 'visitor@example.test',
      password: 'correct horse battery',
      extraEmails: [],
    });
    expect(env.mock.admin?.totpSecret).toBe('JBSWY3DPEHPK3PXP');
    expect(env.mock.admin?.mfaEnrolled).toBe(true);
    expect(
      parseServerEnv({ ...base, MOCK_VISITOR_EMAIL: 'a@b.test' }).mock.visitor,
    ).toBeUndefined();
  });

  it('reads extra and not-yet-enrolled mock admins as comma lists', () => {
    const env = parseServerEnv({
      ...base,
      MOCK_ADMIN_EMAIL: 'owner@example.test',
      MOCK_ADMIN_PASSWORD: 'another long password',
      MOCK_ADMIN_TOTP_SECRET: 'JBSWY3DPEHPK3PXP',
      MOCK_ADMIN_EXTRA_EMAILS: 'A1@example.test, a2@example.test',
      MOCK_ADMIN_ENROL_EMAILS: 'new@example.test',
    });
    expect(env.mock.admin?.extraEmails).toEqual(['a1@example.test', 'a2@example.test']);
    expect(env.mock.admin?.enrolEmails).toEqual(['new@example.test']);
    expect(() => parseServerEnv({ ...base, MOCK_ADMIN_ENROL_EMAILS: 'not an email' })).toThrow(
      /MOCK_ADMIN_ENROL_EMAILS/,
    );
  });

  it('allows a fixed mock MFA code only in development with the mock backend', () => {
    const admin = {
      MOCK_ADMIN_EMAIL: 'owner@example.test',
      MOCK_ADMIN_PASSWORD: 'a password',
      MOCK_ADMIN_TOTP_SECRET: 'GEZDGNBVGY3TQOJQ',
      MOCK_ADMIN_FIXED_CODE: '123456',
    };
    expect(
      parseServerEnv({ ...base, ...admin, NODE_ENV: 'development' }).mock.admin?.fixedCode,
    ).toBe('123456');
    const prod = {
      ...base,
      ...admin,
      NODE_ENV: 'production',
      API_MODE: 'mock',
      ALLOW_MOCK_API: 'true',
      CSRF_SECRET: secret,
    };
    expect(() => parseServerEnv(prod)).toThrow(/MOCK_ADMIN_FIXED_CODE/);
    expect(() =>
      parseServerEnv({
        ...base,
        ...admin,
        NODE_ENV: 'development',
        API_MODE: 'http',
        BACKEND_URL: 'http://localhost:8000',
        BFF_API_KEY: 'k'.repeat(40),
      }),
    ).toThrow(/MOCK_ADMIN_FIXED_CODE/);
    expect(() =>
      parseServerEnv({
        ...base,
        ...admin,
        NODE_ENV: 'development',
        MOCK_ADMIN_FIXED_CODE: '12345',
      }),
    ).toThrow();
  });

  it('rejects a TOTP secret that is not base32', () => {
    expect(() =>
      parseServerEnv({
        ...base,
        MOCK_ADMIN_EMAIL: 'owner@example.test',
        MOCK_ADMIN_PASSWORD: 'another long password',
        MOCK_ADMIN_TOTP_SECRET: 'not base32!',
      }),
    ).toThrow(/MOCK_ADMIN_TOTP_SECRET/);
  });
});
