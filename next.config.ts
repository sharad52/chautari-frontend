import type { NextConfig } from 'next';
import { staticHeaders } from './src/server/security/headers';

const nextConfig: NextConfig = {
  // Cache Components stays off until the real backend exists (docs/plan.md §5).
  poweredByHeader: false,
  images: {
    // AVIF first: the smallest files for slow mobile connections.
    formats: ['image/avif', 'image/webp'],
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
