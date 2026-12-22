import { expect, type Page, type TestInfo } from '@playwright/test';
import { totp } from './totp';

// Test-only accounts from playwright.config.ts (mock backend).
export const ADMIN_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
export const ADMIN_PASSWORD = 'e2e owner password';

/** Each test has its own admin, so TOTP replay protection never blocks another test. */
export const ownerFor = (n: number, info: TestInfo) => `owner-${n}-${info.project.name}@e2e.test`;

export const randomIp = () =>
  `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${1 + Math.floor(Math.random() * 250)}`;

/** Signs in through the real login pages and waits for the dashboard. */
export async function signInAsAdmin(page: Page, email: string) {
  const main = page.getByRole('main');
  await page.goto('/admin/login');
  await main.getByLabel('Email').fill(email);
  await main.getByLabel('Password').fill(ADMIN_PASSWORD);
  await main.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/admin\/login\/verify$/);
  await main.getByLabel('6-digit code').fill(totp(ADMIN_SECRET));
  await main.getByRole('button', { name: 'Log in' }).click();
  const signedIn = await page.waitForURL(/\/admin$/, { timeout: 5000 }).then(
    () => true,
    () => false,
  );
  if (signedIn) return;
  // A retried test reuses its account within the same 30 s: the backend rightly
  // refuses a code twice, so wait for the next one.
  await page.waitForTimeout(30_000 - (Date.now() % 30_000) + 500);
  await main.getByLabel('6-digit code').fill(totp(ADMIN_SECRET));
  await main.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/admin$/);
}
