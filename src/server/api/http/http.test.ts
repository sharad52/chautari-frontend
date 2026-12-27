import { describe, expect, it } from 'vitest';
import { BackendError, isBackendError } from '../errors';
import { createHttpApi } from '.';

const baseUrl = 'https://backend.internal/api/v1';
const bffKey = 'k'.repeat(40);
const id = '0a7c3b1e-5d2f-4c8a-9b6e-1f2d3c4b5a69';

interface Call {
  url: string;
  init: RequestInit;
}

function fakeFetch(respond: (call: Call) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const fetchImpl = async (input: string | URL | Request, init: RequestInit = {}) => {
    const call = { url: String(input), init };
    calls.push(call);
    return respond(call);
  };
  return { calls, fetchImpl };
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });
const problem = (status: number, extra: Record<string, unknown>) =>
  new Response(
    JSON.stringify({ type: 'about:blank', title: 't', status, requestId: 'req-1', ...extra }),
    { status, headers: { 'content-type': 'application/problem+json' } },
  );

const visitor = {
  id,
  email: 'asha@example.test',
  fullName: 'Asha Gurung',
  phone: '+9779812345678',
  country: 'NP',
  emailVerifiedAt: null,
  status: 'active',
  createdAt: '2026-12-01T10:00:00Z',
};
const guide = {
  id,
  slug: 'pasang-sherpa',
  name: 'Pasang Sherpa',
  photo: null,
  bio: '',
  languages: ['en'],
  yearsExperience: 12,
  destinationIds: [],
  availability: 'available',
  availabilityNote: '',
};
const guidePage = { page: 1, pageSize: 20, total: 1, totalPages: 1, items: [guide] };

function header(call: Call | undefined, name: string) {
  return new Headers(call?.init.headers).get(name);
}

describe('http BackendApi', () => {
  it('sends the BFF key, bearer token, client IP and request id', async () => {
    const { calls, fetchImpl } = fakeFetch(() => json(200, visitor));
    const api = createHttpApi({ baseUrl, bffKey, fetchImpl });
    const me = await api.auth.me('tok-123', { clientIp: '203.0.113.9', requestId: 'r-1' });
    expect(me.email).toBe('asha@example.test');
    expect(calls[0]?.url).toBe(`${baseUrl}/auth/me`);
    expect(header(calls[0], 'x-bff-key')).toBe(bffKey);
    expect(header(calls[0], 'authorization')).toBe('Bearer tok-123');
    expect(header(calls[0], 'x-client-ip')).toBe('203.0.113.9');
    expect(header(calls[0], 'x-request-id')).toBe('r-1');
    expect(calls[0]?.init.cache).toBe('no-store');
  });

  it('posts JSON bodies', async () => {
    const challenge = {
      mfaToken: 'm'.repeat(43),
      expiresAt: '2026-12-22T10:05:00Z',
      enrolmentRequired: false,
    };
    const { calls, fetchImpl } = fakeFetch(() => json(200, challenge));
    const api = createHttpApi({ baseUrl, bffKey, fetchImpl });
    await api.adminAuth.login({ email: 'o@x.test', password: 'pw' });
    expect(calls[0]?.init.method).toBe('POST');
    expect(header(calls[0], 'content-type')).toBe('application/json');
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({ email: 'o@x.test', password: 'pw' });
    expect(header(calls[0], 'authorization')).toBeNull();
  });

  it('builds query strings and skips empty values', async () => {
    const { calls, fetchImpl } = fakeFetch(() => json(200, guidePage));
    const api = createHttpApi({ baseUrl, bffKey, fetchImpl });
    await api.public.listGuides({ page: 2, q: 'sherpa', language: undefined });
    expect(calls[0]?.url).toBe(`${baseUrl}/public/guides?page=2&q=sherpa`);
  });

  it('returns null for a public item that does not exist', async () => {
    const { fetchImpl } = fakeFetch(() => problem(404, { code: 'not_found' }));
    const api = createHttpApi({ baseUrl, bffKey, fetchImpl });
    await expect(api.public.getGuide('nobody-here')).resolves.toBeNull();
  });

  it('turns problem+json into BackendError with its code, fields and current item', async () => {
    const { fetchImpl } = fakeFetch(() =>
      problem(409, { code: 'version_conflict', current: { version: 4 } }),
    );
    const api = createHttpApi({ baseUrl, bffKey, fetchImpl });
    const err = await api.admin.destinations.remove('t', id).catch((e: unknown) => e);
    expect(isBackendError(err)).toBe(true);
    expect(err).toMatchObject({ status: 409, code: 'version_conflict', current: { version: 4 } });

    const { fetchImpl: f2 } = fakeFetch(() =>
      problem(422, {
        code: 'validation',
        fields: [{ path: 'slug', code: 'invalid', message: 'Bad' }],
      }),
    );
    const err2 = await createHttpApi({ baseUrl, bffKey, fetchImpl: f2 })
      .admin.destinations.create('t', {} as never)
      .catch((e: unknown) => e);
    expect(err2).toMatchObject({ status: 422, code: 'validation', fields: [{ path: 'slug' }] });
  });

  it('reads Retry-After on 429', async () => {
    const { fetchImpl } = fakeFetch(
      () => new Response('', { status: 429, headers: { 'retry-after': '120' } }),
    );
    const api = createHttpApi({ baseUrl, bffKey, fetchImpl });
    const err = await api.auth.login({ email: 'a@b.test', password: 'x' }).catch((e: unknown) => e);
    expect(err).toMatchObject({ status: 429, code: 'rate_limited', retryAfter: 120 });
  });

  it('maps a network failure to 503 and a bad response body to 502', async () => {
    const { fetchImpl } = fakeFetch(() => {
      throw new TypeError('fetch failed');
    });
    const err = await createHttpApi({ baseUrl, bffKey, fetchImpl })
      .public.regions()
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(BackendError);
    expect(err).toMatchObject({ status: 503, code: 'server' });

    const { fetchImpl: f2 } = fakeFetch(() => json(200, [{ nope: true }]));
    const err2 = await createHttpApi({ baseUrl, bffKey, fetchImpl: f2 })
      .public.regions()
      .catch((e: unknown) => e);
    expect(err2).toMatchObject({ status: 502, code: 'server' });
  });

  it('rejects a public guide that carries a licence number', async () => {
    const { fetchImpl } = fakeFetch(() =>
      json(200, { ...guidePage, items: [{ ...guide, licenceNumber: 'L-1' }] }),
    );
    const err = await createHttpApi({ baseUrl, bffKey, fetchImpl })
      .public.listGuides({})
      .catch((e: unknown) => e);
    expect(err).toMatchObject({ status: 502 });
  });

  it('error messages never contain the token or the response body', async () => {
    const { fetchImpl } = fakeFetch(() => json(200, { secret: 'leak-me' }));
    const err = await createHttpApi({ baseUrl, bffKey, fetchImpl })
      .auth.me('tok-secret')
      .catch((e: unknown) => e);
    expect(String((err as Error).message)).not.toMatch(/tok-secret|leak-me/);
  });

  it('calls status actions and delete on the right paths', async () => {
    const { calls, fetchImpl } = fakeFetch(({ init }) =>
      init.method === 'DELETE'
        ? new Response(null, { status: 204 })
        : problem(404, { code: 'not_found' }),
    );
    const api = createHttpApi({ baseUrl, bffKey, fetchImpl });
    await api.admin.destinations.remove('t', id);
    await api.admin.routes.transition('t', id, 'publish', 3).catch(() => undefined);
    expect(calls.map((c) => `${c.init.method} ${c.url}`)).toEqual([
      `DELETE ${baseUrl}/admin/destinations/${id}`,
      `POST ${baseUrl}/admin/routes/${id}/publish`,
    ]);
    // The contract's VersionBody: a stale version gives 409.
    expect(calls[1]?.init.body).toBe(JSON.stringify({ version: 3 }));
  });

  it('sends the FAQ order and media changes to the contract paths', async () => {
    const { calls, fetchImpl } = fakeFetch(() => new Response(null, { status: 204 }));
    const api = createHttpApi({ baseUrl, bffKey, fetchImpl });
    await api.admin.faqs.order('t', { items: [{ id, version: 3 }] });
    await api.admin.media.remove('t', id);
    expect(calls.map((c) => `${c.init.method} ${c.url}`)).toEqual([
      `PUT ${baseUrl}/admin/faqs/order`,
      `DELETE ${baseUrl}/admin/media/${id}`,
    ]);
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({ items: [{ id, version: 3 }] });
  });

  it('calls the departure paths of the contract', async () => {
    const departure = {
      id,
      packageId: id,
      startDate: '2027-04-01',
      seatsTotal: 8,
      seatsHeld: 0,
      seatsBooked: 2,
      seatsLeft: 6,
      status: 'open',
      version: 2,
    };
    const { calls, fetchImpl } = fakeFetch(({ init }) =>
      init.method === 'DELETE'
        ? new Response(null, { status: 204 })
        : json(200, init.method === 'GET' ? [departure] : departure),
    );
    const api = createHttpApi({ baseUrl, bffKey, fetchImpl });
    expect(await api.admin.departures.list('t', id)).toEqual([departure]);
    await api.admin.departures.create('t', id, { startDate: '2027-04-01', seatsTotal: 8 });
    await api.admin.departures.update('t', id, {
      startDate: '2027-04-01',
      seatsTotal: 8,
      status: 'closed',
      version: 2,
    });
    await api.admin.departures.remove('t', id);
    expect(calls.map((c) => `${c.init.method} ${c.url}`)).toEqual([
      `GET ${baseUrl}/admin/packages/${id}/departures`,
      `POST ${baseUrl}/admin/packages/${id}/departures`,
      `PATCH ${baseUrl}/admin/departures/${id}`,
      `DELETE ${baseUrl}/admin/departures/${id}`,
    ]);
  });
});

describe('http bookings and payments', () => {
  const booking = {
    id,
    bookingNumber: 'HST-7K3M9Q',
    packageId: id,
    departureId: id,
    snapshot: {
      packageSlug: 'langtang-valley-trek',
      packageTitle: 'Langtang Valley',
      departureDate: '2027-01-11',
      pricePerPerson: { amount: 6200000, currency: 'NPR' },
    },
    people: 1,
    leadTraveller: {
      fullName: 'Asha Gurung',
      email: 'asha@example.test',
      phone: '+9779812345678',
      country: 'NP',
    },
    total: { amount: 6200000, currency: 'NPR' },
    amountPaid: { amount: 0, currency: 'NPR' },
    status: 'pending_payment',
    holdExpiresAt: '2026-12-22T10:30:00Z',
    cancellationRequest: null,
    payments: [],
    createdAt: '2026-12-22T10:00:00Z',
    updatedAt: '2026-12-22T10:00:00Z',
    version: 1,
  };

  it('sends the Idempotency-Key header and only the quote id and traveller', async () => {
    const { calls, fetchImpl } = fakeFetch(() => json(201, booking));
    const api = createHttpApi({ baseUrl, bffKey, fetchImpl });
    const key = '7f1c2d3e-4b5a-4c6d-8e9f-0a1b2c3d4e5f';
    await api.bookings.create(
      'visitor-token',
      { quoteId: id, leadTraveller: booking.leadTraveller },
      key,
    );
    const call = calls[0];
    expect(call?.url).toBe(`${baseUrl}/bookings`);
    expect(header(call, 'idempotency-key')).toBe(key);
    expect(header(call, 'authorization')).toBe('Bearer visitor-token');
    expect(JSON.parse(String(call?.init.body))).toEqual({
      quoteId: id,
      leadTraveller: booking.leadTraveller,
    });
  });

  it('encodes the booking number in the path and checks the answer', async () => {
    const { calls, fetchImpl } = fakeFetch(() => json(200, { ...booking, total: 'free' }));
    const api = createHttpApi({ baseUrl, bffKey, fetchImpl });
    const e = await api.bookings.getMine('t', 'HST-7K3M9Q/../x').catch((err: unknown) => err);
    expect(calls[0]?.url).toBe(`${baseUrl}/bookings/HST-7K3M9Q%2F..%2Fx`);
    expect(isBackendError(e) && e.status).toBe(502);
  });

  it('sends the payment return with no token: the backend only records it', async () => {
    const { calls, fetchImpl } = fakeFetch(() =>
      json(200, { id, status: 'initiated', amount: { amount: 1, currency: 'NPR' } }),
    );
    const api = createHttpApi({ baseUrl, bffKey, fetchImpl });
    await api.payments.recordReturn(id, { status: 'paid' });
    expect(calls[0]?.url).toBe(`${baseUrl}/payments/${id}/return`);
    expect(header(calls[0], 'authorization')).toBeNull();
  });
});

describe('http admin security and audit calls', () => {
  it('calls the My security and audit endpoints and forwards the browser summary', async () => {
    const entry = {
      id,
      at: '2026-12-22T10:00:00Z',
      actor: { type: 'admin', id, label: 'Site owner' },
      action: 'admin.login',
      requestId: 'r-1',
      outcome: 'failure',
    };
    const { calls, fetchImpl } = fakeFetch((call) => {
      if (call.url.includes('/audit-logs?')) {
        return json(200, { page: 1, pageSize: 20, total: 1, totalPages: 1, items: [entry] });
      }
      if (call.url.endsWith('/sessions')) return json(200, []);
      return new Response(null, { status: 204 });
    });
    const api = createHttpApi({ baseUrl, bffKey, fetchImpl });
    const ctx = { userAgent: 'Firefox on Windows', requestId: 'r-1' };

    await api.adminAuth.changePassword(
      't',
      { currentPassword: 'old one', newPassword: 'a brand new password' },
      ctx,
    );
    await api.adminAuth.listSessions('t', ctx);
    await api.adminAuth.revokeSession('t', id, ctx);
    await api.adminAuth.revokeOtherSessions('t', ctx);
    await api.adminAuth.mfaRotateConfirm('t', { code: '123456' }, ctx);
    const page = await api.audit.list('t', { outcome: 'failure', actorType: 'admin' });

    expect(calls.map((c) => `${c.init.method} ${c.url.replace(baseUrl, '')}`)).toEqual([
      'POST /admin/auth/password',
      'GET /admin/auth/sessions',
      `DELETE /admin/auth/sessions/${id}`,
      'POST /admin/auth/sessions/revoke-others',
      'POST /admin/auth/mfa/rotate/confirm',
      'GET /admin/audit-logs?outcome=failure&actorType=admin',
    ]);
    expect(header(calls[0], 'x-client-user-agent')).toBe('Firefox on Windows');
    expect(page.items[0]?.actor.label).toBe('Site owner');
  });
});

describe('http default request context', () => {
  it('sends the caller context on calls that do not pass one, and survives a failing lookup', async () => {
    const { calls, fetchImpl } = fakeFetch(() => new Response(null, { status: 204 }));
    const withContext = createHttpApi({
      baseUrl,
      bffKey,
      fetchImpl,
      defaultContext: async () => ({
        clientIp: '203.0.113.9',
        userAgent: 'Firefox',
        requestId: 'r-9',
      }),
    });
    await withContext.admin.destinations.remove('t', id);
    expect(header(calls[0], 'x-client-ip')).toBe('203.0.113.9');
    expect(header(calls[0], 'x-client-user-agent')).toBe('Firefox');
    expect(header(calls[0], 'x-request-id')).toBe('r-9');

    const failing = createHttpApi({
      baseUrl,
      bffKey,
      fetchImpl,
      defaultContext: async () => {
        throw new Error('no request scope');
      },
    });
    await failing.admin.destinations.remove('t', id);
    expect(header(calls[1], 'x-client-ip')).toBeNull();
  });

  it('reads public content without the visitor or no-store, so pages can be built in advance', async () => {
    const { calls, fetchImpl } = fakeFetch(() => json(200, guidePage));
    let lookups = 0;
    const api = createHttpApi({
      baseUrl,
      bffKey,
      fetchImpl,
      defaultContext: async () => {
        lookups += 1;
        return { clientIp: '203.0.113.9' };
      },
    });
    await api.public.listGuides({});
    expect(lookups).toBe(0);
    expect(calls[0]?.init).not.toHaveProperty('cache');
    expect(header(calls[0], 'x-client-ip')).toBeNull();
    expect(header(calls[0], 'x-bff-key')).toBe(bffKey);
  });
});
