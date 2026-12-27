import { describe, expect, it } from 'vitest';
import { mediaImages } from './media';

describe('mediaImages', () => {
  it('allows only the photo host and folder', () => {
    const images = mediaImages('https://photos.example.com/chautari-media');
    expect(images.remotePatterns?.map(String)).toEqual([
      'https://photos.example.com/chautari-media/**',
    ]);
    expect(images.dangerouslyAllowLocalIP).toBeUndefined();
  });

  it('accepts an address with no folder or with a slash at the end', () => {
    expect(mediaImages('https://photos.example.com').remotePatterns?.map(String)).toEqual([
      'https://photos.example.com/**',
    ]);
    expect(mediaImages('https://photos.example.com/a/').remotePatterns?.map(String)).toEqual([
      'https://photos.example.com/a/**',
    ]);
  });

  it('lets the optimiser reach this computer only when the photos are on it', () => {
    expect(mediaImages('http://localhost:9000/m').dangerouslyAllowLocalIP).toBe(true);
    expect(mediaImages('http://127.0.0.1:9000/m').dangerouslyAllowLocalIP).toBe(true);
    for (const url of ['http://10.0.0.5/m', 'https://localhost.example.com/m']) {
      expect(mediaImages(url).dangerouslyAllowLocalIP).toBeUndefined();
    }
  });

  it('adds nothing without an address (the mock serves its own photos)', () => {
    expect(mediaImages(undefined)).toEqual({});
    expect(mediaImages('')).toEqual({});
  });
});
