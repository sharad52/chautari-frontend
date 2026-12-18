import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Cache Components stays off until the real backend exists (docs/plan.md §5).
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
