import { describe, expect, it, vi } from 'vitest';
import { createUploader } from './imageUpload';

const image = { mediaId: 'm9', src: '/mock-media/m9', alt: '', width: 10, height: 10 };
const png = () => new File([new Uint8Array([0x89, 0x50])], 'a.png', { type: 'image/png' });

describe('createUploader', () => {
  it('posts the file with a fresh CSRF token and returns the new image', async () => {
    const fetchImpl = vi.fn(async () => Response.json(image, { status: 201 }));
    const upload = createUploader(async () => 'tok-1', fetchImpl);
    expect(await upload(png())).toEqual({ ok: true, image });
    expect(fetchImpl).toHaveBeenCalledWith(
      '/admin/media/upload',
      expect.objectContaining({ method: 'POST', headers: { 'x-csrf-token': 'tok-1' } }),
    );
  });

  it('stops SVG and large files before sending anything', async () => {
    const fetchImpl = vi.fn();
    const upload = createUploader(async () => 'tok', fetchImpl);
    expect(await upload(new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' }))).toEqual({
      ok: false,
      code: 'bad_type',
    });
    const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'b.png', { type: 'image/png' });
    expect(await upload(big)).toEqual({ ok: false, code: 'too_large' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('passes on the server code, and only known codes', async () => {
    const reply = (body: unknown, status: number) =>
      vi.fn(async () => Response.json(body, { status }));
    expect(
      await createUploader(async () => 't', reply({ error: 'rate_limited' }, 429))(png()),
    ).toEqual({ ok: false, code: 'rate_limited' });
    expect(await createUploader(async () => 't', reply({ error: '<script>' }, 500))(png())).toEqual(
      { ok: false, code: 'failed' },
    );
    const offline = vi.fn(async () => {
      throw new TypeError('offline');
    });
    expect(await createUploader(async () => 't', offline)(png())).toEqual({
      ok: false,
      code: 'failed',
    });
  });
});
