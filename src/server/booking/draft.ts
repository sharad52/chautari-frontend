import 'server-only';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import { bookingNumberSchema, leadTravellerSchema, quoteSchema } from '@/lib/schemas';
import { serverEnv } from '@/server/env';

/**
 * The booking being filled in, between the steps. The contract has no call to
 * read a quote back, so the server keeps the quote it was given, with the
 * traveller's details, in one cookie that is encrypted and authenticated
 * (AES-256-GCM): the browser can neither read nor change it, and it lives only
 * as long as a quote and its payment window. Nothing in it is trusted for
 * money: the backend books from its own stored quote.
 */

export const draftSchema = z.object({
  v: z.literal(1),
  visitorId: z.string(),
  slug: z.string(),
  quote: quoteSchema,
  traveller: leadTravellerSchema.optional(),
  note: z.string().max(1000).optional(),
  /** Set once the booking is made: going back then leads on to payment, never to a second booking. */
  bookingNumber: bookingNumberSchema.optional(),
});
export type BookingDraft = z.infer<typeof draftSchema>;

/** 30 minutes: the quote's 15 plus the 15 to pay. */
export const DRAFT_MAX_AGE = 30 * 60;

const keyFrom = (secret: string) =>
  createHash('sha256').update(`hst-booking-draft:${secret}`).digest();

export function sealDraft(draft: BookingDraft, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', keyFrom(secret), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(draft), 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((b) => b.toString('base64url')).join('.');
}

/** The draft, or null when the cookie is missing, changed, made with another secret or malformed. */
export function openDraft(value: string | undefined, secret: string): BookingDraft | null {
  if (!value || value.length > 6000) return null;
  const [iv, tag, body, extra] = value.split('.');
  if (!iv || !tag || !body || extra !== undefined) return null;
  try {
    const decipher = createDecipheriv('aes-256-gcm', keyFrom(secret), Buffer.from(iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    const text = Buffer.concat([
      decipher.update(Buffer.from(body, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
    const parsed = draftSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

const cookieName = () => `${serverEnv().isProduction ? '__Host-' : ''}hst_booking`;

/** This visitor's draft for this package, or null. */
export async function readDraft(visitorId: string, slug: string): Promise<BookingDraft | null> {
  const draft = openDraft((await cookies()).get(cookieName())?.value, serverEnv().csrfSecret);
  return draft && draft.visitorId === visitorId && draft.slug === slug ? draft : null;
}

/** Server Functions only (cookies can be set there, not while rendering). */
export async function writeDraft(draft: BookingDraft): Promise<void> {
  const env = serverEnv();
  (await cookies()).set(cookieName(), sealDraft(draft, env.csrfSecret), {
    httpOnly: true,
    secure: env.isProduction || env.siteUrl.startsWith('https:'),
    path: '/',
    sameSite: 'lax',
    maxAge: DRAFT_MAX_AGE,
  });
}

export async function clearDraft(): Promise<void> {
  (await cookies()).delete(cookieName());
}
