import { beforeEach, describe, expect, it } from 'vitest';
import { fromMajor } from '@/lib/money';
import { ApiError } from '../errors';
import { DEMO_BOOKINGS_KEY } from './bookings';
import { createMockApi } from './index';

/** A Map-backed Storage, so tests do not need a browser. */
function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, v),
  };
}

const today = '2026-12-18';
let storage: Storage;
const api = () => createMockApi({ today: () => today, storage: () => storage });

const contact = {
  name: 'Asha Rai',
  email: 'Asha@example.com',
  phone: '+977 9800000000',
  nationality: 'Nepali',
};

beforeEach(() => {
  storage = memoryStorage();
});

describe('mock API: destinations', () => {
  it('lists every destination by popularity with a from-price', async () => {
    const list = await api().listDestinations();
    expect(list.map((d) => d.slug)).toEqual([
      'everest-base-camp',
      'annapurna-base-camp',
      'langtang-valley',
      'gokyo-lakes',
      'manaslu-circuit',
      'upper-mustang',
    ]);
    // Annapurna mixes NPR and USD packages: NPR wins the tie.
    expect(list.find((d) => d.slug === 'annapurna-base-camp')!.fromPrice).toEqual(
      fromMajor(85000, 'NPR'),
    );
  });

  it('filters by region, difficulty, days, text and budget in the same currency', async () => {
    const a = api();
    expect((await a.listDestinations({ region: 'everest' })).map((d) => d.slug)).toEqual([
      'everest-base-camp',
      'gokyo-lakes',
    ]);
    expect((await a.listDestinations({ difficulty: 'strenuous' })).map((d) => d.slug)).toEqual([
      'manaslu-circuit',
    ]);
    expect((await a.listDestinations({ maxDays: 8 })).map((d) => d.slug)).toEqual([
      'annapurna-base-camp',
      'langtang-valley',
    ]);
    expect((await a.listDestinations({ q: 'lo manthang' })).map((d) => d.slug)).toEqual([
      'upper-mustang',
    ]);
    // USD 900 matches the USD 820 Annapurna package only; NPR packages never match a USD budget.
    expect(
      (await a.listDestinations({ budgetMax: fromMajor(900, 'USD') })).map((d) => d.slug),
    ).toEqual(['annapurna-base-camp']);
    expect(await a.listDestinations({ region: 'nowhere' })).toEqual([]);
  });

  it('sorts by price within currency groups (NPR first) and by days', async () => {
    const byPrice = (await api().listDestinations({ sort: 'price-asc' })).map((d) => [
      d.slug,
      d.fromPrice?.currency,
    ]);
    expect(byPrice.slice(0, 3).every(([, c]) => c === 'NPR')).toBe(true);
    expect(byPrice[0]![0]).toBe('langtang-valley');

    const byDays = await api().listDestinations({ sort: 'days-asc' });
    // Both start at 7 days; Langtang's shorter upper bound (10 vs 11) puts it first.
    expect(byDays.slice(0, 2).map((d) => d.slug)).toEqual([
      'langtang-valley',
      'annapurna-base-camp',
    ]);
  });

  it('returns a joined destination detail, or null for an unknown slug', async () => {
    const d = await api().getDestination('langtang-valley');
    expect(d?.region.slug).toBe('langtang');
    expect(d?.packages.map((p) => p.agency.isSample)).toEqual([true, true]);
    expect(d?.guides.map((g) => g.slug)).toEqual(expect.arrayContaining(['dawa-t', 'karma-d']));
    // The next departure skips the one that already left.
    expect(d!.packages[0]!.nextDeparture!.startDate >= today).toBe(true);
    expect(await api().getDestination('nope')).toBeNull();
  });

  it('returns copies, not the sample data itself', async () => {
    const a = api();
    const first = await a.listDestinations();
    first[0]!.name = 'changed';
    expect((await a.listDestinations())[0]!.name).toBe('Everest Base Camp');
  });
});

describe('mock API: packages list', () => {
  it('lists every package, soonest departure first and undated ones last', async () => {
    const api = createMockApi({ storage: () => null });
    const list = await api.listPackages();
    expect(list.map((p) => p.slug).sort()).toEqual((await api.listPackageSlugs()).sort());
    const dates = list.map((p) => p.nextDeparture?.startDate ?? '9999');
    expect(dates).toEqual([...dates].sort());
  });
});

describe('mock API: guides', () => {
  it('lists guides by name, filtered by destination and language', async () => {
    const all = await api().listGuides();
    expect(all).toHaveLength(6);
    expect(all.map((g) => g.name)).toEqual([...all.map((g) => g.name)].sort());
    const langtang = await api().listGuides({ destination: 'langtang-valley' });
    expect(langtang.map((g) => g.slug)).toContain('dawa-t');
    const japanese = await api().listGuides({ language: 'ja' });
    expect(japanese.every((g) => g.languages.includes('ja'))).toBe(true);
    expect(await api().listGuides({ destination: 'nowhere' })).toEqual([]);
  });

  it('returns a guide with agency, destinations and the packages they lead', async () => {
    const g = await api().getGuide('pasang-l');
    expect(g?.isSample).toBe(true);
    expect(g?.packages.map((p) => p.slug).sort()).toEqual([
      'ebc-classic-teahouse',
      'gokyo-lakes-trek',
    ]);
    expect(g?.packages.every((p) => p.guide?.slug === 'pasang-l')).toBe(true);
    expect(g?.destinations.length).toBeGreaterThan(0);
    expect(await api().getGuide('nobody')).toBeNull();
    expect(await api().listGuideSlugs()).toHaveLength(6);
  });
});

describe('mock API: bookings', () => {
  async function openDeparture() {
    const p = await api().getPackage('langtang-valley-trek');
    return p!.departures.find(
      (d) => d.status === 'open' && d.startDate >= today && d.seatsLeft >= 3,
    )!;
  }

  it('creates a demo booking with an integer total and finds it again', async () => {
    const dep = await openDeparture();
    const b = await api().createBooking({
      packageSlug: 'langtang-valley-trek',
      departureId: dep.id,
      people: 3,
      contact,
    });
    expect(b.bookingNumber).toMatch(/^CH-[A-HJ-NP-Z2-9]{6}$/);
    expect(b.total).toEqual(fromMajor(186000, 'NPR'));
    expect(b.isDemo).toBe(true);
    expect(b).toMatchObject({
      packageSlug: 'langtang-valley-trek',
      packageTitle: 'Langtang Valley and Kyanjin Ri',
      departureDate: dep.startDate,
      status: 'pending_confirmation',
    });
    expect(storage.getItem(DEMO_BOOKINGS_KEY)).toContain(b.bookingNumber);

    const found = await api().lookupBooking({
      bookingNumber: b.bookingNumber.toLowerCase(),
      email: 'asha@EXAMPLE.com',
    });
    expect(found?.bookingNumber).toBe(b.bookingNumber);
    expect(
      await api().lookupBooking({ bookingNumber: b.bookingNumber, email: 'x@y.com' }),
    ).toBeNull();
  });

  it('takes booked seats off the departure', async () => {
    const dep = await openDeparture();
    await api().createBooking({
      packageSlug: 'langtang-valley-trek',
      departureId: dep.id,
      people: 2,
      contact,
    });
    const after = (await api().getPackage('langtang-valley-trek'))!.departures.find(
      (d) => d.id === dep.id,
    )!;
    expect(after.seatsLeft).toBe(dep.seatsLeft - 2);
  });

  it('checks the booking rules again', async () => {
    const p = (await api().getPackage('langtang-valley-trek'))!;
    const past = p.departures.find((d) => d.startDate < today)!;
    const soldOut = p.departures.find((d) => d.status === 'sold_out')!;
    const nearlyFull = p.departures.find((d) => d.status === 'open' && d.seatsLeft === 2)!;
    const book = (departureId: string, people: number) =>
      api().createBooking({ packageSlug: 'langtang-valley-trek', departureId, people, contact });

    await expect(book(past.id, 1)).rejects.toMatchObject({ code: 'past_departure' });
    await expect(book(soldOut.id, 1)).rejects.toMatchObject({ code: 'sold_out' });
    await expect(book(nearlyFull.id, 3)).rejects.toMatchObject({ code: 'not_enough_seats' });
    await expect(book('missing', 1)).rejects.toMatchObject({ code: 'not_found' });
  });

  it('rejects invalid input with field errors', async () => {
    const dep = await openDeparture();
    const err = await api()
      .createBooking({
        packageSlug: 'langtang-valley-trek',
        departureId: dep.id,
        people: 1,
        contact: { ...contact, email: 'not-an-email' },
      })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).code).toBe('validation');
    expect((err as ApiError).fields).toHaveProperty(['contact.email']);
  });

  it('explains clearly when called without a browser', async () => {
    const serverApi = createMockApi({ today: () => today, storage: () => null });
    const dep = await openDeparture();
    await expect(
      serverApi.createBooking({
        packageSlug: 'langtang-valley-trek',
        departureId: dep.id,
        people: 1,
        contact,
      }),
    ).rejects.toThrow(/localStorage/);
  });
});
