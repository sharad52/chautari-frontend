import { describe, expect, it } from 'vitest';
import { youtubeEmbedUrl, youtubeIdFrom, youtubeWatchUrl } from './youtube';

const ID = 'gFVL2DdbJgs';

describe('youtubeIdFrom', () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/watch?v=${ID}&t=42s`,
    `https://youtube.com/watch?feature=share&v=${ID}`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abc`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/embed/${ID}`,
    `https://www.youtube.com/live/${ID}`,
    `https://www.youtube-nocookie.com/embed/${ID}`,
    `  https://youtu.be/${ID}  `,
    ID,
  ])('reads the video id from %s', (input) => {
    expect(youtubeIdFrom(input)).toBe(ID);
  });

  it.each([
    '',
    'not a link',
    'https://vimeo.com/123456789',
    `https://evil.example/watch?v=${ID}`,
    `https://youtube.com.evil.example/watch?v=${ID}`,
    'https://www.youtube.com/watch?v=short',
    'https://www.youtube.com/@channel',
    `javascript:alert('${ID}')`,
    `ftp://youtu.be/${ID}`,
  ])('refuses %s', (input) => {
    expect(youtubeIdFrom(input)).toBeNull();
  });
});

describe('video addresses', () => {
  it('watches on YouTube and embeds from the no-cookie host', () => {
    expect(youtubeWatchUrl(ID)).toBe(`https://www.youtube.com/watch?v=${ID}`);
    expect(youtubeEmbedUrl(ID)).toBe(
      `https://www.youtube-nocookie.com/embed/${ID}?autoplay=1&rel=0`,
    );
  });
});
