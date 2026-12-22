import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 3100);
const baseURL = `http://localhost:${port}`;

/**
 * End-to-end tests run against a production build in mock mode, so bookings
 * stay in the browser and no backend is needed.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    timezoneId: 'Asia/Kathmandu',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npm run build && npm run start -- -p ${port}`,
    url: baseURL,
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
    // Test-only accounts for the mock backend. They exist only in this
    // process's environment, never in source code that ships.
    env: {
      API_MODE: 'mock',
      ALLOW_MOCK_API: 'true',
      CSRF_SECRET: 'e2e-only-csrf-secret-0123456789abcdef',
      NEXT_PUBLIC_SITE_URL: baseURL,
      MOCK_VISITOR_EMAIL: 'visitor@e2e.test',
      MOCK_VISITOR_PASSWORD: 'e2e visitor password',
      MOCK_ADMIN_EMAIL: 'owner@e2e.test',
      MOCK_ADMIN_PASSWORD: 'e2e owner password',
      MOCK_ADMIN_TOTP_SECRET: 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',
    },
  },
});
