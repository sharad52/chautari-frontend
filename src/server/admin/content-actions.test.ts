import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendError } from '@/server/api/errors';

const calls: string[] = [];
const revalidatePath = vi.fn();
const setFlash = vi.fn();
vi.mock('next/cache', () => ({ revalidatePath }));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw Object.assign(new Error('NEXT_REDIRECT'), { to });
  },
}));
vi.mock('./flash', () => ({ setFlash }));
vi.mock('@/server/security/csrf', () => ({
  assertSameOrigin: vi.fn(async () => {
    calls.push('origin');
  }),
}));
vi.mock('@/server/session/admin', () => ({
  requireSuperadmin: vi.fn(async (path: string) => {
    calls.push(`session ${path}`);
    return { accessToken: 'tok' };
  }),
}));

const { runSave, runStatusChange, runDelete, saveErrorState } = await import('./content-actions');
type Mod = Parameters<typeof runSave<Values, Input, Stored, Carry>>[0];

type Values = { title: string };
type Input = { title: string; hidden: string };
type Stored = { id: string; version: number; title: string; hidden: string; slug: string };
type Carry = { hidden: string };

const ID = '11111111-1111-4111-8111-111111111111';
const stored: Stored = { id: ID, version: 3, title: 'Old', hidden: 'from-server', slug: 'old' };
const store = {
  get: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  transition: vi.fn(),
};
const copy = {
  slugTaken: 'taken',
  unpublishedDependency: 'dependency',
  dependencyFields: { routeId: 'publish the route' } as Record<string, string>,
  inUseArchive: 'in use archive',
  inUseDelete: 'in use delete',
  invalidState: 'invalid state',
  notFound: 'not found',
  fieldNotFound: 'field gone',
  fieldMismatch: 'field mismatch',
  server: 'server',
  rateLimited: 'slow down',
  session: 'session',
  summaryTitle: (n: number) => `${n} problems`,
  conflictTitle: 'conflict',
};
const mod: Mod = {
  listPath: '/admin/things',
  store: () => store,
  parse: (form, carry) => {
    const title = String(form.get('title') ?? '');
    return {
      values: { title },
      result:
        title.length < 2
          ? { ok: false, fieldErrors: { title: 'too short' } }
          : { ok: true, input: { title, hidden: carry.hidden } },
    };
  },
  carryOf: (s) => ({ hidden: s.hidden }),
  newCarry: { hidden: 'default' },
  emptyValues: { title: '' },
  toFormValues: (s) => ({ title: s.title }),
  changed: (a, b) => (a.title === b.title ? [] : ['title']),
  parseStored: (raw) =>
    typeof raw === 'object' && raw !== null && 'version' in raw ? (raw as Stored) : null,
  publicPaths: (saved, previous) => [
    `/things/${saved.slug}`,
    ...(previous ? [`/things/${previous.slug}`] : []),
  ],
  messages: copy,
};

function form(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  return fd;
}
const redirectOf = async (p: Promise<unknown>) =>
  (
    (await p.then(
      () => null,
      (e: unknown) => e,
    )) as { to?: string } | null
  )?.to;

beforeEach(() => {
  calls.length = 0;
  for (const f of [...Object.values(store), revalidatePath, setFlash]) f.mockReset();
  store.get.mockImplementation(async () => {
    calls.push('backend get');
    return stored;
  });
});

describe('runSave', () => {
  it('checks Origin, then the session, before the backend', async () => {
    store.update.mockResolvedValue({ ...stored, slug: 'new' });
    await redirectOf(runSave(mod, form({ id: ID, version: '3', title: 'New title' })));
    expect(calls.slice(0, 3)).toEqual(['origin', `session /admin/things/${ID}`, 'backend get']);
  });

  it('takes fields the form does not edit from the stored item', async () => {
    store.update.mockResolvedValue({ ...stored, slug: 'new' });
    await redirectOf(
      runSave(mod, form({ id: ID, version: '3', title: 'New title', hidden: 'tampered' })),
    );
    expect(store.update).toHaveBeenCalledWith(
      'tok',
      ID,
      { title: 'New title', hidden: 'from-server' },
      3,
    );
  });

  it('revalidates old and new public paths and the list, then opens the edit screen', async () => {
    store.update.mockResolvedValue({ ...stored, slug: 'new' });
    const to = await redirectOf(runSave(mod, form({ id: ID, version: '3', title: 'New title' })));
    expect(to).toBe(`/admin/things/${ID}`);
    expect(revalidatePath.mock.calls.map((c) => c[0])).toEqual([
      '/things/new',
      '/things/old',
      '/admin/things',
    ]);
    expect(setFlash).toHaveBeenCalledWith('saved');
  });

  it('returns field errors without calling the backend', async () => {
    const s = await runSave(mod, form({ title: 'x' }));
    expect(s).toEqual({
      status: 'invalid',
      values: { title: 'x' },
      fieldErrors: { title: 'too short' },
    });
    expect(store.create).not.toHaveBeenCalled();
  });

  it('refuses an id that is not a uuid before the session check', async () => {
    expect(await runSave(mod, form({ id: '1 OR 1=1', title: 'Fine' }))).toMatchObject({
      status: 'error',
    });
    expect(calls).toEqual(['origin']);
  });

  it('turns a conflict into their version, fetched fresh, keeping mine', async () => {
    store.update.mockRejectedValue(new BackendError(409, 'version_conflict', { current: {} }));
    store.get
      .mockResolvedValueOnce(stored)
      .mockResolvedValueOnce({ ...stored, title: 'Theirs', version: 4 });
    const s = await runSave(mod, form({ id: ID, version: '3', title: 'Mine' }));
    expect(s).toEqual({
      status: 'conflict',
      values: { title: 'Mine' },
      theirs: { title: 'Theirs' },
      theirsVersion: 4,
      changed: ['title'],
    });
  });
});

describe('saveErrorState', () => {
  it('uses the module message for an unpublished dependency on a known field', () => {
    const err = new BackendError(422, 'unpublished_dependency', {
      fields: [{ path: 'routeId', code: 'unpublished_dependency', message: 'raw' }],
    });
    expect(saveErrorState(mod, err, { title: 'x' })).toMatchObject({
      fieldErrors: { routeId: 'publish the route' },
    });
  });
});

describe('runStatusChange and runDelete', () => {
  it('sends the version and flashes the right message', async () => {
    store.transition.mockResolvedValue(stored);
    await redirectOf(runStatusChange(mod, form({ id: ID, version: '3', action: 'archive' })));
    expect(store.transition).toHaveBeenCalledWith('tok', ID, 'archive', 3);
    expect(setFlash).toHaveBeenCalledWith('archived');
  });

  it('names the dependency when publishing is blocked', async () => {
    store.transition.mockRejectedValue(
      new BackendError(422, 'unpublished_dependency', {
        fields: [{ path: 'routeId', code: 'unpublished_dependency', message: '' }],
      }),
    );
    expect(
      await runStatusChange(mod, form({ id: ID, version: '3', action: 'publish' })),
    ).toMatchObject({
      message: 'publish the route',
    });
  });

  it('refuses a delete without a valid id, and asks for re-auth when the backend wants it', async () => {
    expect(await runDelete(mod, form({ id: 'nope' }))).toMatchObject({ status: 'error' });
    store.remove.mockRejectedValue(new BackendError(403, 'reauth_required'));
    expect(await runDelete(mod, form({ id: ID }))).toMatchObject({ status: 'reauth' });
  });
});
