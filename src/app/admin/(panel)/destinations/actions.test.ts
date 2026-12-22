import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendError } from '@/server/api/errors';

const api = {
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  transition: vi.fn(),
  remove: vi.fn(),
};
const revalidatePath = vi.fn();
const setFlash = vi.fn();
const requireSuperadmin = vi.fn();
const assertSameOrigin = vi.fn();

vi.mock('next/cache', () => ({ revalidatePath }));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw Object.assign(new Error('NEXT_REDIRECT'), { to });
  },
}));
vi.mock('@/server/api', () => ({
  getApi: () => ({ admin: { destinations: api } }),
  isBackendError: (e: unknown) => e instanceof BackendError,
}));
vi.mock('@/server/admin/flash', () => ({ setFlash }));
vi.mock('@/server/session/admin', () => ({ requireSuperadmin }));
vi.mock('@/server/security/csrf', () => ({ assertSameOrigin }));

const { saveDestination, changeDestinationStatus, deleteDestination } = await import('./actions');

const ID = '11111111-1111-4111-8111-111111111111';
const REGION = '22222222-2222-4222-8222-222222222222';
const idle = { status: 'idle' } as const;
const stored = {
  id: ID,
  slug: 'old-slug',
  version: 4,
  referenceRouteId: '33333333-3333-4333-8333-333333333333',
  popularity: 40,
  seo: { ogImageId: null },
};

function form(fields: Record<string, string | string[]>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) for (const x of [v].flat()) fd.append(k, x);
  return fd;
}
const filled = {
  name: 'Mardi Himal',
  slug: 'mardi-himal',
  regionId: REGION,
  summary: 'A short ridge trek with big views.',
  description: '',
  difficulty: 'moderate',
  'typicalDays.min': '5',
  'typicalDays.max': '7',
  maxAltitudeM: '4500',
  bestSeasons: 'autumn',
  startPoint: 'Kande',
  endPoint: 'Siding',
};
const redirectOf = async (p: Promise<unknown>) => {
  const e = await p.then(
    () => null,
    (x: unknown) => x,
  );
  return (e as { to?: string } | null)?.to;
};

beforeEach(() => {
  for (const f of [
    ...Object.values(api),
    revalidatePath,
    setFlash,
    requireSuperadmin,
    assertSameOrigin,
  ])
    f.mockReset();
  requireSuperadmin.mockResolvedValue({ accessToken: 'tok' });
});

describe('saveDestination', () => {
  it('checks the session before anything reaches the backend', async () => {
    requireSuperadmin.mockRejectedValue(new Error('NEXT_REDIRECT login'));
    await expect(saveDestination(idle, form(filled))).rejects.toThrow('login');
    expect(api.create).not.toHaveBeenCalled();
  });

  it('refuses a request from another site', async () => {
    assertSameOrigin.mockRejectedValue(new Error('Request blocked'));
    await expect(saveDestination(idle, form(filled))).rejects.toThrow('blocked');
    expect(requireSuperadmin).not.toHaveBeenCalled();
  });

  it('returns field errors and never calls the API for a bad form', async () => {
    const s = await saveDestination(idle, form({ ...filled, maxAltitudeM: 'very high' }));
    expect(s).toMatchObject({
      status: 'invalid',
      fieldErrors: { maxAltitudeM: 'Enter a whole number.' },
    });
    expect(api.create).not.toHaveBeenCalled();
  });

  it('creates a draft, revalidates its public pages and opens the edit screen', async () => {
    api.create.mockResolvedValue({ ...stored, slug: 'mardi-himal' });
    expect(await redirectOf(saveDestination(idle, form(filled)))).toBe(`/admin/destinations/${ID}`);
    expect(api.create).toHaveBeenCalledWith(
      'tok',
      expect.objectContaining({ slug: 'mardi-himal', maxAltitudeM: 4500 }),
    );
    expect(revalidatePath).toHaveBeenCalledWith('/destinations/mardi-himal');
    expect(setFlash).toHaveBeenCalledWith('created');
  });

  it('keeps fields the form does not edit from the stored item, not the browser', async () => {
    api.get.mockResolvedValue(stored);
    api.update.mockResolvedValue({ ...stored, slug: 'mardi-himal' });
    await redirectOf(
      saveDestination(
        idle,
        form({ ...filled, id: ID, version: '4', referenceRouteId: 'tampered', popularity: '999' }),
      ),
    );
    expect(api.update).toHaveBeenCalledWith(
      'tok',
      ID,
      expect.objectContaining({
        version: 4,
        referenceRouteId: stored.referenceRouteId,
        popularity: 40,
      }),
    );
    // Old and new addresses both refresh when the slug changes.
    expect(revalidatePath).toHaveBeenCalledWith('/destinations/old-slug');
    expect(revalidatePath).toHaveBeenCalledWith('/destinations/mardi-himal');
  });

  it('keeps the owner’s input on an edit conflict, even when the latest version cannot be read', async () => {
    api.get.mockResolvedValueOnce(stored).mockRejectedValueOnce(new BackendError(503, 'server'));
    api.update.mockRejectedValue(new BackendError(409, 'version_conflict', { current: {} }));
    const s = await saveDestination(idle, form({ ...filled, id: ID, version: '3' }));
    expect(s).toMatchObject({
      status: 'error',
      values: { name: 'Mardi Himal', maxAltitudeM: '4500' },
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it('rejects an id that is not a uuid', async () => {
    expect(await saveDestination(idle, form({ ...filled, id: '../../etc' }))).toMatchObject({
      status: 'error',
    });
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('changeDestinationStatus', () => {
  it('sends the version and revalidates on success', async () => {
    api.transition.mockResolvedValue({ ...stored, slug: 'langtang' });
    const to = await redirectOf(
      changeDestinationStatus(idle, form({ id: ID, version: '4', action: 'publish' })),
    );
    expect(to).toBe(`/admin/destinations/${ID}`);
    expect(api.transition).toHaveBeenCalledWith('tok', ID, 'publish', 4);
    expect(revalidatePath).toHaveBeenCalledWith('/destinations/langtang');
    expect(setFlash).toHaveBeenCalledWith('published');
  });

  it('refuses unknown actions without calling the backend', async () => {
    expect(
      await changeDestinationStatus(idle, form({ id: ID, version: '4', action: 'delete' })),
    ).toMatchObject({ status: 'error' });
    expect(api.transition).not.toHaveBeenCalled();
  });

  it('explains a blocked archive', async () => {
    api.transition.mockRejectedValue(new BackendError(409, 'in_use'));
    const s = await changeDestinationStatus(
      idle,
      form({ id: ID, version: '4', action: 'archive' }),
    );
    expect(s).toMatchObject({ status: 'error', message: expect.stringMatching(/packages/i) });
  });
});

describe('deleteDestination', () => {
  it('asks for re-auth when the backend wants it', async () => {
    api.remove.mockRejectedValue(new BackendError(403, 'reauth_required'));
    expect(await deleteDestination(idle, form({ id: ID }))).toMatchObject({ status: 'reauth' });
  });

  it('goes back to the list after deleting', async () => {
    api.remove.mockResolvedValue(undefined);
    expect(await redirectOf(deleteDestination(idle, form({ id: ID })))).toBe('/admin/destinations');
    expect(setFlash).toHaveBeenCalledWith('deleted');
  });
});
