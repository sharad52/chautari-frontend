import { describe, expect, it } from 'vitest';
import { checkUpload, imageSize, sniffImageType } from './image-type';

const bytes = (...parts: Array<number[] | string>) =>
  Uint8Array.from(
    parts.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)),
  );

const PNG = bytes(
  [0x89],
  'PNG',
  [0x0d, 0x0a, 0x1a, 0x0a],
  [0, 0, 0, 13],
  'IHDR',
  [0, 0, 3, 0x20],
  [0, 0, 2, 0x58],
);
const JPEG = bytes(
  [0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0],
  [0xff, 0xc0, 0, 17, 8],
  [0x01, 0xe0],
  [0x02, 0x80],
);
const WEBP = bytes(
  'RIFF',
  [0, 0, 0, 0],
  'WEBP',
  'VP8X',
  [10, 0, 0, 0],
  [0, 0, 0, 0],
  [0x7f, 0x02, 0x00],
  [0xdf, 0x01, 0x00],
);
const AVIF = bytes([0, 0, 0, 0x1c], 'ftyp', 'avif', [0, 0, 0, 0]);
const SVG = bytes('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
const GIF = bytes('GIF89a');

describe('sniffImageType', () => {
  it('knows JPEG, PNG, WebP and AVIF by their first bytes', () => {
    expect(sniffImageType(JPEG)).toBe('image/jpeg');
    expect(sniffImageType(PNG)).toBe('image/png');
    expect(sniffImageType(WEBP)).toBe('image/webp');
    expect(sniffImageType(AVIF)).toBe('image/avif');
  });
  it('refuses SVG, GIF and anything else', () => {
    expect(sniffImageType(SVG)).toBeNull();
    expect(sniffImageType(GIF)).toBeNull();
    expect(sniffImageType(new Uint8Array())).toBeNull();
  });
});

describe('imageSize', () => {
  it('reads width and height where it can', () => {
    expect(imageSize(PNG)).toEqual({ width: 800, height: 600 });
    expect(imageSize(JPEG)).toEqual({ width: 640, height: 480 });
    expect(imageSize(WEBP)).toEqual({ width: 640, height: 480 });
    expect(imageSize(AVIF)).toBeNull();
  });
});

describe('checkUpload', () => {
  it('accepts an image whose bytes match an allowed type', () => {
    expect(checkUpload({ type: 'image/png', size: 2000, head: PNG })).toEqual({
      ok: true,
      mimeType: 'image/png',
    });
  });
  it('refuses a file over 10 MB', () => {
    expect(checkUpload({ type: 'image/jpeg', size: 10 * 1024 * 1024 + 1, head: JPEG })).toEqual({
      ok: false,
      code: 'too_large',
    });
  });
  it('refuses SVG even when it claims to be a JPEG', () => {
    expect(checkUpload({ type: 'image/jpeg', size: 100, head: SVG })).toEqual({
      ok: false,
      code: 'bad_type',
    });
    expect(checkUpload({ type: 'image/svg+xml', size: 100, head: PNG })).toEqual({
      ok: false,
      code: 'bad_type',
    });
  });
  it('refuses an empty file', () => {
    expect(checkUpload({ type: 'image/png', size: 0, head: new Uint8Array() })).toEqual({
      ok: false,
      code: 'empty',
    });
  });
});
