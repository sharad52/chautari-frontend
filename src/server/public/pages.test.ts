import { describe, expect, it, vi } from 'vitest';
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
const getPage = vi.spyOn(api.public, 'getPage');

vi.mock('@/server/api', () => ({ getApi: () => api }));

const { getPublicPage, publishedSlugs } = await import('./pages');

const body = JSON.stringify({
  type: 'doc',
  content: [
    { type: 'paragraph', content: [{ type: 'text', text: 'We are a small team in Pokhara.' }] },
  ],
});

// One sign-in for the file: the mock, like the backend, refuses a code used twice.
let session: Promise<string> | null = null;
function token() {
  session ??= api.adminAuth
    .login(admin)
    .then((c) => api.adminAuth.mfaVerify({ mfaToken: c.mfaToken, code: totp(SECRET, at) }))
    .then((s) => s.accessToken);
  return session;
}

describe('public pages', () => {
  it('shows a page only once it is published, and lists it for the sitemap', async () => {
    const t = await token();
    const draft = await api.admin.pages.create(t, { slug: 'about-us', title: 'About us', body });
    expect(await getPublicPage('about-us')).toBeNull();
    expect((await publishedSlugs()).pages).not.toContain('about-us');

    await api.admin.pages.transition(t, draft.id, 'publish', draft.version);
    expect(await getPublicPage('about-us')).toEqual({
      slug: 'about-us',
      title: 'About us',
      summary: '',
      body,
      seo: { title: null, description: null },
    });
    expect((await publishedSlugs()).pages).toContain('about-us');
  });

  it('never asks the backend about an address that is not a slug', async () => {
    getPage.mockClear();
    expect(await getPublicPage('../admin')).toBeNull();
    expect(await getPublicPage('Has Spaces')).toBeNull();
    expect(getPage).not.toHaveBeenCalled();
  });

  it('refuses a reserved address in the backend too', async () => {
    const t = await token();
    await expect(
      api.admin.pages.create(t, { slug: 'packages', title: 'Packages', body }),
    ).rejects.toMatchObject({
      status: 422,
    });
  });
});
