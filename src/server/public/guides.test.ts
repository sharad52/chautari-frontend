import { describe, expect, it, vi } from 'vitest';
import { guideInputSchema } from '@/lib/schemas';
import { createMockApi } from '@/server/api/mock';
import { totp } from '@/server/api/mock/totp';
import type { BackendApi } from '@/server/api/types';

const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const admin = { email: 'owner@mock.test', password: 'owner password 12' };
const at = new Date('2026-12-22T10:00:00Z');
const api: BackendApi = createMockApi({
  env: {
    visitor: { email: 'v@mock.test', password: 'visitor password 1' },
    admin: { ...admin, totpSecret: SECRET, mfaEnrolled: true },
    faults: '',
  },
  now: () => at,
  today: () => '2026-12-22',
});

vi.mock('@/server/env', () => ({ serverEnv: () => ({ apiMode: 'mock' }) }));
vi.mock('@/server/api', () => ({ getApi: () => api }));

const { getPublicGuide, listPublicGuides } = await import('./guides');

const LICENCE = 'TG-PRIVATE-4471';
const PHONE = '+9779800004471';
const EMAIL = 'private.guide@example.com';

async function givePrivateDetails(slug: string) {
  const challenge = await api.adminAuth.login(admin);
  const { accessToken } = await api.adminAuth.mfaVerify({
    mfaToken: challenge.mfaToken,
    code: totp(SECRET, at),
  });
  const g = (await api.admin.guides.list(accessToken, { pageSize: 100 })).items.find(
    (x) => x.slug === slug,
  );
  if (!g) throw new Error('seed missing');
  await api.admin.guides.update(accessToken, g.id, {
    ...guideInputSchema.parse(g),
    licenceNumber: LICENCE,
    contact: { phone: PHONE, email: EMAIL },
    version: g.version,
  });
}

describe('public guides', () => {
  it('never carries a licence number or contact details to the page', async () => {
    await givePrivateDetails('karma-d');
    const page = await getPublicGuide('karma-d');
    const list = await listPublicGuides({ destination: null, language: null });
    expect(page?.name).toBe('Karma D.');
    for (const dto of [page, list]) {
      const json = JSON.stringify(dto);
      for (const secret of [LICENCE, PHONE, EMAIL, 'licenceNumber', '"contact"']) {
        expect(json).not.toContain(secret);
      }
    }
  });

  it('shows the formatted bio on the page, and plain text on cards', async () => {
    const page = await getPublicGuide('karma-d');
    const list = await listPublicGuides({ destination: null, language: 'ja' });
    expect(list.items.map((i) => i.guide.slug)).toEqual(['karma-d']);
    expect(list.items[0]?.guide.bio).not.toMatch(/\*\*/);
    expect(page?.bio.length).toBeGreaterThan(0);
  });
});
