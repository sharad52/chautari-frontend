import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BackendError } from '@/server/api/errors';
import { memoryJar, testEnv } from '@/server/session/test-helpers';

const upload = vi.fn();
vi.mock('next/headers', () => ({
  cookies: async () => memoryJar(),
  headers: async () => new Headers(),
}));
vi.mock('@/server/env', () => ({ serverEnv: () => testEnv }));
vi.mock('@/server/api', () => ({
  getApi: () => ({ admin: { media: { upload } } }),
  isBackendError: (e: unknown) => e instanceof BackendError,
}));

const { declaredTooLarge, forwardUpload } = await import('./upload');

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const form = (file: Blob | string, name = 'photo.png', alt?: string) => {
  const f = new FormData();
  if (typeof file === 'string') f.set('file', file);
  else f.set('file', new File([file], name, { type: file.type }));
  if (alt) f.set('alt', alt);
  return f;
};
const stored = {
  id: 'm1',
  url: '/mock-media/m1',
  defaultAlt: 'Prayer flags',
  width: 800,
  height: 600,
  bytes: 99,
  filename: 'x',
};

beforeEach(() => upload.mockReset());

describe('declaredTooLarge', () => {
  it('refuses a body that announces more than 10 MB plus the envelope', () => {
    expect(declaredTooLarge(new Headers({ 'content-length': String(11 * 1024 * 1024) }))).toBe(
      true,
    );
    expect(declaredTooLarge(new Headers({ 'content-length': '5000' }))).toBe(false);
  });
});

describe('forwardUpload', () => {
  it('sends a real image on and returns only the picker fields', async () => {
    upload.mockResolvedValue(stored);
    const r = await forwardUpload(
      'tok',
      form(new Blob([PNG], { type: 'image/png' }), 'photo.png', 'Prayer flags'),
    );
    expect(r).toEqual({
      ok: true,
      image: { mediaId: 'm1', src: '/mock-media/m1', alt: 'Prayer flags', width: 800, height: 600 },
    });
    expect(upload).toHaveBeenCalledWith(
      'tok',
      expect.objectContaining({ filename: 'photo.png', defaultAlt: 'Prayer flags' }),
    );
  });

  it('never sends an SVG, even one named .png', async () => {
    const r = await forwardUpload('tok', form(new Blob(['<svg/>'], { type: 'image/png' })));
    expect(r).toEqual({ ok: false, status: 422, code: 'bad_type' });
    expect(upload).not.toHaveBeenCalled();
  });

  it('refuses a form without a file', async () => {
    expect(await forwardUpload('tok', form('not a file'))).toMatchObject({
      ok: false,
      code: 'bad_type',
    });
  });

  it('turns backend refusals into plain codes', async () => {
    const png = () => form(new Blob([PNG], { type: 'image/png' }));
    upload.mockRejectedValueOnce(new BackendError(413, 'payload_too_large'));
    expect(await forwardUpload('tok', png())).toMatchObject({ code: 'too_large' });
    upload.mockRejectedValueOnce(new BackendError(429, 'rate_limited'));
    expect(await forwardUpload('tok', png())).toMatchObject({ code: 'rate_limited' });
    upload.mockRejectedValueOnce(new BackendError(503, 'server'));
    expect(await forwardUpload('tok', png())).toMatchObject({ status: 502, code: 'failed' });
  });
});
