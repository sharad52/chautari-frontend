import 'server-only';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';

/**
 * Server-only settings. Nothing here may become NEXT_PUBLIC_: the backend URL,
 * the BFF key and the CSRF secret must never reach a browser bundle.
 * Read once, at startup (src/instrumentation.ts), so a bad config stops the server.
 */
const emptyToUndefined = (v: unknown) => (v === '' ? undefined : v);
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess(emptyToUndefined, schema.optional());
const flag = z.preprocess(emptyToUndefined, z.enum(['true', 'false']).default('false'));
const base32 = /^[A-Z2-7]{16,64}$/;

/** A comma-separated list of emails, lower-cased. Mock mode only. */
const emailList = z.preprocess(
  (v) =>
    typeof v === 'string' && v.trim() !== '' ? v.split(',').map((e) => e.trim().toLowerCase()) : [],
  z.array(z.email()),
);

/** A comma-separated list of host names, e.g. "pay.example.com,checkout.example.org". */
const hostList = z.preprocess(
  (v) =>
    typeof v === 'string' && v.trim() !== '' ? v.split(',').map((h) => h.trim().toLowerCase()) : [],
  z.array(z.string().regex(/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/)),
);

const schema = z.object({
  NODE_ENV: z.preprocess(emptyToUndefined, z.string().default('development')),
  NEXT_PUBLIC_SITE_URL: z.preprocess(emptyToUndefined, z.url().default('http://localhost:3000')),
  API_MODE: optional(z.enum(['mock', 'http'])),
  ALLOW_MOCK_API: flag,
  BACKEND_URL: optional(z.url({ protocol: /^https?$/ })),
  // The public address of the backend's photo storage. next.config.ts and Proxy read it too.
  MEDIA_URL: optional(z.url({ protocol: /^https?$/ })),
  BFF_API_KEY: optional(z.string().min(32, 'must be at least 32 characters')),
  CSRF_SECRET: optional(z.string().min(32, 'must be at least 32 characters')),
  SHOW_ADMIN_LOGIN_LINK: flag,
  MOCK_VISITOR_EMAIL: optional(z.email()),
  MOCK_VISITOR_PASSWORD: optional(z.string().min(1)),
  MOCK_VISITOR_EXTRA_EMAILS: emailList,
  // The only hosts the browser may be sent to for a hosted checkout (https only).
  PAYMENT_CHECKOUT_HOSTS: hostList,
  MOCK_ADMIN_EMAIL: optional(z.email()),
  MOCK_ADMIN_PASSWORD: optional(z.string().min(1)),
  MOCK_ADMIN_TOTP_SECRET: optional(z.string().regex(base32, 'must be base32 (A-Z, 2-7)')),
  MOCK_ADMIN_MFA_ENROLLED: z.preprocess(
    emptyToUndefined,
    z.enum(['true', 'false']).default('true'),
  ),
  // Development review only: a 6-digit code the mock accepts instead of the app's code.
  MOCK_ADMIN_FIXED_CODE: optional(z.string().regex(/^\d{6}$/, 'must be 6 digits')),
  MOCK_ADMIN_EXTRA_EMAILS: emailList,
  MOCK_ADMIN_ENROL_EMAILS: emailList,
  MOCK_FAULTS: z.preprocess(emptyToUndefined, z.string().max(500).default('')),
});

export interface MockCredentials {
  visitor?: {
    email: string;
    password: string;
    /** More visitors with the same password (separate e2e tests). */
    extraEmails?: string[];
  };
  admin?: {
    email: string;
    password: string;
    totpSecret: string;
    mfaEnrolled: boolean;
    /** Development review only: accepted as a code for the main admin, with no replay check. */
    fixedCode?: string;
    /** More enrolled admins with the same password and secret (separate e2e tests). */
    extraEmails?: string[];
    /** Admins who still have to enrol MFA, with the same password. */
    enrolEmails?: string[];
  };
  /** "operation=status,…", e.g. "public.listDestinations=500". Mock mode only. */
  faults: string;
}

export interface ServerEnv {
  nodeEnv: string;
  isProduction: boolean;
  apiMode: 'mock' | 'http';
  backendUrl?: string;
  bffApiKey?: string;
  csrfSecret: string;
  siteUrl: string;
  showAdminLoginLink: boolean;
  /**
   * Hosts a payment redirect may go to. In mock mode the test checkout is on
   * this site, so its own host is allowed too.
   */
  paymentCheckoutHosts: string[];
  mock: MockCredentials;
}

/** Pure: turns raw variables into settings, or throws listing every problem. */
export function parseServerEnv(raw: Record<string, string | undefined>): ServerEnv {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Invalid server environment:\n${z.prettifyError(parsed.error)}`);
  }
  const e = parsed.data;
  const isProduction = e.NODE_ENV === 'production';
  const problems: string[] = [];

  if (isProduction && !e.API_MODE)
    problems.push('API_MODE must be set in production (mock or http)');
  const apiMode = e.API_MODE ?? 'mock';
  if (isProduction && apiMode === 'mock' && e.ALLOW_MOCK_API !== 'true') {
    problems.push(
      'The server refuses to start in mock mode in production. Set API_MODE=http, or ALLOW_MOCK_API=true for a local build or the e2e tests only.',
    );
  }
  if (apiMode === 'http') {
    if (!e.BACKEND_URL) problems.push('BACKEND_URL is required when API_MODE=http');
    if (!e.BFF_API_KEY) problems.push('BFF_API_KEY is required when API_MODE=http');
    if (!e.MEDIA_URL) problems.push('MEDIA_URL is required when API_MODE=http');
    if (e.PAYMENT_CHECKOUT_HOSTS.length === 0) {
      problems.push('PAYMENT_CHECKOUT_HOSTS is required when API_MODE=http');
    }
  }
  if (isProduction && !e.CSRF_SECRET) problems.push('CSRF_SECRET is required in production');
  if (e.MOCK_ADMIN_FIXED_CODE && (isProduction || apiMode !== 'mock')) {
    problems.push(
      'MOCK_ADMIN_FIXED_CODE skips real two-step login: it works only with `next dev` and the mock backend',
    );
  }
  if (problems.length > 0) {
    throw new Error(`Invalid server environment:\n- ${problems.join('\n- ')}`);
  }

  const visitor =
    e.MOCK_VISITOR_EMAIL && e.MOCK_VISITOR_PASSWORD
      ? {
          email: e.MOCK_VISITOR_EMAIL.toLowerCase(),
          password: e.MOCK_VISITOR_PASSWORD,
          extraEmails: e.MOCK_VISITOR_EXTRA_EMAILS,
        }
      : undefined;
  const admin =
    e.MOCK_ADMIN_EMAIL && e.MOCK_ADMIN_PASSWORD && e.MOCK_ADMIN_TOTP_SECRET
      ? {
          email: e.MOCK_ADMIN_EMAIL.toLowerCase(),
          password: e.MOCK_ADMIN_PASSWORD,
          totpSecret: e.MOCK_ADMIN_TOTP_SECRET,
          mfaEnrolled: e.MOCK_ADMIN_MFA_ENROLLED === 'true',
          fixedCode: e.MOCK_ADMIN_FIXED_CODE,
          extraEmails: e.MOCK_ADMIN_EXTRA_EMAILS,
          enrolEmails: e.MOCK_ADMIN_ENROL_EMAILS,
        }
      : undefined;

  return {
    nodeEnv: e.NODE_ENV,
    isProduction,
    apiMode,
    backendUrl: e.BACKEND_URL?.replace(/\/+$/, ''),
    bffApiKey: e.BFF_API_KEY,
    // Development only: a new secret per process, so tokens die with the server.
    csrfSecret: e.CSRF_SECRET ?? randomBytes(32).toString('base64url'),
    siteUrl: e.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, ''),
    showAdminLoginLink: e.SHOW_ADMIN_LOGIN_LINK === 'true',
    paymentCheckoutHosts: e.PAYMENT_CHECKOUT_HOSTS,
    mock: { visitor, admin, faults: e.MOCK_FAULTS },
  };
}

let cached: ServerEnv | null = null;

/** The settings for this process, read from process.env once. */
export function serverEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}
