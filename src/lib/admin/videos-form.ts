import { pageVideosSchema, type AdminSiteSettings } from '@/lib/schemas';
import { PAGE_VIDEO_KEYS, type PageVideoKey } from '@/lib/site-settings';
import { youtubeIdFrom, youtubeWatchUrl } from '@/lib/youtube';
import { fieldErrorsOf } from './field-messages';

export type PageVideos = AdminSiteSettings['pageVideos'];

/** What the form shows: a YouTube link and a title per menu page, empty for none. */
export type VideosFormValues = Record<PageVideoKey, { url: string; title: string }>;

export type VideosFormState =
  | { status: 'idle' }
  | { status: 'saved'; at: number }
  | { status: 'invalid'; values: VideosFormValues; fieldErrors: Record<string, string>; at: number }
  | { status: 'error'; message: string; at: number };

export function toVideosFormValues(videos: PageVideos): VideosFormValues {
  return Object.fromEntries(
    PAGE_VIDEO_KEYS.map((k) => {
      const v = videos[k];
      return [
        k,
        v ? { url: youtubeWatchUrl(v.youtubeId), title: v.title } : { url: '', title: '' },
      ];
    }),
  ) as VideosFormValues;
}

/**
 * Reads the page videos form (`destinations.url`, `destinations.title`, …).
 * A page with both fields empty has no video. Only the video id of a pasted
 * link is kept; a link that is not a YouTube video is refused on its field.
 */
export function parseVideosForm(fd: FormData): {
  values: VideosFormValues;
  result: { ok: true; pageVideos: PageVideos } | { ok: false; fieldErrors: Record<string, string> };
} {
  const str = (name: string) => {
    const v = fd.get(name);
    return typeof v === 'string' ? v : '';
  };
  const values = Object.fromEntries(
    PAGE_VIDEO_KEYS.map((k) => [k, { url: str(`${k}.url`).trim(), title: str(`${k}.title`) }]),
  ) as VideosFormValues;

  const parsed = pageVideosSchema.safeParse(
    Object.fromEntries(
      PAGE_VIDEO_KEYS.flatMap((k) => {
        const v = values[k];
        if (v.url === '' && v.title.trim() === '') return [];
        // An unreadable link goes on as it is, so the schema refuses it.
        return [[k, { youtubeId: youtubeIdFrom(v.url) ?? v.url, title: v.title }]];
      }),
    ),
  );
  if (parsed.success) return { values, result: { ok: true, pageVideos: parsed.data } };
  // The form asks for a link, so an error on the stored id belongs to that field.
  const fieldErrors = Object.fromEntries(
    Object.entries(fieldErrorsOf(parsed.error.issues)).map(([k, v]) => [
      k.replace(/\.youtubeId$/, '.url'),
      v,
    ]),
  );
  return { values, result: { ok: false, fieldErrors } };
}
