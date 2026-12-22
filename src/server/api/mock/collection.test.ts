import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { slugSchema, versionSchema } from '@/lib/schemas';
import { BackendError } from '../errors';
import { createCollection, type Meta } from './collection';

const input = z.object({
  slug: slugSchema,
  name: z.string().min(2),
  parentId: z.string().nullable().default(null),
});
const update = input.extend({ version: versionSchema });
type Item = z.infer<typeof input> & Meta;

let clock = Date.parse('2026-12-22T10:00:00Z');
let n = 0;
function make(
  opts: { referenced?: (item: Item) => boolean; deps?: (item: Item) => string[] } = {},
) {
  return createCollection<Item, z.input<typeof input>, z.input<typeof update>>({
    name: 'things',
    input,
    update,
    now: () => new Date((clock += 1000)),
    newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
    searchText: (t) => `${t.name} ${t.slug}`,
    sorts: {
      name: (a, b) => a.name.localeCompare(b.name),
      updatedAt: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
    },
    defaultSort: 'name',
    unpublishedDependencies: opts.deps,
    isReferenced: opts.referenced,
  });
}

const fail = async (p: Promise<unknown>) => {
  const e = await p.then(
    () => null,
    (err: unknown) => err,
  );
  expect(e).toBeInstanceOf(BackendError);
  return e as BackendError;
};

describe('createCollection', () => {
  it('creates drafts at version 1', () => {
    const c = make();
    const t = c.create({ slug: 'first-thing', name: 'First' }, 'admin-1');
    expect(t).toMatchObject({ status: 'draft', version: 1, createdBy: 'admin-1', parentId: null });
  });

  it('rejects invalid input with 422 and field paths', async () => {
    const c = make();
    const e = await fail(Promise.resolve().then(() => c.create({ slug: 'Bad Slug', name: 'x' })));
    expect(e.status).toBe(422);
    expect(e.code).toBe('validation');
    expect(e.fields?.map((f) => f.path).sort()).toEqual(['name', 'slug']);
  });

  it('rejects a slug already used, with 409 slug_taken', async () => {
    const c = make();
    c.create({ slug: 'same-slug', name: 'One' });
    const e = await fail(
      Promise.resolve().then(() => c.create({ slug: 'same-slug', name: 'Two' })),
    );
    expect(e).toMatchObject({ status: 409, code: 'slug_taken', fields: [{ path: 'slug' }] });
  });

  it('updates with the current version and refuses a stale one with the current item', async () => {
    const c = make();
    const t = c.create({ slug: 'edit-me', name: 'Before' });
    const updated = c.update(t.id, { slug: 'edit-me', name: 'After', version: 1 });
    expect(updated.version).toBe(2);
    const e = await fail(
      Promise.resolve().then(() => c.update(t.id, { slug: 'edit-me', name: 'Lost', version: 1 })),
    );
    expect(e).toMatchObject({ status: 409, code: 'version_conflict' });
    expect(e.current).toMatchObject({ name: 'After', version: 2 });
    expect(c.get(t.id).name).toBe('After');
  });

  it('pages, sorts and searches', () => {
    const c = make();
    for (const name of ['Delta', 'Alpha', 'Charlie', 'Bravo', 'Echo']) {
      c.create({ slug: name.toLowerCase(), name });
    }
    const p2 = c.list({ page: 2, pageSize: 2 });
    expect(p2).toMatchObject({ page: 2, pageSize: 2, total: 5, totalPages: 3 });
    expect(p2.items.map((t) => t.name)).toEqual(['Charlie', 'Delta']);
    expect(c.list({ q: 'brav' }).items.map((t) => t.name)).toEqual(['Bravo']);
    expect(c.list({ sort: '-name', pageSize: 1 }).items[0]?.name).toBe('Echo');
    expect(() => c.list({ sort: 'nope' })).toThrow(BackendError);
  });

  it('publishes only when dependencies are published', async () => {
    let parentPublished = false;
    const c = make({ deps: () => (parentPublished ? [] : ['parentId']) });
    const t = c.create({ slug: 'child-thing', name: 'Child' });
    const e = await fail(Promise.resolve().then(() => c.transition(t.id, 'publish')));
    expect(e).toMatchObject({
      status: 422,
      code: 'unpublished_dependency',
      fields: [{ path: 'parentId' }],
    });
    parentPublished = true;
    const p = c.transition(t.id, 'publish');
    expect(p).toMatchObject({ status: 'published', version: 2 });
    expect(p.publishedAt).toBeTruthy();
    expect(c.transition(t.id, 'unpublish').status).toBe('draft');
    expect(c.transition(t.id, 'archive').status).toBe('archived');
  });

  it('deletes only items never published and not referenced', async () => {
    let referenced = false;
    const c = make({ referenced: () => referenced });
    const a = c.create({ slug: 'deletable', name: 'Gone' });
    c.remove(a.id);
    expect(c.find(a.id)).toBeUndefined();

    const b = c.create({ slug: 'was-live', name: 'Was live' });
    c.transition(b.id, 'publish');
    c.transition(b.id, 'unpublish');
    expect((await fail(Promise.resolve().then(() => c.remove(b.id)))).code).toBe('in_use');

    const d = c.create({ slug: 'referenced', name: 'Ref' });
    referenced = true;
    expect((await fail(Promise.resolve().then(() => c.remove(d.id)))).status).toBe(409);

    expect((await fail(Promise.resolve().then(() => c.get('missing')))).status).toBe(404);
  });

  it('never hands out its own objects', () => {
    const c = make();
    const t = c.create({ slug: 'safe-copy', name: 'Copy' });
    t.name = 'Mutated';
    expect(c.get(t.id).name).toBe('Copy');
  });
});
