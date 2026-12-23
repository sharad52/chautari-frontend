import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendError } from '@/server/api/errors';

const calls: string[] = [];
const revalidatePath = vi.fn();
vi.mock('next/cache', () => ({ revalidatePath }));
vi.mock('@/server/security/csrf', () => ({
  assertSameOrigin: vi.fn(async () => void calls.push('origin')),
}));
vi.mock('@/server/session/admin', () => ({
  requireSuperadmin: vi.fn(async (path: string) => {
    calls.push(`session ${path}`);
    return { accessToken: 'tok' };
  }),
}));
const get = vi.fn();
const put = vi.fn();
vi.mock('@/server/api', async () => {
  const errors = await import('@/server/api/errors');
  return {
    getApi: () => ({ admin: { siteSettings: { get, put } } }),
    isBackendError: errors.isBackendError,
  };
});

const { runSaveSettings } = await import('./settings');
const REGION = '7d0d9a3e-5b7a-4c39-9f0e-2a4f8f1b6c01';
const NAV = [{ label: 'Guides', href: '/guides' }];

function form(extra: Record<string, string> = {}) {
  const fd = new FormData();
  const base: Record<string, string> = {
    version: '4',
    siteName: 'Himalayan Stories',
    'defaultSeo.title': 'Himalayan Stories',
    'defaultSeo.description': 'Small-group treks in Nepal with local guides and clear prices.',
    'regions.0.id': REGION,
    'regions.0.slug': 'everest',
    'regions.0.name': 'Everest',
    'regions.0.summary': '',
    ...extra,
  };
  for (const [k, v] of Object.entries(base)) fd.set(k, v);
  return fd;
}

beforeEach(() => {
  calls.length = 0;
  get.mockReset().mockResolvedValue({ navLinks: NAV, defaultSeo: { ogImageId: null } });
  put.mockReset().mockResolvedValue({});
  revalidatePath.mockReset();
});

describe('runSaveSettings', () => {
  it('checks origin then session, keeps the stored nav, and revalidates the whole site', async () => {
    const r = await runSaveSettings(form());
    expect(calls).toEqual(['origin', 'session /admin/settings']);
    expect(r).toMatchObject({ status: 'saved' });
    expect(put).toHaveBeenCalledWith('tok', expect.objectContaining({ version: 4, navLinks: NAV }));
    expect(revalidatePath).toHaveBeenCalledWith('/', 'layout');
  });

  it('refuses an unsafe footer link before the backend is called', async () => {
    const r = await runSaveSettings(
      form({ 'footerLinks.0.label': 'Click', 'footerLinks.0.href': 'javascript:alert(1)' }),
    );
    expect(r).toMatchObject({ status: 'invalid' });
    expect(put).not.toHaveBeenCalled();
  });

  it('refuses a missing version without asking for the session', async () => {
    const r = await runSaveSettings(form({ version: 'x' }));
    expect(r).toMatchObject({ status: 'error' });
    expect(calls).toEqual(['origin']);
  });

  it('explains a region still in use, and a stale version', async () => {
    put.mockRejectedValueOnce(new BackendError(409, 'in_use'));
    const inUse = await runSaveSettings(form());
    expect(inUse).toMatchObject({
      status: 'invalid',
      fieldErrors: { regions: expect.stringContaining('destination') },
    });
    put.mockRejectedValueOnce(new BackendError(409, 'version_conflict'));
    const stale = await runSaveSettings(form());
    expect(stale).toMatchObject({ status: 'error', message: expect.stringContaining('changed') });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
