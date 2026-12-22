import 'server-only';
import type { z } from 'zod';
import type { ContentStatus, FieldError, Page, StatusAction } from '@/lib/schemas';
import { BackendError } from '../errors';

/** Bookkeeping every content item carries. */
export interface Meta {
  id: string;
  status: ContentStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
  /** Set the first time an item is published; kept after unpublishing. */
  publishedAt: string | null;
  createdBy: string | null;
  updatedBy: string | null;
}

type Fields<Item> = Omit<Item, keyof Meta>;

export interface CollectionQuery {
  page?: number;
  pageSize?: number;
  q?: string;
  sort?: string;
  status?: ContentStatus;
  filters?: Record<string, string | undefined>;
}

export interface CollectionSpec<Item extends Meta, In, Up> {
  /** For messages, e.g. 'destinations'. */
  name: string;
  input: z.ZodType<Fields<Item>, In>;
  update: z.ZodType<Fields<Item> & { version: number }, Up>;
  now: () => Date;
  newId: () => string;
  searchText: (item: Item) => string;
  sorts: Record<string, (a: Item, b: Item) => number>;
  defaultSort: string;
  /** Extra list filters, from `filters` in the query. */
  matches?: (item: Item, filters: Record<string, string>) => boolean;
  /** Paths of fields pointing at items that are not published; publishing is refused while any. */
  unpublishedDependencies?: (item: Item) => string[];
  /** True while something else points at the item; deleting is refused. */
  isReferenced?: (item: Item) => boolean;
  /** Published items point at this one: archiving it would break them (409 in_use). */
  hasPublishedDependants?: (item: Item) => boolean;
  /** Extra checks on create and update, e.g. that referenced ids exist. */
  check?: (fields: Fields<Item>, id: string | null) => FieldError[];
}

const normalise = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

export function validationError(issues: z.core.$ZodIssue[]): BackendError {
  return new BackendError(422, 'validation', {
    fields: issues.map((i) => ({
      path: i.path.map(String).join('.'),
      code: i.code,
      message: i.message,
    })),
  });
}

export function parseOr422<T>(schema: z.ZodType<T, unknown>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw validationError(result.error.issues);
  return result.data;
}

const copy = <T>(v: T): T => structuredClone(v);

export function paginate<T>(items: T[], page = 1, pageSize = 20): Page<T> {
  const total = items.length;
  const start = (page - 1) * pageSize;
  return {
    page,
    pageSize,
    total,
    totalPages: Math.ceil(total / pageSize),
    items: items.slice(start, start + pageSize),
  };
}

/** An in-memory, versioned collection with the CRUD rules of the admin API. */
export function createCollection<Item extends Meta, In, Up>(spec: CollectionSpec<Item, In, Up>) {
  const items = new Map<string, Item>();

  const notFound = () => new BackendError(404, 'not_found');
  function mustGet(id: string): Item {
    const item = items.get(id);
    if (!item) throw notFound();
    return item;
  }

  function slugOf(value: object): string | undefined {
    const slug = (value as { slug?: unknown }).slug;
    return typeof slug === 'string' ? slug : undefined;
  }

  function checkFields(fields: Fields<Item>, id: string | null): void {
    const slug = slugOf(fields);
    if (slug !== undefined) {
      for (const other of items.values()) {
        if (other.id !== id && slugOf(other) === slug) {
          throw new BackendError(409, 'slug_taken', {
            fields: [{ path: 'slug', code: 'slug_taken', message: 'This address is already used' }],
          });
        }
      }
    }
    const problems = spec.check?.(fields, id) ?? [];
    if (problems.length > 0) throw new BackendError(422, 'validation', { fields: problems });
  }

  function comparator(sort: string | undefined): (a: Item, b: Item) => number {
    const key = sort ?? spec.defaultSort;
    const desc = key.startsWith('-');
    const fn = spec.sorts[desc ? key.slice(1) : key];
    if (!fn) {
      throw new BackendError(422, 'validation', {
        fields: [{ path: 'sort', code: 'invalid_value', message: 'Unknown sort' }],
      });
    }
    return desc ? (a, b) => fn(b, a) : fn;
  }

  function touch(item: Item, actor: string | null): Item {
    return {
      ...item,
      version: item.version + 1,
      updatedAt: spec.now().toISOString(),
      updatedBy: actor,
    };
  }

  return {
    /** Live items, for other collections' checks. Do not mutate. */
    values: (): Item[] => [...items.values()],
    find: (id: string): Item | undefined => {
      const item = items.get(id);
      return item ? copy(item) : undefined;
    },
    /** Puts a seeded item in as is. */
    insert(item: Item): void {
      items.set(item.id, copy(item));
    },

    list(query: CollectionQuery = {}): Page<Item> {
      const cmp = comparator(query.sort);
      const filters = Object.fromEntries(
        Object.entries(query.filters ?? {}).filter(
          (e): e is [string, string] => typeof e[1] === 'string' && e[1] !== '',
        ),
      );
      const words = query.q ? normalise(query.q).split(/\s+/).filter(Boolean) : [];
      const found = [...items.values()]
        .filter((i) => !query.status || i.status === query.status)
        .filter((i) => !spec.matches || spec.matches(i, filters))
        .filter((i) => {
          if (words.length === 0) return true;
          const hay = normalise(spec.searchText(i));
          return words.every((w) => hay.includes(w));
        })
        .sort((a, b) => cmp(a, b) || a.id.localeCompare(b.id));
      return copy(paginate(found, query.page, query.pageSize));
    },

    get(id: string): Item {
      return copy(mustGet(id));
    },

    create(input: In, actor: string | null = null): Item {
      const fields = parseOr422(spec.input, input);
      const id = spec.newId();
      checkFields(fields, null);
      const at = spec.now().toISOString();
      const item = {
        ...fields,
        id,
        status: 'draft',
        version: 1,
        createdAt: at,
        updatedAt: at,
        publishedAt: null,
        createdBy: actor,
        updatedBy: actor,
      } as Item;
      items.set(id, item);
      return copy(item);
    },

    update(id: string, input: Up, actor: string | null = null): Item {
      const current = mustGet(id);
      const { version, ...fields } = parseOr422(spec.update, input);
      if (version !== current.version) {
        throw new BackendError(409, 'version_conflict', { current: copy(current) });
      }
      checkFields(fields as unknown as Fields<Item>, id);
      const next = touch({ ...current, ...fields }, actor);
      items.set(id, next);
      return copy(next);
    },

    transition(
      id: string,
      action: StatusAction,
      actor: string | null = null,
      version?: number,
    ): Item {
      const current = mustGet(id);
      if (version !== undefined && version !== current.version) {
        throw new BackendError(409, 'version_conflict', { current: copy(current) });
      }
      let status: ContentStatus;
      if (action === 'publish') {
        if (current.status === 'published') throw new BackendError(409, 'invalid_state');
        const deps = spec.unpublishedDependencies?.(current) ?? [];
        if (deps.length > 0) {
          throw new BackendError(422, 'unpublished_dependency', {
            fields: deps.map((path) => ({
              path,
              code: 'unpublished_dependency',
              message: 'Publish this first',
            })),
          });
        }
        status = 'published';
      } else if (action === 'unpublish') {
        if (current.status !== 'published') throw new BackendError(409, 'invalid_state');
        status = 'draft';
      } else {
        if (current.status === 'archived') throw new BackendError(409, 'invalid_state');
        if (spec.hasPublishedDependants?.(current)) throw new BackendError(409, 'in_use');
        status = 'archived';
      }
      const at = spec.now().toISOString();
      const next = touch(
        { ...current, status, publishedAt: status === 'published' ? at : current.publishedAt },
        actor,
      );
      items.set(id, next);
      return copy(next);
    },

    remove(id: string): void {
      const current = mustGet(id);
      if (current.publishedAt !== null || spec.isReferenced?.(current)) {
        throw new BackendError(409, 'in_use');
      }
      items.delete(id);
    },
  };
}

export type Collection<Item extends Meta, In, Up> = ReturnType<
  typeof createCollection<Item, In, Up>
>;
