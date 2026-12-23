import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendError } from '@/server/api/errors';

const calls: string[] = [];
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/navigation', () => ({
  redirect: vi.fn((to: string) => {
    calls.push(`redirect ${to}`);
    throw new Error('NEXT_REDIRECT');
  }),
}));
vi.mock('./flash', () => ({ setFlash: vi.fn(async (k: string) => void calls.push(`flash ${k}`)) }));
vi.mock('@/server/security/csrf', () => ({
  assertSameOrigin: vi.fn(async () => void calls.push('origin')),
}));
vi.mock('@/server/session/admin', () => ({
  requireSuperadmin: vi.fn(async (path: string) => {
    calls.push(`session ${path}`);
    return { accessToken: 'tok' };
  }),
}));
const remove = vi.fn();
const update = vi.fn();
vi.mock('@/server/api', async () => {
  const errors = await import('@/server/api/errors');
  return {
    getApi: () => ({ admin: { media: { remove, update } } }),
    isBackendError: errors.isBackendError,
  };
});

const { toMediaUse, runDeleteMedia, runSaveMedia } = await import('./media');
const ID = '44444444-4444-4444-8444-444444444444';
const form = (f: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(f)) fd.set(k, v);
  return fd;
};

beforeEach(() => {
  calls.length = 0;
  remove.mockReset();
  update.mockReset();
});

describe('toMediaUse', () => {
  it('links each place to its edit screen', () => {
    expect(toMediaUse({ type: 'destination', id: ID, title: 'Gokyo Lakes' })).toEqual({
      type: 'destination',
      label: 'Destination',
      title: 'Gokyo Lakes',
      href: `/admin/destinations/${ID}`,
    });
    expect(toMediaUse({ type: 'homepage', id: 'hero', title: 'hero' })).toMatchObject({
      title: 'Top banner',
      href: '/admin/homepage',
    });
  });

  it('puts no odd id into a link, and names unknown kinds plainly', () => {
    expect(toMediaUse({ type: 'package', id: '../../x', title: 'P' }).href).toBeNull();
    expect(toMediaUse({ type: 'brochure', id: ID, title: '' })).toMatchObject({
      label: 'Other',
      title: 'Other',
      href: null,
    });
  });
});

describe('runDeleteMedia', () => {
  it('checks origin and session first, and explains a refusal while in use', async () => {
    remove.mockRejectedValue(new BackendError(409, 'in_use'));
    const r = await runDeleteMedia(form({ id: ID }));
    expect(calls).toEqual(['origin', `session /admin/media/${ID}`]);
    expect(r).toMatchObject({
      status: 'error',
      message: expect.stringContaining('cannot be deleted'),
    });
  });

  it('asks for the password again when the backend wants re-auth', async () => {
    remove.mockRejectedValue(new BackendError(403, 'reauth_required'));
    expect(await runDeleteMedia(form({ id: ID }))).toMatchObject({ status: 'reauth' });
  });

  it('refuses a bad id before the session, and redirects with a flash on success', async () => {
    expect(await runDeleteMedia(form({ id: 'nope' }))).toMatchObject({ status: 'error' });
    expect(calls).toEqual(['origin']);
    calls.length = 0;
    remove.mockResolvedValue(undefined);
    await expect(runDeleteMedia(form({ id: ID }))).rejects.toThrow('NEXT_REDIRECT');
    expect(calls.slice(-2)).toEqual(['flash deleted', 'redirect /admin/media']);
  });
});

describe('runSaveMedia', () => {
  it('never calls the backend with an unsafe credit link', async () => {
    const r = await runSaveMedia(
      form({
        id: ID,
        version: '2',
        defaultAlt: 'x',
        'credit.author': 'A',
        'credit.license': 'L',
        'credit.sourceUrl': 'javascript:alert(1)',
      }),
    );
    expect(r).toMatchObject({ status: 'invalid' });
    expect(update).not.toHaveBeenCalled();
  });

  it('reports a stale version as a conflict', async () => {
    update.mockRejectedValue(new BackendError(409, 'version_conflict'));
    const r = await runSaveMedia(form({ id: ID, version: '1', defaultAlt: 'Yaks' }));
    expect(r).toMatchObject({
      status: 'error',
      message: expect.stringContaining('changed these details'),
    });
  });
});
