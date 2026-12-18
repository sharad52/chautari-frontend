/**
 * Home page content until the API layer exists (phase 2).
 *
 * TEMPORARY: the featured destinations below will come from
 * getApi().listDestinations({ sort: 'popular' }) in phase 2, and the same six
 * slugs become the sample destinations there. Keep the slugs stable: they are URLs.
 * Facts are typical figures for each trek, for display only.
 */
import type { PhotoAsset } from '@/types/media';
import { photos } from './photos';

export type Difficulty = 'easy' | 'moderate' | 'challenging' | 'strenuous';

export interface FeaturedDestination {
  slug: string;
  name: string;
  regionName: string;
  summary: string;
  typicalDays: { min: number; max: number };
  maxAltitudeM: number;
  difficulty: Difficulty;
  photo: PhotoAsset;
}

export interface HomeRegion {
  slug: string;
  name: string;
  summary: string;
}

export const featuredDestinations: FeaturedDestination[] = [
  {
    slug: 'everest-base-camp',
    name: 'Everest Base Camp',
    regionName: 'Everest (Khumbu)',
    summary:
      'Sherpa villages, monasteries and glacier moraine to the foot of the highest mountain on Earth.',
    typicalDays: { min: 12, max: 14 },
    maxAltitudeM: 5364,
    difficulty: 'challenging',
    photo: photos['everest-base-camp'],
  },
  {
    slug: 'annapurna-base-camp',
    name: 'Annapurna Base Camp',
    regionName: 'Annapurna',
    summary:
      'Gurung villages and rhododendron forest into a ring of peaks inside the Annapurna Sanctuary.',
    typicalDays: { min: 7, max: 11 },
    maxAltitudeM: 4130,
    difficulty: 'moderate',
    photo: photos['annapurna-base-camp'],
  },
  {
    slug: 'langtang-valley',
    name: 'Langtang Valley',
    regionName: 'Langtang',
    summary:
      'A short drive from Kathmandu to a glacier valley of yak pastures, Tamang culture and Kyanjin Gompa.',
    typicalDays: { min: 7, max: 10 },
    maxAltitudeM: 4773,
    difficulty: 'moderate',
    photo: photos['langtang-valley'],
  },
  {
    slug: 'gokyo-lakes',
    name: 'Gokyo Lakes',
    regionName: 'Everest (Khumbu)',
    summary:
      'Turquoise glacial lakes and the view from Gokyo Ri over Everest, Lhotse, Makalu and Cho Oyu.',
    typicalDays: { min: 10, max: 13 },
    maxAltitudeM: 5357,
    difficulty: 'challenging',
    photo: photos['gokyo-lakes'],
  },
  {
    slug: 'manaslu-circuit',
    name: 'Manaslu Circuit',
    regionName: 'Manaslu',
    summary:
      'A quieter circuit around the eighth-highest peak, over the Larkya La. Needs a licensed guide.',
    typicalDays: { min: 14, max: 18 },
    maxAltitudeM: 5106,
    difficulty: 'strenuous',
    photo: photos['manaslu-circuit'],
  },
  {
    slug: 'upper-mustang',
    name: 'Upper Mustang',
    regionName: 'Mustang',
    summary:
      'Dry canyons, cave dwellings and the walled town of Lo Manthang in the old Kingdom of Lo.',
    typicalDays: { min: 10, max: 14 },
    maxAltitudeM: 4010,
    difficulty: 'moderate',
    photo: photos['upper-mustang'],
  },
];

export const homeRegions: HomeRegion[] = [
  {
    slug: 'everest',
    name: 'Everest (Khumbu)',
    summary: 'High trails, Sherpa culture and the biggest peaks.',
  },
  {
    slug: 'annapurna',
    name: 'Annapurna',
    summary: 'Varied treks from short ridge walks to base camp.',
  },
  { slug: 'langtang', name: 'Langtang', summary: 'Close to Kathmandu, quiet glacier valleys.' },
  { slug: 'manaslu', name: 'Manaslu', summary: 'Remote circuits for experienced walkers.' },
  { slug: 'mustang', name: 'Mustang', summary: 'Rain-shadow desert and Tibetan heritage.' },
];

/** Quick searches under the hero search box. Plain GET links to the destinations filters. */
export const popularSearches: Array<{ label: string; href: string }> = [
  { label: 'Everest', href: '/destinations?region=everest' },
  { label: 'Annapurna', href: '/destinations?region=annapurna' },
  { label: 'Langtang', href: '/destinations?region=langtang' },
  { label: 'Under 10 days', href: '/destinations?maxDays=10' },
];
