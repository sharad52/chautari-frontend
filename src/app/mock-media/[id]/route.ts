import { z } from 'zod';
import { getApi } from '@/server/api';
import { serverEnv } from '@/server/env';

/**
 * Mock mode only: serves images uploaded to the in-memory backend. With a
 * real backend, images come from MEDIA_HOST and this route always gives 404.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const file =
    serverEnv().apiMode === 'mock' && z.uuid().safeParse(id).success
      ? getApi().mockFiles?.get(id)
      : null;
  if (!file) return new Response('Not found', { status: 404 });
  return new Response(new Blob([file.data.slice()], { type: file.mimeType }), {
    headers: {
      'content-type': file.mimeType,
      'x-content-type-options': 'nosniff',
      'cache-control': 'public, max-age=3600',
      'content-security-policy': "default-src 'none'; sandbox",
    },
  });
}
