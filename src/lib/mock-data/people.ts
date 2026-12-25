import type { Agency, Guide } from '@/types/domain';

/** Invented agencies and guides. No real companies or people. */

export const agencies: Agency[] = [
  {
    id: 'agc-dhungedhara',
    slug: 'dhunge-dhara-treks',
    name: 'Dhunge Dhara Treks',
    about: 'A small team running teahouse treks in the Khumbu and Langtang.',
    basedIn: 'Kathmandu',
    contactNote: 'Replies within one working day.',
  },
  {
    id: 'agc-setogurans',
    slug: 'seto-gurans-journeys',
    name: 'Seto Gurans Journeys',
    about: 'Family-run agency for the Annapurna and Mustang regions.',
    basedIn: 'Pokhara',
    contactNote: 'Replies within one working day.',
  },
  {
    id: 'agc-thulodhunga',
    slug: 'thulo-dhunga-expeditions',
    name: 'Thulo Dhunga Expeditions',
    about: 'Camping and teahouse treks in remote and restricted areas.',
    basedIn: 'Kathmandu',
    contactNote: 'Replies within two working days.',
  },
];

export const guides: Guide[] = [
  {
    id: 'gd-pasang',
    slug: 'pasang-l',
    name: 'Pasang L.',
    bio: 'Grew up in Khumjung and has walked the Khumbu trails for most of his life.',
    languages: ['ne', 'en', 'de'],
    destinationIds: ['dst-ebc', 'dst-gokyo'],
    yearsExperience: 14,
    agencyId: 'agc-dhungedhara',
  },
  {
    id: 'gd-sita',
    slug: 'sita-g',
    name: 'Sita G.',
    bio: 'From a Gurung village near Ghandruk; leads small groups into the Sanctuary.',
    languages: ['ne', 'en'],
    destinationIds: ['dst-abc'],
    yearsExperience: 8,
    agencyId: 'agc-setogurans',
  },
  {
    id: 'gd-dawa',
    slug: 'dawa-t',
    name: 'Dawa T.',
    bio: 'Tamang guide from the Langtang valley, at home on its glaciers and cheese farms.',
    languages: ['ne', 'en', 'zh'],
    destinationIds: ['dst-langtang'],
    yearsExperience: 10,
    agencyId: 'agc-dhungedhara',
  },
  {
    id: 'gd-bikash',
    slug: 'bikash-r',
    name: 'Bikash R.',
    bio: 'Licensed for restricted areas; has crossed the Larkya La more than forty times.',
    languages: ['ne', 'en', 'fr'],
    destinationIds: ['dst-manaslu', 'dst-mustang'],
    yearsExperience: 16,
    agencyId: 'agc-thulodhunga',
  },
  {
    id: 'gd-maya',
    slug: 'maya-t',
    name: 'Maya T.',
    bio: 'Thakali guide from Marpha who knows every monastery between Kagbeni and Lo.',
    languages: ['ne', 'en', 'es'],
    destinationIds: ['dst-mustang', 'dst-abc'],
    yearsExperience: 7,
    agencyId: 'agc-setogurans',
  },
  {
    id: 'gd-karma',
    slug: 'karma-d',
    name: 'Karma D.',
    bio: 'Independent guide for the Everest region, working with several agencies.',
    languages: ['ne', 'en', 'ja'],
    destinationIds: ['dst-ebc', 'dst-gokyo', 'dst-langtang'],
    yearsExperience: 11,
    agencyId: null,
  },
];
