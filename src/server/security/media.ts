import type { NextConfig } from 'next';

/**
 * Which photos next/image may fetch (MEDIA_URL: the public address of the
 * backend's photo storage). Pure, with no `server-only` and no `@/` imports,
 * because next.config.ts loads it. Proxy allows the same host in the CSP.
 */
export function mediaImages(mediaUrl: string | undefined): NonNullable<NextConfig['images']> {
  if (!mediaUrl) return {};
  const pattern = new URL(`${mediaUrl.replace(/\/+$/, '')}/**`);
  // Storage on this computer (development, e2e). Never set for a real host:
  // it would let the optimiser reach the private network.
  const isLocal = ['localhost', '127.0.0.1'].includes(pattern.hostname);
  return {
    remotePatterns: [pattern],
    ...(isLocal ? { dangerouslyAllowLocalIP: true } : {}),
  };
}
