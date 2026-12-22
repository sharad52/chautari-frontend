import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const mockDataRule = {
  'no-restricted-imports': [
    'error',
    {
      patterns: [
        {
          group: ['@/lib/mock-data', '@/lib/mock-data/*', '**/mock-data', '**/mock-data/*'],
          message:
            'Sample data is private to the mock API. Get data through getApi() from @/lib/api.',
        },
      ],
    },
  ],
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ['**/*.{ts,tsx,js,jsx,mjs}'],
    rules: mockDataRule,
  },
  {
    // Only the mock APIs (and the sample data itself) may read the sample data.
    files: ['src/lib/api/mock/**', 'src/server/api/mock/**', 'src/lib/mock-data/**'],
    rules: { 'no-restricted-imports': 'off' },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'coverage/**',
    'playwright-report/**',
    'test-results/**',
    'next-env.d.ts',
    'src/themes/built/**',
  ]),
]);

export default eslintConfig;
