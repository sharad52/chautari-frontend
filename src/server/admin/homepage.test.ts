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
const updateSection = vi.fn();
const order = vi.fn();
vi.mock('@/server/api', async () => {
  const errors = await import('@/server/api/errors');
  return {
    getApi: () => ({ admin: { homepage: { updateSection, order } } }),
    isBackendError: errors.isBackendError,
  };
});

const { runSaveSection, runSaveHomepageOrder } = await import('./homepage');
const TYPES = [
  'hero',
  'popularDestinations',
  'guidesCta',
  'nextDepartures',
  'howItWorks',
  'regions',
  'valueProps',
  'testimonials',
  'faq',
];
const form = (f: Record<string, string | string[]>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(f)) for (const x of [v].flat()) fd.append(k, x);
  return fd;
};

beforeEach(() => {
  calls.length = 0;
  updateSection.mockReset().mockResolvedValue({});
  order.mockReset().mockResolvedValue(undefined);
  revalidatePath.mockReset();
});

describe('runSaveSection', () => {
  it('checks origin then session, saves with the version and revalidates the home page', async () => {
    const r = await runSaveSection(form({ type: 'regions', version: '2', title: 'Where to walk' }));
    expect(calls).toEqual(['origin', 'session /admin/homepage/regions']);
    expect(r).toMatchObject({ status: 'saved' });
    expect(updateSection).toHaveBeenCalledWith('tok', 'regions', {
      version: 2,
      data: { title: 'Where to walk', lead: '' },
    });
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });

  it('refuses a type that is not one of the fixed sections, before the session', async () => {
    const r = await runSaveSection(form({ type: 'freeHtml', version: '1', title: 'x' }));
    expect(r).toMatchObject({ status: 'error' });
    expect(calls).toEqual(['origin']);
  });

  it('puts backend field errors on the fields, and explains a stale version', async () => {
    updateSection.mockRejectedValueOnce(
      new BackendError(422, 'validation', {
        fields: [{ path: 'data.title', code: 'too_small', message: 'Too short' }],
      }),
    );
    expect(
      await runSaveSection(form({ type: 'regions', version: '2', title: 'Where' })),
    ).toMatchObject({
      status: 'invalid',
      fieldErrors: { title: 'Too short' },
    });
    updateSection.mockRejectedValueOnce(new BackendError(409, 'version_conflict'));
    expect(
      await runSaveSection(form({ type: 'regions', version: '2', title: 'Where' })),
    ).toMatchObject({
      status: 'error',
      message: expect.stringContaining('changed'),
    });
  });
});

describe('runSaveHomepageOrder', () => {
  it('sends every section with its version and whether it shows', async () => {
    const r = await runSaveHomepageOrder(
      form({
        types: TYPES,
        versions: TYPES.map(() => '3'),
        visible: TYPES.filter((t) => t !== 'faq'),
      }),
    );
    expect(r).toMatchObject({ status: 'saved' });
    const sent = order.mock.calls[0]?.[1] as {
      sections: Array<{ type: string; visible: boolean }>;
    };
    expect(sent.sections.find((s) => s.type === 'faq')).toEqual({
      type: 'faq',
      visible: false,
      version: 3,
    });
  });

  it('refuses an order that hides the hero or leaves a section out', async () => {
    const heroHidden = await runSaveHomepageOrder(
      form({ types: TYPES, versions: TYPES.map(() => '1'), visible: TYPES.slice(1) }),
    );
    expect(heroHidden).toMatchObject({ status: 'error' });
    const short = await runSaveHomepageOrder(
      form({ types: TYPES.slice(0, 8), versions: ['1'], visible: ['hero'] }),
    );
    expect(short).toMatchObject({ status: 'error' });
    expect(order).not.toHaveBeenCalled();
  });

  it('reports a stale order as a conflict', async () => {
    order.mockRejectedValueOnce(new BackendError(409, 'version_conflict'));
    const r = await runSaveHomepageOrder(
      form({ types: TYPES, versions: TYPES.map(() => '1'), visible: TYPES }),
    );
    expect(r).toMatchObject({ status: 'conflict' });
  });
});
