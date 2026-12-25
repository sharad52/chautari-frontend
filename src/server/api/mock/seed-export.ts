import 'server-only';
import { basename } from 'node:path';
import { createSeed } from './seed';

/**
 * The mock's starting content as plain JSON, for chautari-backend's
 * `chautari seed` to load into its tables (docs/handoff/seed/README.md).
 * Ids are the mock's stable seed ids, so references between records hold.
 *
 * Two things differ from the mock's records:
 * - media: `file` is the image's path in this repo instead of a URL; the
 *   backend uploads it to storage, makes its own URL and reads the size,
 *   width and height from the file.
 * - departures: `startOffsetDays` (days from the day the seed runs, in Nepal
 *   time) instead of a date, so the dates stay current. Each package has one
 *   departure six days in the past (-6) and the rest ahead.
 */
export const SEED_FORMAT = 1;
const AT = '2026-12-25T00:00:00.000Z';
const TODAY = '2026-12-25';

const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

export function exportSeed() {
  const seed = createSeed(AT, TODAY);
  return {
    format: SEED_FORMAT,
    source: 'chautari-frontend src/server/api/mock/seed.ts',
    media: seed.media.map((m) => {
      // Under Vitest an image import is its file path.
      if (typeof m.url !== 'string' || !m.url.endsWith('.jpg')) {
        throw new Error(`No file for ${m.id}`);
      }
      return {
        id: m.id,
        filename: m.filename,
        mimeType: m.mimeType,
        defaultAlt: m.defaultAlt,
        credit: m.credit,
        createdAt: m.createdAt,
        version: m.version,
        file: `src/assets/photos/${basename(m.url)}`,
      };
    }),
    routes: seed.routes,
    destinations: seed.destinations,
    guides: seed.guides,
    packages: seed.packages,
    departures: seed.departures.map(({ startDate, ...d }) => ({
      ...d,
      startOffsetDays: dayNumber(startDate) - dayNumber(TODAY),
    })),
    siteSettings: seed.siteSettings,
    homepage: seed.homepage,
  };
}
