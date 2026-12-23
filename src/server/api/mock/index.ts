import 'server-only';
import { randomBytes } from 'node:crypto';
import { todayInNepal } from '@/lib/dates';
import type { ServerEnv } from '@/server/env';
import type { BackendApi } from '../types';
import { createAuth } from './auth';
import { createMockBookings, emptySalesState } from './bookings';
import { createContent } from './content';
import { parseFaults, withFaults } from './faults';
import { newUuid, seedId, type Random } from './ids';
import { createMockMedia } from './media';
import { hashPassword } from './password';
import { createPublicApi } from './public';
import { createSeed } from './seed';
import type { AuthStore, ContentState } from './store';

export interface MockOptions {
  /** Mock credentials and faults, from server env (never from source). */
  env: ServerEnv['mock'];
  now?: () => Date;
  /** 'YYYY-MM-DD' in Nepal time. */
  today?: () => string;
  random?: Random;
}

/**
 * The backend, in memory, for development and tests. Same interface and
 * rules as chautari-backend (validation, versions, publishing, sessions,
 * rate limits), but nothing is persisted and nothing is sent anywhere.
 */
export function createMockApi(options: MockOptions): BackendApi {
  const now = options.now ?? (() => new Date());
  const today = options.today ?? (() => todayInNepal(now()));
  const random = options.random ?? randomBytes;
  const at = now().toISOString();
  const seed = createSeed(at, today());

  const state: ContentState = {
    siteSettings: seed.siteSettings,
    homepage: seed.homepage,
    media: new Map(seed.media.map((m) => [m.id, m])),
    departures: new Map(seed.departures.map((d) => [d.id, d])),
  };
  const content = createContent({ state, now, today, newId: () => newUuid(random) });
  const { collections } = content;
  seed.routes.forEach((r) => collections.routes.insert(r));
  seed.destinations.forEach((d) => collections.destinations.insert(d));
  seed.guides.forEach((g) => collections.guides.insert(g));
  seed.packages.forEach((p) => collections.packages.insert(p));

  const store: AuthStore = {
    visitors: new Map(),
    admins: new Map(),
    sessions: new Map(),
    access: new Map(),
    refresh: new Map(),
    challenges: new Map(),
    emailTokens: new Map(),
    failures: new Map(),
    outbox: [],
  };
  const { visitor, admin } = options.env;
  if (visitor) {
    const passwordHash = hashPassword(visitor.password);
    const addVisitor = (key: string, email: string, fullName: string) => {
      const id = seedId(key);
      store.visitors.set(id, {
        id,
        email: email.toLowerCase(),
        fullName,
        phone: '+9779800000001',
        country: 'NP',
        emailVerifiedAt: at,
        status: 'active',
        createdAt: at,
        lastLoginAt: null,
        passwordHash,
      });
    };
    addVisitor('visitor-mock', visitor.email, 'Mock Visitor');
    for (const email of visitor.extraEmails ?? []) {
      addVisitor(`visitor-${email}`, email, 'Mock Traveller');
    }
  }
  if (admin) {
    const passwordHash = hashPassword(admin.password);
    const addAdmin = (key: string, email: string, name: string, enrolled: boolean) => {
      const id = seedId(key);
      store.admins.set(id, {
        id,
        email: email.toLowerCase(),
        name,
        passwordHash,
        status: 'active',
        createdAt: at,
        lastLoginAt: null,
        mfaEnrolled: enrolled,
        totpSecret: enrolled ? admin.totpSecret : null,
        lastTotpStep: 0,
        recoveryCodeDigests: [],
      });
    };
    addAdmin('admin-owner', admin.email, 'Site owner', admin.mfaEnrolled);
    for (const email of admin.extraEmails ?? [])
      addAdmin(`admin-${email}`, email, 'Site owner', admin.mfaEnrolled);
    for (const email of admin.enrolEmails ?? [])
      addAdmin(`admin-${email}`, email, 'New owner', false);
  }

  const fixedCode = admin?.fixedCode
    ? { adminId: seedId('admin-owner'), code: admin.fixedCode }
    : undefined;
  const auth = createAuth({ store, now, random, fixedCode });
  const booking = createMockBookings({
    sales: emptySalesState(),
    store,
    departures: state.departures,
    livePackage: (id) => {
      const p = collections.packages.find(id);
      if (p?.status !== 'published') return undefined;
      if (collections.destinations.find(p.destinationId)?.status !== 'published') return undefined;
      return {
        id: p.id,
        slug: p.slug,
        title: p.title,
        pricePerPerson: p.pricePerPerson,
        groupSize: p.groupSize,
      };
    },
    now,
    today,
    random,
    requireVisitor: auth.requireVisitor,
    requireAdmin: auth.requireAdmin,
    revokeSessionsOf: auth.revokeSessionsOf,
  });
  const guard = (token: string) => ({ actor: auth.requireAdmin(token).admin.id });
  const adminApi = content.adminApi(guard);
  const faults = parseFaults(options.env.faults);
  const media = createMockMedia({
    state,
    now,
    newId: () => newUuid(random),
    guard,
    users: [
      { type: 'destination', items: () => collections.destinations.values() },
      { type: 'route', items: () => collections.routes.values() },
      { type: 'guide', items: () => collections.guides.values() },
      { type: 'package', items: () => collections.packages.values() },
      { type: 'page', items: () => collections.pages.values() },
      { type: 'testimonial', items: () => collections.testimonials.values() },
      {
        type: 'homepage',
        items: () => state.homepage.map((s) => ({ ...s, id: s.type, title: s.type })),
      },
    ],
  });

  return {
    auth: withFaults(faults, 'auth', auth.visitorAuth),
    adminAuth: withFaults(faults, 'adminAuth', auth.adminAuth),
    // Seats on a lapsed hold go back before any public read counts them.
    public: withFaults(
      faults,
      'public',
      beforeEach(createPublicApi(content, state, today), booking.sweep),
    ),
    admin: {
      destinations: withFaults(faults, 'admin.destinations', adminApi.destinations),
      routes: withFaults(faults, 'admin.routes', adminApi.routes),
      guides: withFaults(faults, 'admin.guides', adminApi.guides),
      packages: withFaults(faults, 'admin.packages', adminApi.packages),
      departures: withFaults(faults, 'admin.departures', adminApi.departures),
      pages: withFaults(faults, 'admin.pages', adminApi.pages),
      faqs: withFaults(faults, 'admin.faqs', adminApi.faqs),
      testimonials: withFaults(faults, 'admin.testimonials', adminApi.testimonials),
      siteSettings: withFaults(faults, 'admin.siteSettings', adminApi.siteSettings),
      homepage: withFaults(faults, 'admin.homepage', adminApi.homepage),
      media: withFaults(faults, 'admin.media', media.api),
    },
    bookings: withFaults(faults, 'bookings', booking.bookings),
    payments: withFaults(faults, 'payments', booking.payments),
    sales: {
      bookings: withFaults(faults, 'sales.bookings', booking.sales.bookings),
      payments: withFaults(faults, 'sales.payments', booking.sales.payments),
      visitors: withFaults(faults, 'sales.visitors', booking.sales.visitors),
    },
    mockFiles: media.files,
    mockCheckout: booking.mockCheckout,
  };
}

/** Wraps every method of `group` so `first` runs before it. */
function beforeEach<T extends object>(group: T, first: () => void): T {
  const wrapped: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(group)) {
    wrapped[key] =
      typeof value === 'function'
        ? (...args: unknown[]) => {
            first();
            return (value as (...a: unknown[]) => unknown)(...args);
          }
        : value;
  }
  return wrapped as T;
}
