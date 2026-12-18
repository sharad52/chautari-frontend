/**
 * Placeholder photos from Wikimedia Commons, self-hosted in src/assets/photos.
 * They are free to use under the license given, which requires the credit
 * shown on the page. Replace them with your own photos later: swap the file
 * and update the credit here.
 */
import type { PhotoAsset } from '@/types/media';
import annapurnaBaseCamp from '@/assets/photos/annapurna-base-camp.jpg';
import everestBaseCamp from '@/assets/photos/everest-base-camp.jpg';
import gokyoLakes from '@/assets/photos/gokyo-lakes.jpg';
import heroAnnapurnaSouth from '@/assets/photos/hero-annapurna-south.jpg';
import langtangValley from '@/assets/photos/langtang-valley.jpg';
import manasluCircuit from '@/assets/photos/manaslu-circuit.jpg';
import upperMustang from '@/assets/photos/upper-mustang.jpg';

const CC_BY_SA_3 = {
  license: 'CC BY-SA 3.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/',
};
const CC_BY_SA_4 = {
  license: 'CC BY-SA 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
};

export const photos = {
  hero: {
    src: heroAnnapurnaSouth,
    alt: 'Annapurna South glowing orange at sunrise above dark forested ridges',
    credit: {
      author: 'Manish Bhaila',
      ...CC_BY_SA_4,
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Sunlit_Annapurna_South.jpg',
    },
  },
  'everest-base-camp': {
    src: everestBaseCamp,
    alt: 'A porter walks a stony trail towards snow peaks beyond Dughla',
    credit: {
      author: 'Jone Jones',
      ...CC_BY_SA_3,
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Everest_Base_Camp_Trek_beyond_Dhugla.jpg',
    },
  },
  'annapurna-base-camp': {
    src: annapurnaBaseCamp,
    alt: 'The snow and rock face of Annapurna I seen from base camp',
    credit: {
      author: 'Sudan Shrestha',
      ...CC_BY_SA_3,
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Annapurna_Base_Camp_Range_1.jpg',
    },
  },
  'langtang-valley': {
    src: langtangValley,
    alt: 'Blue-roofed lodges of Kyanjin Gompa in a wide valley below snow peaks',
    credit: {
      author: 'Santosh Yonjan',
      ...CC_BY_SA_4,
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Kenzin_valley_Rasuwa.jpg',
    },
  },
  'gokyo-lakes': {
    src: gokyoLakes,
    alt: 'Turquoise Gokyo Lake below rocky slopes and jagged snow peaks',
    credit: {
      author: 'JRN Treks and Expeditions Pvt Ltd',
      ...CC_BY_SA_4,
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Gokyo_Lake_from_Gokyo_Ri.jpg',
    },
  },
  'manaslu-circuit': {
    src: manasluCircuit,
    alt: 'Birendra Lake, a green glacial lake below the peak of Manaslu',
    credit: {
      author: 'Sangyam adventurer',
      ...CC_BY_SA_4,
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Birendra_lake_and_Mt._Manaslu.jpg',
    },
  },
  'upper-mustang': {
    src: upperMustang,
    alt: 'The walled town of Lo Manthang and green fields in a dry, bare valley',
    credit: {
      author: 'Pitambergrg',
      ...CC_BY_SA_4,
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Lo-Manthang_Vally.jpg',
    },
  },
} satisfies Record<string, PhotoAsset>;

export type PhotoKey = keyof typeof photos;

/** The photo for a destination slug, or null (the UI then shows PhotoPlaceholder). */
export function destinationPhoto(slug: string): PhotoAsset | null {
  return slug in photos && slug !== 'hero' ? photos[slug as PhotoKey] : null;
}
