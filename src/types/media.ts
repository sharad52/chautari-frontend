import type { StaticImageData } from 'next/image';

/** Who took a photo and under which license. Shown wherever the photo is used. */
export interface PhotoCredit {
  author: string;
  license: string;
  licenseUrl: string;
  /** Page where the original lives, e.g. on Wikimedia Commons. */
  sourceUrl: string;
}

export interface PhotoAsset {
  /** Static import, so Next.js knows the size (no layout shift) and makes a blur placeholder. */
  src: StaticImageData;
  /** Describes what is in the picture, for people who cannot see it. */
  alt: string;
  /** Null when the API has no complete credit (then nothing is shown). */
  credit: PhotoCredit | null;
}
