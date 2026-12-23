import 'server-only';
import { checkUpload, imageSize } from '@/lib/image-type';
import { mediaUpdateSchema, type Media, type MediaUpdate } from '@/lib/schemas';
import { BackendError } from '../errors';
import type { AdminMediaApi, MockFiles } from '../types';
import { paginate, parseOr422 } from './collection';
import type { ContentState, MediaRecord } from './store';

/** An item that may hold image references, and how to name it in "used by". */
export interface MediaUser {
  type: string;
  items: () => Iterable<{ id: string; name?: string; title?: string }>;
}

/** Every `mediaId` (and `ogImageId`) string anywhere inside `value`. */
function mediaIdsIn(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => mediaIdsIn(v, out));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      if ((k === 'mediaId' || k === 'ogImageId') && typeof v === 'string') out.add(v);
      else mediaIdsIn(v, out);
    }
  }
  return out;
}

/**
 * The media library, in memory. Uploaded bytes stay in this process and are
 * served by the mock-only route /mock-media/[id]. Its type check stands in for
 * the backend's real one (magic bytes, re-encoding, EXIF removal).
 */
export function createMockMedia(deps: {
  state: ContentState;
  users: MediaUser[];
  now: () => Date;
  newId: () => string;
  guard: (token: string) => { actor: string };
}): { api: AdminMediaApi; files: MockFiles } {
  const { state, users } = deps;
  const bytes = new Map<string, { data: Uint8Array; mimeType: string }>();

  const usedBy = (id: string): Media['usedBy'] =>
    users.flatMap((u) =>
      [...u.items()]
        .filter((item) => mediaIdsIn(item).has(id))
        .map((item) => ({ type: u.type, id: item.id, title: item.name ?? item.title ?? '' })),
    );
  const decorate = (m: MediaRecord): Media => ({ ...structuredClone(m), usedBy: usedBy(m.id) });

  const api: AdminMediaApi = {
    update: (token, id, input) => update(token, id, input),
    remove: (token, id) => remove(token, id),
    async list(token, query) {
      deps.guard(token);
      const q = query.q?.trim().toLowerCase();
      let items = [...state.media.values()].map(decorate);
      if (q) items = items.filter((m) => `${m.filename} ${m.defaultAlt}`.toLowerCase().includes(q));
      if (query.unused) items = items.filter((m) => m.usedBy.length === 0);
      items.sort((a, b) =>
        query.sort === 'filename'
          ? a.filename.localeCompare(b.filename)
          : b.createdAt.localeCompare(a.createdAt),
      );
      return paginate(items, query.page, query.pageSize);
    },
    async get(token, id) {
      deps.guard(token);
      const m = state.media.get(id);
      if (!m) throw new BackendError(404, 'not_found');
      return decorate(m);
    },
    async upload(token, input) {
      deps.guard(token);
      const data = new Uint8Array(await input.file.arrayBuffer());
      const check = checkUpload({
        type: input.file.type,
        size: data.length,
        head: data.subarray(0, 64),
      });
      if (!check.ok) {
        if (check.code === 'too_large') throw new BackendError(413, 'payload_too_large');
        throw new BackendError(422, 'validation', {
          fields: [
            { path: 'file', code: 'bad_type', message: 'Use a JPEG, PNG, WebP or AVIF image' },
          ],
        });
      }
      const size = imageSize(data) ?? { width: 1600, height: 1067 };
      const id = deps.newId();
      const record: MediaRecord = {
        id,
        filename: input.filename.replace(/[^\w.-]+/g, '-').slice(0, 120) || 'image',
        mimeType: check.mimeType,
        bytes: data.length,
        width: Math.min(size.width, 8000),
        height: Math.min(size.height, 8000),
        url: `/mock-media/${id}`,
        blurDataUrl: null,
        defaultAlt: (input.defaultAlt ?? '').trim().slice(0, 200),
        credit: null,
        createdAt: deps.now().toISOString(),
        version: 1,
      };
      bytes.set(id, { data, mimeType: check.mimeType });
      state.media.set(id, record);
      return decorate(record);
    },
  };

  function recordOr404(id: string): MediaRecord {
    const m = state.media.get(id);
    if (!m) throw new BackendError(404, 'not_found');
    return m;
  }

  async function update(token: string, id: string, input: MediaUpdate): Promise<Media> {
    deps.guard(token);
    const current = recordOr404(id);
    const data = parseOr422(mediaUpdateSchema, input);
    if (data.version !== current.version) {
      throw new BackendError(409, 'version_conflict', { current: decorate(current) });
    }
    const next: MediaRecord = {
      ...current,
      ...(data.defaultAlt !== undefined ? { defaultAlt: data.defaultAlt } : {}),
      ...(data.credit !== undefined ? { credit: data.credit } : {}),
      version: current.version + 1,
    };
    state.media.set(id, next);
    return decorate(next);
  }
  async function remove(token: string, id: string): Promise<void> {
    deps.guard(token);
    const current = recordOr404(id);
    const users = usedBy(current.id);
    if (users.length > 0) throw new BackendError(409, 'in_use', { current: decorate(current) });
    state.media.delete(id);
    bytes.delete(id);
  }

  return { api, files: { get: (id) => bytes.get(id) ?? null } };
}
