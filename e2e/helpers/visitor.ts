import { expect, type Page, type TestInfo } from '@playwright/test';

// Test-only accounts from playwright.config.ts (mock backend).
export const VISITOR_PASSWORD = 'e2e visitor password';

/** Each booking test has its own visitor, so bookings never mix between tests. */
export const visitorFor = (n: number, info: TestInfo) =>
  `visitor-${n}-${info.project.name}@e2e.test`;

/** Fills the login form on the current page and waits to leave it. */
export async function logInHere(page: Page, email: string) {
  const main = page.getByRole('main');
  await main.getByLabel('Email').fill(email);
  await main.getByLabel('Password').fill(VISITOR_PASSWORD);
  await main.getByRole('button', { name: 'Log in' }).click();
  await expect(page).not.toHaveURL(/\/login/);
}

/** Signs in through the real login page, then goes to `returnTo`. */
export async function signInAsVisitor(page: Page, email: string, returnTo = '/account') {
  await page.goto(`/login?returnTo=${encodeURIComponent(returnTo)}`);
  await logInHere(page, email);
}
