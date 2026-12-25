/**
 * YouTube videos are stored as their 11-character id, never as a link, so a
 * page can only ever embed a YouTube video from the no-cookie host.
 */

export const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

const HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);
const PATH_ID = /^\/(?:embed|shorts|live)\/([^/]+)\/?$/;

/** The video id in a YouTube link (or a bare id), or null for anything else. */
export function youtubeIdFrom(input: string): string | null {
  const text = input.trim();
  if (YOUTUBE_ID.test(text)) return text;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if ((url.protocol !== 'https:' && url.protocol !== 'http:') || !HOSTS.has(url.hostname)) {
    return null;
  }
  const id =
    url.hostname === 'youtu.be'
      ? url.pathname.slice(1).replace(/\/$/, '')
      : url.pathname === '/watch'
        ? (url.searchParams.get('v') ?? '')
        : (PATH_ID.exec(url.pathname)?.[1] ?? '');
  return YOUTUBE_ID.test(id) ? id : null;
}

export const youtubeWatchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;

/** Starts playing on open, and suggests only videos from the same channel at the end. */
export const youtubeEmbedUrl = (id: string) =>
  `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;

export const YOUTUBE_EMBED_ORIGIN = 'https://www.youtube-nocookie.com';
