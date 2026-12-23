import { describe, expect, it } from 'vitest';
import {
  adminLoginRequestSchema,
  createBookingRequestSchema,
  destinationInputSchema,
  homepageOrderRequestSchema,
  homepageSectionInputSchema,
  linkSchema,
  mfaVerifyRequestSchema,
  moneySchema,
  packageInputSchema,
  pageInputSchema,
  publicGuideSchema,
  quoteRequestSchema,
  richTextSchema,
  routeDaySchema,
  routeInputSchema,
  safeUrlSchema,
  signupRequestSchema,
  slugSchema,
  type RouteDay,
} from '.';

const id = '0a7c3b1e-5d2f-4c8a-9b6e-1f2d3c4b5a69';
const id2 = '1b8d4c2f-6e3a-4d9b-8c7f-2a3e4d5c6b7a';

const day = (n: number, overrides: Partial<RouteDay> = {}): RouteDay => ({
  day: n,
  title: `Day ${n}`,
  description: '',
  from: 'Lukla',
  to: 'Phakding',
  altitudeM: 2610,
  walkingHours: 3,
  distanceKm: null,
  stay: 'teahouse',
  meals: ['breakfast', 'dinner'],
  coords: [27.74, 86.713],
  ...overrides,
});

const destination = {
  slug: 'everest-base-camp',
  name: 'Everest Base Camp',
  regionId: id,
  summary: 'The classic walk to the foot of the highest mountain.',
  difficulty: 'challenging',
  typicalDays: { min: 12, max: 14 },
  maxAltitudeM: 5364,
  bestSeasons: ['spring', 'autumn'],
  startPoint: 'Lukla',
  endPoint: 'Lukla',
};

const pkg = {
  slug: 'ebc-classic-teahouse',
  title: 'Everest Base Camp classic',
  destinationId: id,
  routeId: id2,
  durationDays: 14,
  pricePerPerson: { amount: 6_200_000, currency: 'NPR' },
  groupSize: { min: 2, max: 12 },
};

describe('primitives', () => {
  it('slug: lowercase words joined by single hyphens', () => {
    expect(slugSchema.safeParse('everest-base-camp').success).toBe(true);
    for (const bad of ['Bad Slug', 'a', '-x', 'x-', 'a--b', 'ÉVEREST']) {
      expect(slugSchema.safeParse(bad).success, bad).toBe(false);
    }
  });

  it('money: integer minor units only', () => {
    expect(moneySchema.safeParse({ amount: 150, currency: 'USD' }).success).toBe(true);
    expect(moneySchema.safeParse({ amount: 1.5, currency: 'USD' }).success).toBe(false);
    expect(moneySchema.safeParse({ amount: 100, currency: 'EUR' }).success).toBe(false);
  });

  it('safe URL: https or an internal path, nothing else', () => {
    for (const ok of ['https://example.org/x', '/packages', '/destinations?region=everest']) {
      expect(safeUrlSchema.safeParse(ok).success, ok).toBe(true);
    }
    for (const bad of [
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      ' javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:x',
      'http://example.org',
      '//evil.com',
      '/\\evil.com',
      'https://user:pass@evil.com',
      'packages',
    ]) {
      expect(safeUrlSchema.safeParse(bad).success, bad).toBe(false);
    }
  });

  it('links in settings use safe URLs', () => {
    expect(linkSchema.safeParse({ label: 'About', href: '/about' }).success).toBe(true);
    expect(linkSchema.safeParse({ label: 'Bad', href: 'javascript:alert(1)' }).success).toBe(false);
  });
});

describe('rich text', () => {
  const rich = richTextSchema(5000);
  it('allows the allowlisted Markdown', () => {
    const text =
      '## Permits\n\nYou need **two** permits:\n\n- TIMS\n- [Park](https://ntnc.org.np)\n';
    expect(rich.safeParse(text).success).toBe(true);
    expect(rich.safeParse('See [packages](/packages).').success).toBe(true);
  });
  it('rejects raw HTML, images, code and unsafe links', () => {
    for (const bad of [
      '<script>alert(1)</script>',
      'Hi <img src=x onerror=alert(1)>',
      '![x](https://evil.com/x.png)',
      '[click](javascript:alert(1))',
      '[click](data:text/html,x)',
      '# Big title',
      '#### Too deep',
      '```\ncode\n```',
    ]) {
      expect(rich.safeParse(bad).success, bad).toBe(false);
    }
  });
});

describe('catalog', () => {
  it('route day coordinates must be in Nepal', () => {
    expect(routeDaySchema.safeParse(day(1)).success).toBe(true);
    expect(routeDaySchema.safeParse(day(1, { coords: [51.5, -0.12] })).success).toBe(false);
  });

  it('route days run 1..n without gaps', () => {
    const route = { slug: 'ebc', name: 'EBC route', destinationId: id };
    expect(routeInputSchema.safeParse({ ...route, days: [day(1), day(2)] }).success).toBe(true);
    const gap = routeInputSchema.safeParse({ ...route, days: [day(1), day(3)] });
    expect(gap.success).toBe(false);
  });

  it('destination: typical days min ≤ max, reported on max', () => {
    expect(destinationInputSchema.safeParse(destination).success).toBe(true);
    const r = destinationInputSchema.safeParse({ ...destination, typicalDays: { min: 5, max: 3 } });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(['typicalDays', 'max']);
  });

  it('package: group size min ≤ max, price at least 1 minor unit', () => {
    expect(packageInputSchema.safeParse(pkg).success).toBe(true);
    expect(packageInputSchema.safeParse({ ...pkg, groupSize: { min: 4, max: 2 } }).success).toBe(
      false,
    );
    expect(
      packageInputSchema.safeParse({ ...pkg, pricePerPerson: { amount: 0, currency: 'NPR' } })
        .success,
    ).toBe(false);
  });

  it('public guide never carries a licence number or contact details', () => {
    const guide = {
      id,
      slug: 'pasang-sherpa',
      name: 'Pasang Sherpa',
      photo: null,
      bio: '',
      languages: ['en', 'ne'],
      yearsExperience: 12,
      destinationIds: [],
      availability: 'available',
      availabilityNote: '',
    };
    expect(publicGuideSchema.safeParse(guide).success).toBe(true);
    expect(publicGuideSchema.safeParse({ ...guide, licenceNumber: 'L-123' }).success).toBe(false);
    expect(
      publicGuideSchema.safeParse({ ...guide, contact: { phone: '+9779800000000' } }).success,
    ).toBe(false);
  });
});

describe('content', () => {
  it('hero popular searches link only inside the site', () => {
    const hero = {
      type: 'hero',
      data: {
        eyebrow: 'Trekking in Nepal',
        title: 'Trek Nepal with the price up front',
        lead: '',
        image: { mediaId: id, alt: 'Annapurna South at sunrise' },
        searchPlaceholder: 'Try Everest',
        popularSearches: [{ label: 'Everest', href: '/destinations?region=everest' }],
      },
    };
    expect(homepageSectionInputSchema.safeParse(hero).success).toBe(true);
    const evil = structuredClone(hero);
    evil.data.popularSearches[0]!.href = 'https://evil.com';
    expect(homepageSectionInputSchema.safeParse(evil).success).toBe(false);
  });

  it('homepage order lists every section once, hero first and visible', () => {
    const types = [
      'hero',
      'nextDepartures',
      'valueProps',
      'popularDestinations',
      'regions',
      'howItWorks',
      'guidesCta',
      'testimonials',
      'faq',
    ] as const;
    const sections = types.map((type) => ({ type, visible: true, version: 1 }));
    expect(homepageOrderRequestSchema.safeParse({ sections }).success).toBe(true);
    const heroHidden = sections.map((s) => (s.type === 'hero' ? { ...s, visible: false } : s));
    expect(homepageOrderRequestSchema.safeParse({ sections: heroHidden }).success).toBe(false);
    const heroSecond = [sections[1], sections[0], ...sections.slice(2)];
    expect(homepageOrderRequestSchema.safeParse({ sections: heroSecond }).success).toBe(false);
    const twice = [...sections.slice(0, 8), sections[1]];
    expect(homepageOrderRequestSchema.safeParse({ sections: twice }).success).toBe(false);
  });

  it('pages cannot take a slug a route already uses', () => {
    const page = { slug: 'about', title: 'About us', body: 'We are a small team.' };
    expect(pageInputSchema.safeParse(page).success).toBe(true);
    expect(pageInputSchema.safeParse({ ...page, slug: 'admin' }).success).toBe(false);
    expect(pageInputSchema.safeParse({ ...page, slug: 'login' }).success).toBe(false);
  });
});

describe('auth', () => {
  const signup = {
    fullName: 'Asha Gurung',
    email: 'asha@example.test',
    phone: '+9779812345678',
    country: 'NP',
    password: 'twelve chars',
    acceptTerms: true,
    termsVersion: '2026-12',
  };

  it('signup needs a 12+ character password and accepted terms', () => {
    expect(signupRequestSchema.safeParse(signup).success).toBe(true);
    expect(signupRequestSchema.safeParse({ ...signup, password: 'eleven char' }).success).toBe(
      false,
    );
    expect(signupRequestSchema.safeParse({ ...signup, acceptTerms: false }).success).toBe(false);
    expect(signupRequestSchema.safeParse({ ...signup, phone: '9812345678' }).success).toBe(false);
  });

  it('login accepts any non-empty password (the rule is checked at signup)', () => {
    expect(adminLoginRequestSchema.safeParse({ email: 'a@b.test', password: 'x' }).success).toBe(
      true,
    );
    expect(adminLoginRequestSchema.safeParse({ email: 'a@b.test', password: '' }).success).toBe(
      false,
    );
  });

  it('MFA verify takes exactly one of a code and a recovery code', () => {
    const mfaToken = 'm'.repeat(43);
    expect(mfaVerifyRequestSchema.safeParse({ mfaToken, code: '123456' }).success).toBe(true);
    expect(
      mfaVerifyRequestSchema.safeParse({ mfaToken, recoveryCode: 'ABCDE-23456' }).success,
    ).toBe(true);
    expect(mfaVerifyRequestSchema.safeParse({ mfaToken }).success).toBe(false);
    expect(
      mfaVerifyRequestSchema.safeParse({ mfaToken, code: '123456', recoveryCode: 'ABCDE-23456' })
        .success,
    ).toBe(false);
    expect(mfaVerifyRequestSchema.safeParse({ mfaToken, code: '12345' }).success).toBe(false);
  });
});

describe('bookings: no price ever comes from the client', () => {
  it('a quote request with a price field is rejected', () => {
    const q = { packageId: id, departureId: id2, people: 2 };
    expect(quoteRequestSchema.safeParse(q).success).toBe(true);
    expect(
      quoteRequestSchema.safeParse({ ...q, total: { amount: 1, currency: 'NPR' } }).success,
    ).toBe(false);
    expect(quoteRequestSchema.safeParse({ ...q, people: 0 }).success).toBe(false);
  });

  it('a booking request with a price field is rejected', () => {
    const b = {
      quoteId: id,
      leadTraveller: {
        fullName: 'Asha Gurung',
        email: 'asha@example.test',
        phone: '+9779812345678',
        country: 'NP',
      },
    };
    expect(createBookingRequestSchema.safeParse(b).success).toBe(true);
    expect(createBookingRequestSchema.safeParse({ ...b, pricePerPerson: 1 }).success).toBe(false);
  });
});
