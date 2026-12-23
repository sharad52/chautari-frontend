import 'server-only';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getDictionary } from '@/i18n';
import {
  IDS_OF,
  parseSectionForm,
  toSectionFormValues,
  type SectionFormState,
  type SectionFormValues,
} from '@/lib/admin/homepage-form';
import {
  homepageOrderRequestSchema,
  homepageSectionTypeSchema,
  type ContentStatus,
  type HomepageSectionType,
} from '@/lib/schemas';
import { getApi, isBackendError } from '@/server/api';
import { assertSameOrigin } from '@/server/security/csrf';
import { requireSuperadmin } from '@/server/session/admin';

const admin = getDictionary('en').admin;
const l = admin.homepage;

export const sectionName = (type: HomepageSectionType): string => admin.homepageSections[type];

export type HomepageRow = {
  type: HomepageSectionType;
  name: string;
  visible: boolean;
  version: number;
};

export async function loadHomepageRows(token: string): Promise<HomepageRow[]> {
  const sections = await getApi().admin.homepage.get(token);
  return [...sections]
    .sort((a, b) => a.position - b.position)
    .map((s) => ({
      type: s.type,
      name: sectionName(s.type),
      visible: s.visible,
      version: s.version,
    }));
}

export type PickOption = { value: string; label: string };

export type SectionDetail = {
  type: HomepageSectionType;
  name: string;
  version: number;
  visible: boolean;
  values: SectionFormValues;
  /** Choices for the destinations, testimonials or questions a section shows. */
  options: PickOption[];
};

const labelled = (name: string, status: ContentStatus): PickOption['label'] =>
  status === 'published' ? name : l.fields.unpublished(name, admin.status[status]);

async function pickOptions(token: string, type: HomepageSectionType): Promise<PickOption[]> {
  const api = getApi().admin;
  const query = { pageSize: 100 } as const;
  switch (IDS_OF[type]) {
    case 'destinationIds':
      return (await api.destinations.list(token, { ...query, sort: 'name' })).items.map((d) => ({
        value: d.id,
        label: labelled(d.name, d.status),
      }));
    case 'testimonialIds':
      return (await api.testimonials.list(token, query)).items.map((x) => ({
        value: x.id,
        label: labelled(x.authorName, x.status),
      }));
    case 'faqIds':
      return (await api.faqs.list(token, { ...query, filters: { scope: 'general' } })).items.map(
        (f) => ({ value: f.id, label: labelled(f.question, f.status) }),
      );
    default:
      return [];
  }
}

export async function loadSection(
  token: string,
  type: HomepageSectionType,
): Promise<SectionDetail | null> {
  const [sections, options] = await Promise.all([
    getApi().admin.homepage.get(token),
    pickOptions(token, type),
  ]);
  const s = sections.find((x) => x.type === type);
  if (!s) return null;
  return {
    type,
    name: sectionName(type),
    version: s.version,
    visible: s.visible,
    values: toSectionFormValues(s),
    options,
  };
}

const versionSchema = z.coerce.number().int().min(1);

/** Save one section's fields. Origin → type and version → session → fields → backend. */
export async function runSaveSection(form: FormData): Promise<SectionFormState> {
  await assertSameOrigin();
  const type = homepageSectionTypeSchema.safeParse(form.get('type'));
  const version = versionSchema.safeParse(form.get('version'));
  if (!type.success || !version.success)
    return { status: 'error', message: l.errors.general, at: Date.now() };
  const { accessToken } = await requireSuperadmin(`/admin/homepage/${type.data}`);
  const { values, result } = parseSectionForm(type.data, form);
  if (!result.ok)
    return { status: 'invalid', values, fieldErrors: result.fieldErrors, at: Date.now() };
  try {
    await getApi().admin.homepage.updateSection(accessToken, type.data, {
      version: version.data,
      data: result.data,
    });
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (e.status === 422 && e.fields?.length) {
      const fieldErrors = Object.fromEntries(
        e.fields.map((f) => [f.path.replace(/^data\./, ''), f.message]),
      );
      return { status: 'invalid', values, fieldErrors, at: Date.now() };
    }
    const message = e.code === 'version_conflict' ? l.errors.conflict : l.errors.general;
    return { status: 'error', message, at: Date.now() };
  }
  revalidatePath('/');
  revalidatePath('/admin/homepage');
  revalidatePath(`/admin/homepage/${type.data}`);
  return { status: 'saved', at: Date.now() };
}

export type HomepageOrderState =
  | { status: 'idle' }
  | { status: 'saved'; at: number }
  | { status: 'conflict'; at: number }
  | { status: 'error'; message: string; at: number };

/**
 * Save the order and which sections show, with each section's version, so an
 * order built on a stale page is refused whole. Origin → session → fields → backend.
 */
export async function runSaveHomepageOrder(form: FormData): Promise<HomepageOrderState> {
  await assertSameOrigin();
  const { accessToken } = await requireSuperadmin('/admin/homepage');
  const types = form.getAll('types');
  const versions = form.getAll('versions');
  const shown = new Set(form.getAll('visible'));
  const parsed = homepageOrderRequestSchema.safeParse({
    sections: types.map((type, i) => ({
      type,
      visible: shown.has(type),
      version: Number(versions[i]),
    })),
  });
  if (!parsed.success) return { status: 'error', message: l.errors.general, at: Date.now() };
  try {
    await getApi().admin.homepage.order(accessToken, parsed.data);
  } catch (e) {
    if (!isBackendError(e)) throw e;
    if (e.code === 'version_conflict') return { status: 'conflict', at: Date.now() };
    return { status: 'error', message: l.errors.general, at: Date.now() };
  }
  revalidatePath('/');
  revalidatePath('/admin/homepage');
  return { status: 'saved', at: Date.now() };
}
