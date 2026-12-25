import {
  siteSettingsUpdateSchema,
  type AdminSiteSettings,
  type ImageRef,
  type SiteSettingsUpdate,
} from '@/lib/schemas';
import {
  PAGE_VIDEO_KEYS,
  SOCIAL_NAMES,
  type PageVideoKey,
  type SocialName,
} from '@/lib/site-settings';
import { youtubeIdFrom, youtubeWatchUrl } from '@/lib/youtube';
import { fieldErrorsOf } from './field-messages';
import { formReader } from './form-read';

type Row<K extends string> = Record<K, string>;

export type SettingsFormValues = {
  siteName: string;
  tagline: string;
  logo: ImageRef | null;
  seoTitle: string;
  seoDescription: string;
  contact: Row<'email' | 'phone' | 'whatsapp' | 'address' | 'hours'>;
  social: Row<SocialName>;
  footerAbout: string;
  footerLinks: Array<Row<'label' | 'href'>>;
  emergencyNumbers: Array<Row<'label' | 'number'>>;
  regions: Array<Row<'id' | 'slug' | 'name' | 'summary'>>;
  notice: string;
  pageVideos: Record<PageVideoKey, Row<'url' | 'title'>>;
};

export type SettingsFormState =
  | { status: 'idle' }
  | { status: 'saved'; at: number }
  | {
      status: 'invalid';
      values: SettingsFormValues;
      fieldErrors: Record<string, string>;
      at: number;
    }
  | { status: 'error'; message: string; at: number };

/** What the form does not edit but the backend needs back: the version and the header nav (D5: in code). */
export type SettingsCarry = {
  version: number;
  navLinks: SiteSettingsUpdate['navLinks'];
  ogImageId?: string | null;
};

export const SETTINGS_LIMITS = {
  footerLinks: 12,
  emergencyNumbers: 6,
  regions: 20,
} as const;

const CONTACT_KEYS = ['email', 'phone', 'whatsapp', 'address', 'hours'] as const;

/** Spaces, brackets and dashes are how people write numbers; the stored form has none. */
const compactPhone = (s: string) => s.replace(/[\s().-]/g, '');

export function toSettingsFormValues(
  s: Omit<AdminSiteSettings, 'version' | 'updatedAt' | 'updatedBy'>,
): SettingsFormValues {
  return {
    siteName: s.siteName,
    tagline: s.tagline,
    logo: s.logo,
    seoTitle: s.defaultSeo.title,
    seoDescription: s.defaultSeo.description,
    contact: Object.fromEntries(CONTACT_KEYS.map((k) => [k, s.contact[k] ?? ''])) as Row<
      (typeof CONTACT_KEYS)[number]
    >,
    social: Object.fromEntries(SOCIAL_NAMES.map((k) => [k, s.social[k] ?? ''])) as Row<SocialName>,
    footerAbout: s.footerAbout,
    footerLinks: s.footerLinks.map((l) => ({ label: l.label, href: l.href })),
    emergencyNumbers: s.emergencyNumbers.map((n) => ({ label: n.label, number: n.number })),
    regions: [...s.regions]
      .sort((a, b) => a.position - b.position)
      .map((r) => ({ id: r.id, slug: r.slug, name: r.name, summary: r.summary })),
    notice: s.notice ?? '',
    pageVideos: Object.fromEntries(
      PAGE_VIDEO_KEYS.map((k) => {
        const v = s.pageVideos[k];
        return [
          k,
          v ? { url: youtubeWatchUrl(v.youtubeId), title: v.title } : { url: '', title: '' },
        ];
      }),
    ) as SettingsFormValues['pageVideos'],
  };
}

/**
 * Reads the settings form. Field names are API paths (`footerLinks.2.href`),
 * so the schema's errors land on the right input. Rows left wholly empty are
 * dropped; a new region gets its id here, on the server. Links are checked by
 * the shared schema: https or a path on this site, never javascript: or data:.
 */
export function parseSettingsForm(
  fd: FormData,
  carry: SettingsCarry,
): {
  values: SettingsFormValues;
  result:
    { ok: true; input: SiteSettingsUpdate } | { ok: false; fieldErrors: Record<string, string> };
} {
  const { str, image, indexes } = formReader(fd);
  const rows = <K extends string>(prefix: string, keys: readonly K[], max: number) =>
    indexes(prefix, keys[0] ?? '', max)
      .map((i) => Object.fromEntries(keys.map((k) => [k, str(`${prefix}.${i}.${k}`)])) as Row<K>)
      .filter((r) => keys.some((k) => k !== 'id' && r[k].trim() !== ''));

  const values: SettingsFormValues = {
    siteName: str('siteName'),
    tagline: str('tagline'),
    logo: image('logo'),
    seoTitle: str('defaultSeo.title'),
    seoDescription: str('defaultSeo.description'),
    contact: Object.fromEntries(CONTACT_KEYS.map((k) => [k, str(`contact.${k}`).trim()])) as Row<
      (typeof CONTACT_KEYS)[number]
    >,
    social: Object.fromEntries(
      SOCIAL_NAMES.map((k) => [k, str(`social.${k}`).trim()]),
    ) as Row<SocialName>,
    footerAbout: str('footerAbout'),
    footerLinks: rows('footerLinks', ['label', 'href'], SETTINGS_LIMITS.footerLinks + 1),
    emergencyNumbers: rows(
      'emergencyNumbers',
      ['label', 'number'],
      SETTINGS_LIMITS.emergencyNumbers + 1,
    ),
    regions: rows('regions', ['slug', 'name', 'summary', 'id'], SETTINGS_LIMITS.regions + 1),
    notice: str('notice'),
    pageVideos: Object.fromEntries(
      PAGE_VIDEO_KEYS.map((k) => [
        k,
        { url: str(`pageVideos.${k}.url`).trim(), title: str(`pageVideos.${k}.title`) },
      ]),
    ) as SettingsFormValues['pageVideos'],
  };

  const c = values.contact;
  const optional = (v: string) => (v === '' ? undefined : v);
  const parsed = siteSettingsUpdateSchema.safeParse({
    version: carry.version,
    siteName: values.siteName,
    tagline: values.tagline,
    logo: values.logo,
    defaultSeo: {
      title: values.seoTitle,
      description: values.seoDescription,
      ...(carry.ogImageId !== undefined ? { ogImageId: carry.ogImageId } : {}),
    },
    contact: Object.fromEntries(
      Object.entries({
        email: optional(c.email),
        phone: optional(compactPhone(c.phone)),
        whatsapp: optional(compactPhone(c.whatsapp)),
        address: optional(c.address),
        hours: optional(c.hours),
      }).filter(([, v]) => v !== undefined),
    ),
    social: Object.fromEntries(
      SOCIAL_NAMES.flatMap((k) => (values.social[k] ? [[k, values.social[k]]] : [])),
    ),
    navLinks: carry.navLinks,
    footerLinks: values.footerLinks.map((l) => ({ label: l.label.trim(), href: l.href.trim() })),
    footerAbout: values.footerAbout,
    emergencyNumbers: values.emergencyNumbers.map((n) => ({
      label: n.label.trim(),
      number: n.number.replace(/\s/g, ''),
    })),
    regions: values.regions.map((r, position) => ({
      id: r.id === '' ? crypto.randomUUID() : r.id,
      slug: r.slug.trim(),
      name: r.name.trim(),
      summary: r.summary,
      position,
    })),
    notice: values.notice.trim() === '' ? null : values.notice,
    // A page with neither field filled has no video. A link that is not a
    // YouTube video goes on as it is, so the schema refuses it.
    pageVideos: Object.fromEntries(
      PAGE_VIDEO_KEYS.flatMap((k) => {
        const v = values.pageVideos[k];
        if (v.url === '' && v.title.trim() === '') return [];
        return [[k, { youtubeId: youtubeIdFrom(v.url) ?? v.url, title: v.title }]];
      }),
    ),
  });
  if (parsed.success) return { values, result: { ok: true, input: parsed.data } };
  // The form asks for a link, so an error on the stored id belongs to that field.
  const fieldErrors = Object.fromEntries(
    Object.entries(fieldErrorsOf(parsed.error.issues)).map(([k, v]) => [
      k.replace(/^(pageVideos\.\w+)\.youtubeId$/, '$1.url'),
      v,
    ]),
  );
  return { values, result: { ok: false, fieldErrors } };
}
