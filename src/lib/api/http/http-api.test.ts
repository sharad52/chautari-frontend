import { describe, expect, it, vi } from 'vitest';
import { createHttpApi, destinationQueryString } from './index';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const api = (impl: typeof fetch) => createHttpApi({ baseUrl: 'https://api.test/', fetch: impl });

describe('HTTP API', () => {
  it('builds the destinations query string', () => {
    expect(
      destinationQueryString({
        region: 'everest',
        budgetMax: { amount: 150000, currency: 'USD' },
        sort: 'price-asc',
      }),
    ).toBe('?region=everest&budgetMax=150000&currency=USD&sort=price-asc');
    expect(destinationQueryString()).toBe('');
  });

  it('turns a 404 on a detail into null', async () => {
    const f = vi.fn<typeof fetch>().mockResolvedValue(json(404, { code: 'not_found' }));
    expect(await api(f).getDestination('nope')).toBeNull();
    expect(f).toHaveBeenCalledWith('https://api.test/destinations/nope', expect.anything());
  });

  it('maps status codes to ApiError codes', async () => {
    const cases: Array<[number, unknown, string]> = [
      [400, { code: 'validation', fields: { people: 'too many' } }, 'validation'],
      [409, { code: 'sold_out' }, 'sold_out'],
      [409, { code: 'not_enough_seats' }, 'not_enough_seats'],
      [500, { code: 'oops' }, 'server'],
    ];
    for (const [status, body, code] of cases) {
      const f = vi.fn<typeof fetch>().mockResolvedValue(json(status, body));
      await expect(api(f).listRegions()).rejects.toMatchObject({ code });
    }
  });

  it('reports a failed fetch as a network error and a bad body as a server error', async () => {
    await expect(
      api(vi.fn<typeof fetch>().mockRejectedValue(new TypeError('offline'))).listRegions(),
    ).rejects.toMatchObject({ code: 'network' });
    await expect(
      api(vi.fn<typeof fetch>().mockResolvedValue(json(200, [{ id: 1 }]))).listRegions(),
    ).rejects.toMatchObject({ code: 'server' });
  });

  it('looks bookings up with a POST body, never a query string', async () => {
    const f = vi.fn<typeof fetch>().mockResolvedValue(json(404, { code: 'not_found' }));
    await api(f).lookupBooking({ bookingNumber: 'CH-ABCDEF', email: 'a@b.co' });
    const [url, init] = f.mock.calls[0]!;
    expect(url).toBe('https://api.test/bookings/lookup');
    expect(String(url)).not.toContain('@');
    expect(init?.method).toBe('POST');
    expect(init?.body).toContain('a@b.co');
  });
});
