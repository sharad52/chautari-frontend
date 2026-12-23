import 'server-only';
import { randomBytes } from 'node:crypto';
import { todayInNepal } from '@/lib/dates';
import type { ServerEnv } from '@/server/env';
import type { BackendApi } from '../types';
import { auditGroup, createAudit, type AuditActor } from './audit';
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
  // The audit log is created first so the auth calls can write to it; its own
  // reads are guarded by the admin session check once auth exists.
  let requireAdminFor: (token: string) => unknown = () => {
    throw new Error('audit guard used before auth');
  };
  const audit = createAudit({ now, random, guard: (token) => requireAdminFor(token) });
  const auth = createAuth({ store, now, random, fixedCode, audit: audit.record });
  requireAdminFor = auth.requireAdmin;
  const adminActor = (token: string): AuditActor => {
    const { admin: a } = auth.requireAdmin(token);
    return { type: 'admin', id: a.id, label: a.name };
  };
  const visitorActor = (token: string): AuditActor => ({
    type: 'visitor',
    id: auth.requireVisitor(token).id,
    label: 'Visitor',
  });
  const byAdmin = <T extends object>(group: T, entityType: string): T =>
    auditGroup(group, entityType, { actor: adminActor, record: audit.record });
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

  const checkout = booking.mockCheckout;
  const mockCheckout: typeof checkout = {
    get: (id) => checkout.get(id),
    async complete(paymentId, outcome) {
      const result = await checkout.complete(paymentId, outcome);
      // Stands in for the provider's verified webhook.
      audit.record({
        actor: { type: 'system', id: null, label: 'Payment provider' },
        action: `payment.${outcome}`,
        entityType: 'payment',
        entityId: paymentId,
        outcome: 'success',
      });
      return result;
    },
  };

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
      destinations: withFaults(
        faults,
        'admin.destinations',
        byAdmin(adminApi.destinations, 'destination'),
      ),
      routes: withFaults(faults, 'admin.routes', byAdmin(adminApi.routes, 'route')),
      guides: withFaults(faults, 'admin.guides', byAdmin(adminApi.guides, 'guide')),
      packages: withFaults(faults, 'admin.packages', byAdmin(adminApi.packages, 'package')),
      departures: withFaults(faults, 'admin.departures', byAdmin(adminApi.departures, 'departure')),
      pages: withFaults(faults, 'admin.pages', byAdmin(adminApi.pages, 'page')),
      faqs: withFaults(faults, 'admin.faqs', byAdmin(adminApi.faqs, 'faq')),
      testimonials: withFaults(
        faults,
        'admin.testimonials',
        byAdmin(adminApi.testimonials, 'testimonial'),
      ),
      siteSettings: withFaults(
        faults,
        'admin.siteSettings',
        byAdmin(adminApi.siteSettings, 'site_settings'),
      ),
      homepage: withFaults(faults, 'admin.homepage', byAdmin(adminApi.homepage, 'homepage')),
      media: withFaults(faults, 'admin.media', byAdmin(media.api, 'media')),
    },
    bookings: withFaults(
      faults,
      'bookings',
      auditGroup(booking.bookings, 'booking', { actor: visitorActor, record: audit.record }),
    ),
    payments: withFaults(faults, 'payments', booking.payments),
    sales: {
      bookings: withFaults(faults, 'sales.bookings', byAdmin(booking.sales.bookings, 'booking')),
      payments: withFaults(faults, 'sales.payments', booking.sales.payments),
      visitors: withFaults(faults, 'sales.visitors', byAdmin(booking.sales.visitors, 'visitor')),
    },
    audit: withFaults(faults, 'audit', audit.api),
    mockFiles: media.files,
    mockCheckout,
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
