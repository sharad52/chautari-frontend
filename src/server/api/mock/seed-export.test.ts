import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const { exportSeed } = await import('./seed-export');

const FILE = join(process.cwd(), 'docs/handoff/seed/content.json');
const text = () => `${JSON.stringify(exportSeed(), null, 2)}\n`;

// `npm run seed:export` sets WRITE_SEED=1 to write the file; otherwise the
// test fails when the mock's content and the file have drifted apart.
if (process.env.WRITE_SEED === '1') {
  mkdirSync(join(process.cwd(), 'docs/handoff/seed'), { recursive: true });
  writeFileSync(FILE, text());
}

describe('the seed export for the backend', () => {
  it('matches docs/handoff/seed/content.json (run npm run seed:export after changing the mock)', () => {
    expect(readFileSync(FILE, 'utf8')).toBe(text());
  });

  it('points every image at a file in this repo and keeps references whole', () => {
    const seed = exportSeed();
    for (const m of seed.media) expect(existsSync(join(process.cwd(), m.file))).toBe(true);
    const ids = new Set([
      ...seed.media.map((m) => m.id),
      ...seed.routes.map((r) => r.id),
      ...seed.destinations.map((d) => d.id),
      ...seed.guides.map((g) => g.id),
      ...seed.packages.map((p) => p.id),
      ...seed.siteSettings.regions.map((r) => r.id),
    ]);
    const refs = [
      ...seed.destinations.flatMap((d) => [d.regionId, d.referenceRouteId, d.coverImage?.mediaId]),
      ...seed.routes.map((r) => r.destinationId),
      ...seed.guides.flatMap((g) => g.destinationIds),
      ...seed.packages.flatMap((p) => [p.destinationId, p.routeId, ...p.guideIds]),
      ...seed.departures.map((d) => d.packageId),
    ].filter((r): r is string => typeof r === 'string');
    expect(refs.filter((r) => !ids.has(r))).toEqual([]);
  });

  it('gives departures offsets from the seed day and carries no sample markers', () => {
    const seed = exportSeed();
    expect(seed.departures.length).toBeGreaterThan(0);
    for (const d of seed.departures) expect(Number.isInteger(d.startOffsetDays)).toBe(true);
    expect(JSON.stringify(seed)).not.toMatch(/sample data|\(sample\)|early version/i);
    expect(seed.siteSettings.notice).toBeNull();
  });
});
