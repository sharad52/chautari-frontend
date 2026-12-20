import { z } from 'zod';

/** Dummy values, used until real ones are set. They point at example.com or at no one. */
export const contactDefaults = {
  NEXT_PUBLIC_CONTACT_EMAIL: 'hello@example.com',
  NEXT_PUBLIC_CONTACT_PHONE: '+977 000 000 0000',
  NEXT_PUBLIC_CONTACT_WHATSAPP: '+977 000 000 0000',
  NEXT_PUBLIC_CONTACT_ADDRESS: 'Thamel, Kathmandu, Nepal',
  NEXT_PUBLIC_CONTACT_HOURS: 'Sunday to Friday, 9 am to 5 pm, Nepal time',
  NEXT_PUBLIC_FACEBOOK_URL: 'https://example.com/facebook',
  NEXT_PUBLIC_INSTAGRAM_URL: 'https://example.com/instagram',
  NEXT_PUBLIC_YOUTUBE_URL: 'https://example.com/youtube',
  NEXT_PUBLIC_TIKTOK_URL: 'https://example.com/tiktok',
  NEXT_PUBLIC_X_URL: 'https://example.com/x',
  NEXT_PUBLIC_TRIPADVISOR_URL: 'https://example.com/tripadvisor',
} as const;

type Key = keyof typeof contactDefaults;

const phone = z.string().regex(/^\+[\d\s()-]{7,20}$/, {
  message: 'must start with + and the country code',
});
// Only web addresses: these go straight into links.
const link = z.url({ protocol: /^https?$/ });

/** Not set: the dummy value. Set but empty: hidden. Anything else must be valid. */
function withDefaults(raw: unknown): Partial<Record<Key, string>> {
  const given = raw as Partial<Record<Key, string>>;
  return Object.fromEntries(
    (Object.keys(contactDefaults) as Key[]).map((k) => {
      const value = given[k] ?? contactDefaults[k];
      return [k, value === '' ? undefined : value];
    }),
  );
}

export const contactSchema = z.preprocess(
  withDefaults,
  z.object({
    NEXT_PUBLIC_CONTACT_EMAIL: z.email().optional(),
    NEXT_PUBLIC_CONTACT_PHONE: phone.optional(),
    NEXT_PUBLIC_CONTACT_WHATSAPP: phone.optional(),
    NEXT_PUBLIC_CONTACT_ADDRESS: z.string().optional(),
    NEXT_PUBLIC_CONTACT_HOURS: z.string().optional(),
    NEXT_PUBLIC_FACEBOOK_URL: link.optional(),
    NEXT_PUBLIC_INSTAGRAM_URL: link.optional(),
    NEXT_PUBLIC_YOUTUBE_URL: link.optional(),
    NEXT_PUBLIC_TIKTOK_URL: link.optional(),
    NEXT_PUBLIC_X_URL: link.optional(),
    NEXT_PUBLIC_TRIPADVISOR_URL: link.optional(),
  }),
);

export type SocialName = 'facebook' | 'instagram' | 'youtube' | 'tiktok' | 'x' | 'tripadvisor';
export type SocialLink = { name: SocialName; url: string };

export type ContactDetails = {
  email?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  hours?: string;
  social: SocialLink[];
  /** True while any value shown is still a dummy one, so the page can say so. */
  isSample: boolean;
};

export function toContactDetails(e: z.output<typeof contactSchema>): ContactDetails {
  const social: Array<{ name: SocialName; url: string | undefined }> = [
    { name: 'facebook', url: e.NEXT_PUBLIC_FACEBOOK_URL },
    { name: 'instagram', url: e.NEXT_PUBLIC_INSTAGRAM_URL },
    { name: 'youtube', url: e.NEXT_PUBLIC_YOUTUBE_URL },
    { name: 'tiktok', url: e.NEXT_PUBLIC_TIKTOK_URL },
    { name: 'x', url: e.NEXT_PUBLIC_X_URL },
    { name: 'tripadvisor', url: e.NEXT_PUBLIC_TRIPADVISOR_URL },
  ];
  return {
    email: e.NEXT_PUBLIC_CONTACT_EMAIL,
    phone: e.NEXT_PUBLIC_CONTACT_PHONE,
    whatsapp: e.NEXT_PUBLIC_CONTACT_WHATSAPP,
    address: e.NEXT_PUBLIC_CONTACT_ADDRESS,
    hours: e.NEXT_PUBLIC_CONTACT_HOURS,
    social: social.filter((s): s is SocialLink => s.url !== undefined),
    isSample: (Object.keys(contactDefaults) as Key[]).some((k) => e[k] === contactDefaults[k]),
  };
}
