import { z } from 'zod';

/**
 * The only place that reads environment variables. Everything is NEXT_PUBLIC_
 * because booking calls run in the browser. Each variable is read by its full
 * name so Next.js can inline it into client bundles.
 */
const emptyToUndefined = (v: unknown) => (v === '' ? undefined : v);

const schema = z
  .object({
    NEXT_PUBLIC_SITE_URL: z.preprocess(emptyToUndefined, z.url().default('http://localhost:3000')),
    NEXT_PUBLIC_API_MODE: z.preprocess(emptyToUndefined, z.enum(['mock', 'http']).default('mock')),
    NEXT_PUBLIC_API_BASE_URL: z.preprocess(emptyToUndefined, z.url().optional()),
    NEXT_PUBLIC_MAP_TILE_URL: z.preprocess(
      emptyToUndefined,
      z
        .string()
        .refine((s) => ['{z}', '{x}', '{y}'].every((p) => s.includes(p)), {
          message: 'must contain {z}, {x} and {y}',
        })
        .default('https://tile.openstreetmap.org/{z}/{x}/{y}.png'),
    ),
  })
  .refine((e) => e.NEXT_PUBLIC_API_MODE !== 'http' || e.NEXT_PUBLIC_API_BASE_URL, {
    message: 'NEXT_PUBLIC_API_BASE_URL is required when NEXT_PUBLIC_API_MODE=http',
    path: ['NEXT_PUBLIC_API_BASE_URL'],
  });

const parsed = schema.safeParse({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_API_MODE: process.env.NEXT_PUBLIC_API_MODE,
  NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
  NEXT_PUBLIC_MAP_TILE_URL: process.env.NEXT_PUBLIC_MAP_TILE_URL,
});

if (!parsed.success) {
  throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
}

export const env = {
  siteUrl: parsed.data.NEXT_PUBLIC_SITE_URL,
  apiMode: parsed.data.NEXT_PUBLIC_API_MODE,
  apiBaseUrl: parsed.data.NEXT_PUBLIC_API_BASE_URL,
  mapTileUrl: parsed.data.NEXT_PUBLIC_MAP_TILE_URL,
} as const;
