import { addDays, todayInNepal } from '@/lib/dates';
import { fromMajor } from '@/lib/money';
import type { Departure, Package } from '@/types/domain';
import { destinations } from './destinations';

/** Sample packages: 2 per destination, prices in NPR or USD (whole units here, minor units stored). */

const route = (destId: string) => destinations.find((x) => x.id === destId)!.route;

const teahouseIncluded = [
  'Licensed guide',
  'Teahouse rooms on a twin-share basis',
  'Three meals a day on the trail',
  'National park and TIMS permits',
];
const commonNotIncluded = [
  'International flights and Nepal visa',
  'Travel insurance with helicopter rescue',
  'Tips for guide and porters',
  'Drinks, hot showers and charging',
];

export const packages: Package[] = [
  {
    id: 'pkg-ebc-classic',
    slug: 'ebc-classic-teahouse',
    title: 'Everest Base Camp classic teahouse trek',
    destinationId: 'dst-ebc',
    agencyId: 'agc-dhungedhara',
    guideId: 'gd-pasang',
    durationDays: 12,
    pricePerPerson: fromMajor(1450, 'USD'),
    groupSize: { min: 1, max: 12 },
    included: [...teahouseIncluded, 'Kathmandu–Lukla return flights'],
    notIncluded: commonNotIncluded,
    itinerary: route('dst-ebc'),
  },
  {
    id: 'pkg-ebc-porter',
    slug: 'ebc-with-porter',
    title: 'Everest Base Camp with porter and extra rest day',
    destinationId: 'dst-ebc',
    agencyId: 'agc-dhungedhara',
    guideId: 'gd-karma',
    durationDays: 14,
    pricePerPerson: fromMajor(1790, 'USD'),
    groupSize: { min: 2, max: 8 },
    included: [
      ...teahouseIncluded,
      'One porter for two trekkers',
      'Kathmandu–Lukla return flights',
    ],
    notIncluded: commonNotIncluded,
    itinerary: route('dst-ebc'),
  },
  {
    id: 'pkg-abc-classic',
    slug: 'abc-sanctuary-trek',
    title: 'Annapurna Sanctuary teahouse trek',
    destinationId: 'dst-abc',
    agencyId: 'agc-setogurans',
    guideId: 'gd-sita',
    durationDays: 8,
    pricePerPerson: fromMajor(85000, 'NPR'),
    groupSize: { min: 1, max: 10 },
    included: [...teahouseIncluded, 'Pokhara–Nayapul transport both ways'],
    notIncluded: commonNotIncluded,
    itinerary: route('dst-abc'),
  },
  {
    id: 'pkg-abc-relaxed',
    slug: 'abc-relaxed-pace',
    title: 'Annapurna Base Camp at a relaxed pace',
    destinationId: 'dst-abc',
    agencyId: 'agc-setogurans',
    guideId: 'gd-maya',
    durationDays: 10,
    pricePerPerson: fromMajor(820, 'USD'),
    groupSize: { min: 2, max: 8 },
    included: [...teahouseIncluded, 'Porter', 'Pokhara hotel before and after'],
    notIncluded: commonNotIncluded,
    itinerary: route('dst-abc'),
  },
  {
    id: 'pkg-lt-classic',
    slug: 'langtang-valley-trek',
    title: 'Langtang Valley and Kyanjin Ri',
    destinationId: 'dst-langtang',
    agencyId: 'agc-dhungedhara',
    guideId: 'gd-dawa',
    durationDays: 7,
    pricePerPerson: fromMajor(62000, 'NPR'),
    groupSize: { min: 1, max: 12 },
    included: [...teahouseIncluded, 'Kathmandu–Syabrubesi jeep both ways'],
    notIncluded: commonNotIncluded,
    itinerary: route('dst-langtang'),
  },
  {
    id: 'pkg-lt-budget',
    slug: 'langtang-budget-group',
    title: 'Langtang in a small group, by public bus',
    destinationId: 'dst-langtang',
    agencyId: 'agc-dhungedhara',
    guideId: null,
    durationDays: 8,
    pricePerPerson: fromMajor(48000, 'NPR'),
    groupSize: { min: 3, max: 12 },
    included: ['Group guide', 'Teahouse rooms', 'Permits', 'Public bus tickets'],
    notIncluded: [...commonNotIncluded, 'Meals on the trail'],
    itinerary: route('dst-langtang'),
  },
  {
    id: 'pkg-gk-classic',
    slug: 'gokyo-lakes-trek',
    title: 'Gokyo Lakes and Gokyo Ri',
    destinationId: 'dst-gokyo',
    agencyId: 'agc-dhungedhara',
    guideId: 'gd-pasang',
    durationDays: 11,
    pricePerPerson: fromMajor(1350, 'USD'),
    groupSize: { min: 1, max: 10 },
    included: [...teahouseIncluded, 'Kathmandu–Lukla return flights'],
    notIncluded: commonNotIncluded,
    itinerary: route('dst-gokyo'),
  },
  {
    id: 'pkg-gk-karma',
    slug: 'gokyo-independent-guide',
    title: 'Gokyo with an independent guide',
    destinationId: 'dst-gokyo',
    agencyId: 'agc-dhungedhara',
    guideId: 'gd-karma',
    durationDays: 12,
    pricePerPerson: fromMajor(1240, 'USD'),
    groupSize: { min: 1, max: 4 },
    included: teahouseIncluded,
    notIncluded: [...commonNotIncluded, 'Kathmandu–Lukla flights'],
    itinerary: route('dst-gokyo'),
  },
  {
    id: 'pkg-mn-classic',
    slug: 'manaslu-circuit-trek',
    title: 'Manaslu Circuit over the Larkya La',
    destinationId: 'dst-manaslu',
    agencyId: 'agc-thulodhunga',
    guideId: 'gd-bikash',
    durationDays: 14,
    pricePerPerson: fromMajor(1690, 'USD'),
    groupSize: { min: 2, max: 10 },
    included: [...teahouseIncluded, 'Manaslu restricted-area permit', 'Jeep both ways'],
    notIncluded: commonNotIncluded,
    itinerary: route('dst-manaslu'),
  },
  {
    id: 'pkg-mn-npr',
    slug: 'manaslu-circuit-local-rate',
    title: 'Manaslu Circuit, Nepali resident rate',
    destinationId: 'dst-manaslu',
    agencyId: 'agc-thulodhunga',
    guideId: 'gd-bikash',
    durationDays: 13,
    pricePerPerson: fromMajor(135000, 'NPR'),
    groupSize: { min: 2, max: 8 },
    included: [...teahouseIncluded, 'Manaslu restricted-area permit'],
    notIncluded: [...commonNotIncluded, 'Transport to Soti Khola'],
    itinerary: route('dst-manaslu'),
  },
  {
    id: 'pkg-ms-classic',
    slug: 'upper-mustang-trek',
    title: 'Upper Mustang to Lo Manthang',
    destinationId: 'dst-mustang',
    agencyId: 'agc-setogurans',
    guideId: 'gd-maya',
    durationDays: 10,
    pricePerPerson: fromMajor(2100, 'USD'),
    groupSize: { min: 2, max: 10 },
    included: [
      ...teahouseIncluded,
      'Upper Mustang restricted-area permit',
      'Pokhara–Jomsom flights',
    ],
    notIncluded: commonNotIncluded,
    itinerary: route('dst-mustang'),
  },
  {
    id: 'pkg-ms-thulo',
    slug: 'upper-mustang-with-camping',
    title: 'Upper Mustang with a camping night',
    destinationId: 'dst-mustang',
    agencyId: 'agc-thulodhunga',
    guideId: 'gd-bikash',
    durationDays: 12,
    pricePerPerson: fromMajor(2350, 'USD'),
    groupSize: { min: 2, max: 8 },
    included: [...teahouseIncluded, 'Upper Mustang permit', 'Camping gear and cook'],
    notIncluded: commonNotIncluded,
    itinerary: route('dst-mustang'),
  },
];

/**
 * Departures relative to today in Nepal, so the sample data always has open
 * dates. Each package gets one past, one sold-out, one cancelled and several
 * open departures (some nearly full).
 */
export function makeDepartures(today: string = todayInNepal()): Departure[] {
  const out: Departure[] = [];
  packages.forEach((p, i) => {
    const base = 7 + (i % 5) * 3;
    const plan: Array<{
      offset: number;
      total: number;
      left: number;
      status: Departure['status'];
    }> = [
      { offset: -6, total: 12, left: 4, status: 'open' },
      { offset: base, total: 12, left: 9, status: 'open' },
      { offset: base + 14, total: 12, left: 0, status: 'sold_out' },
      { offset: base + 28, total: 10, left: 2, status: 'open' },
      { offset: base + 42, total: 12, left: 12, status: 'cancelled' },
      { offset: base + 56, total: 12, left: 12, status: 'open' },
    ];
    plan.forEach((d, j) => {
      out.push({
        id: `${p.id}-dep-${j + 1}`,
        packageId: p.id,
        startDate: addDays(today, d.offset),
        seatsTotal: d.total,
        seatsLeft: d.left,
        status: d.status,
      });
    });
  });
  return out;
}
