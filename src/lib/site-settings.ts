/** Shared shapes for the site settings the owner edits in /admin/settings. */

export const SOCIAL_NAMES = [
  'facebook',
  'instagram',
  'youtube',
  'tiktok',
  'x',
  'tripadvisor',
] as const;
export type SocialName = (typeof SOCIAL_NAMES)[number];
export type SocialLink = { name: SocialName; url: string };

/** What public pages get from the settings: only these fields, already checked. */
export type PublicSettingsDto = {
  siteName: string;
  tagline: string;
  defaultSeo: { title: string; description: string };
  contact: { email?: string; phone?: string; whatsapp?: string; address?: string; hours?: string };
  social: SocialLink[];
  footerLinks: Array<{ label: string; href: string }>;
  footerAbout: string;
  emergencyNumbers: Array<{ label: string; number: string }>;
  notice: string | null;
  /** True while the settings are the mock's sample values, so pages can say so. */
  isSample: boolean;
};
