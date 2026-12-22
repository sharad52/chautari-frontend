import { z } from 'zod';
import { contactSchema, toContactDetails } from './contact-env';

/**
 * Public settings, safe in the browser bundle. Each variable is read by its
 * full name so Next.js can inline it. Secrets and the backend URL are never
 * here: they are server-only, in src/server/env.ts.
 */
const emptyToUndefined = (v: unknown) => (v === '' ? undefined : v);

const schema = z.object({
  NEXT_PUBLIC_SITE_URL: z.preprocess(emptyToUndefined, z.url().default('http://localhost:3000')),
  NEXT_PUBLIC_MAP_TILE_URL: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .refine((s) => ['{z}', '{x}', '{y}'].every((p) => s.includes(p)), {
        message: 'must contain {z}, {x} and {y}',
      })
      .default('https://tile.openstreetmap.org/{z}/{x}/{y}.png'),
  ),
});

const parsed = schema.safeParse({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_MAP_TILE_URL: process.env.NEXT_PUBLIC_MAP_TILE_URL,
});

const contact = contactSchema.safeParse({
  NEXT_PUBLIC_CONTACT_EMAIL: process.env.NEXT_PUBLIC_CONTACT_EMAIL,
  NEXT_PUBLIC_CONTACT_PHONE: process.env.NEXT_PUBLIC_CONTACT_PHONE,
  NEXT_PUBLIC_CONTACT_WHATSAPP: process.env.NEXT_PUBLIC_CONTACT_WHATSAPP,
  NEXT_PUBLIC_CONTACT_ADDRESS: process.env.NEXT_PUBLIC_CONTACT_ADDRESS,
  NEXT_PUBLIC_CONTACT_HOURS: process.env.NEXT_PUBLIC_CONTACT_HOURS,
  NEXT_PUBLIC_FACEBOOK_URL: process.env.NEXT_PUBLIC_FACEBOOK_URL,
  NEXT_PUBLIC_INSTAGRAM_URL: process.env.NEXT_PUBLIC_INSTAGRAM_URL,
  NEXT_PUBLIC_YOUTUBE_URL: process.env.NEXT_PUBLIC_YOUTUBE_URL,
  NEXT_PUBLIC_TIKTOK_URL: process.env.NEXT_PUBLIC_TIKTOK_URL,
  NEXT_PUBLIC_X_URL: process.env.NEXT_PUBLIC_X_URL,
  NEXT_PUBLIC_TRIPADVISOR_URL: process.env.NEXT_PUBLIC_TRIPADVISOR_URL,
});

if (!contact.success) {
  throw new Error(`Invalid environment variables:\n${z.prettifyError(contact.error)}`);
}
if (!parsed.success) {
  throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
}

export const env = {
  siteUrl: parsed.data.NEXT_PUBLIC_SITE_URL,
  mapTileUrl: parsed.data.NEXT_PUBLIC_MAP_TILE_URL,
  contact: toContactDetails(contact.data),
} as const;
