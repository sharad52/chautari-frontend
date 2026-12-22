import { describe, expect, it, vi } from 'vitest';

vi.mock('@/server/env', () => ({ serverEnv: () => ({ apiMode: 'mock' }) }));
vi.mock('@/server/api', () => ({ getApi: () => ({}) }));

const { toPhoto, toRouteDays, toPackageCard } = await import('./destinations');

describe('public destination mappers', () => {
  it('turns an API image into a photo, keeping the credit only when it is complete', () => {
    const img = { url: '/mock-media/1', alt: 'Lake', width: 800, height: 600, blurDataUrl: null };
    expect(toPhoto({ ...img, credit: { author: 'A', license: 'CC BY 4.0' } })).toEqual({
      src: { src: '/mock-media/1', width: 800, height: 600 },
      alt: 'Lake',
      credit: null,
    });
    const credit = {
      author: 'A',
      license: 'CC',
      licenseUrl: 'https://l.test',
      sourceUrl: 'https://s.test',
    };
    expect(toPhoto({ ...img, credit })?.credit).toEqual(credit);
    expect(toPhoto(null)).toBeNull();
  });

  it('leaves out unknown walking hours', () => {
    const day = {
      day: 1,
      title: 'T',
      description: '',
      from: 'A',
      to: 'B',
      altitudeM: 10,
      walkingHours: null,
      distanceKm: null,
      stay: 'none' as const,
      meals: [],
      coords: [28, 84] as [number, number],
    };
    expect(toRouteDays([day])[0]).not.toHaveProperty('walkingHours');
    expect(toRouteDays([{ ...day, walkingHours: 5 }])[0]?.walkingHours).toBe(5);
  });

  it('shows the first guide and no agency on a package card', () => {
    const card = toPackageCard({
      slug: 'p',
      title: 'P',
      durationDays: 5,
      groupSize: { min: 1, max: 8 },
      pricePerPerson: { amount: 100, currency: 'USD' },
      nextDeparture: null,
      guides: [{ name: 'Pasang', yearsExperience: 9 }],
    } as never);
    expect(card).toMatchObject({ agency: null, guide: { name: 'Pasang', yearsExperience: 9 } });
  });
});
