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

/** The menu pages that can show a video in their header, in menu order. */
export const PAGE_VIDEO_KEYS = [
  'destinations',
  'packages',
  'whenToGo',
  'guides',
  'contact',
] as const;
export type PageVideoKey = (typeof PAGE_VIDEO_KEYS)[number];
export type PageVideo = { id: string; title: string };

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
  /** Menu pages with a video: the YouTube id and the title on the Watch button. */
  pageVideos: Partial<Record<PageVideoKey, PageVideo>>;
};
