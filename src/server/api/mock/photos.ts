/**
 * The starting photos, taken by the site owner (all rights the owner's) and
 * self-hosted in src/assets/photos. Destinations without a photo here show
 * PhotoPlaceholder. The owner adds or replaces photos in /admin/media once
 * the backend holds them.
 */
import type { PhotoAsset } from '@/types/media';
import annapurnaBaseCamp from '@/assets/photos/annapurna-base-camp.jpg';
import heroMachhapuchhre from '@/assets/photos/hero-machhapuchhre-sunrise.jpg';
import langtangValley from '@/assets/photos/langtang-valley.jpg';

export const photos = {
  hero: {
    src: heroMachhapuchhre,
    alt: 'Machhapuchhre (Fishtail) glowing gold at sunrise above dark ridges',
    credit: null,
  },
  'annapurna-base-camp': {
    src: annapurnaBaseCamp,
    alt: 'The Annapurna Base Camp sign and prayer flags in front of the lodges, below a great snow face',
    credit: null,
  },
  'langtang-valley': {
    src: langtangValley,
    alt: 'Two trekkers walk up the rocky Langtang valley towards snow peaks',
    credit: null,
  },
} satisfies Record<string, PhotoAsset>;

export type PhotoKey = keyof typeof photos;

/** The photo for a destination slug, or null (the UI then shows PhotoPlaceholder). */
export function destinationPhoto(slug: string): PhotoAsset | null {
  return slug in photos && slug !== 'hero' ? photos[slug as PhotoKey] : null;
}
