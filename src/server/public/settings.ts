import 'server-only';
import { cache } from 'react';
import { getDictionary } from '@/i18n';
import { isHttpsUrl, isInternalPath } from '@/lib/schemas';
import { PAGE_VIDEO_KEYS, SOCIAL_NAMES, type PublicSettingsDto } from '@/lib/site-settings';
import { YOUTUBE_ID } from '@/lib/youtube';
import { getApi } from '@/server/api';

const t = getDictionary('en');

/** Used when the backend cannot be reached: the site still renders, without contact details. */
function fallback(): PublicSettingsDto {
  return {
    siteName: t.site.name,
    tagline: t.site.tagline,
    defaultSeo: { title: `${t.site.name}: ${t.site.tagline}`, description: t.site.description },
    contact: {},
    social: [],
    footerLinks: [],
    footerAbout: t.footer.about,
    emergencyNumbers: t.contact.urgent.numbers.map((n) => ({ ...n })),
    notice: null,
    pageVideos: {},
  };
}

/**
 * The public site settings, once per request. Links are checked again here
 * (defence in depth): only https or paths on this site reach a page.
 */
export const getSiteSettings = cache(async (): Promise<PublicSettingsDto> => {
  try {
    const s = await getApi().public.siteSettings();
    return {
      siteName: s.siteName,
      tagline: s.tagline,
      defaultSeo: { title: s.defaultSeo.title, description: s.defaultSeo.description },
      contact: { ...s.contact },
      social: SOCIAL_NAMES.flatMap((name) => {
        const url = s.social[name];
        return url && isHttpsUrl(url) ? [{ name, url }] : [];
      }),
      footerLinks: s.footerLinks.filter((l) => isHttpsUrl(l.href) || isInternalPath(l.href)),
      footerAbout: s.footerAbout || t.footer.about,
      emergencyNumbers: s.emergencyNumbers.map((n) => ({ label: n.label, number: n.number })),
      notice: s.notice,
      // Only a well-formed id reaches a page (defence in depth, like the links).
      pageVideos: Object.fromEntries(
        PAGE_VIDEO_KEYS.flatMap((key) => {
          const v = s.pageVideos[key];
          return v && YOUTUBE_ID.test(v.youtubeId)
            ? [[key, { id: v.youtubeId, title: v.title }]]
            : [];
        }),
      ),
    };
  } catch {
    return fallback();
  }
});
