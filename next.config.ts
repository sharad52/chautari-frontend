import type { NextConfig } from 'next';
import { staticHeaders } from './src/server/security/headers';
import { mediaImages } from './src/server/security/media';

const nextConfig: NextConfig = {
  // Cache Components stays off until the real backend exists (docs/plan.md §5).
  poweredByHeader: false,
  images: {
    // AVIF first: the smallest files for slow mobile connections.
    formats: ['image/avif', 'image/webp'],
    // The backend's photos. Read when the site is built, like the rest of this file.
    ...mediaImages(process.env.MEDIA_URL),
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  async headers() {
    return [
      // The CSP is set per request in src/proxy.ts.
      { source: '/:path*', headers: staticHeaders(process.env.NODE_ENV === 'production') },
      { source: '/admin/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ];
  },
};

export default nextConfig;
