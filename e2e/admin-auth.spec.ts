import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { totp } from './helpers/totp';

// Accounts from playwright.config.ts (mock backend, test-only).
const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
const PASSWORD = 'e2e owner password';
const visitor = { email: 'visitor@e2e.test', password: 'e2e visitor password' };

/** Each test has its own admin, so TOTP replay protection never blocks another test. */
const ownerFor = (n: number, info: TestInfo) => `owner-${n}-${info.project.name}@e2e.test`;

const randomIp = () =>
  `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${1 + Math.floor(Math.random() * 250)}`;

test.beforeEach(async ({ page }, info) => {
  // Two login steps, and up to 30 s waiting for a fresh code when a retry reuses an account.
  info.setTimeout(90_000);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1280, height: 860 },
  );
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

const main = (page: Page) => page.getByRole('main');

/** Clicks a submit button and waits for the Server Action's answer, so no try is lost. */
async function submit(page: Page, name: string) {
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'POST'),
    main(page).getByRole('button', { name }).click(),
  ]);
}

async function passwordStep(page: Page, email: string, password = PASSWORD) {
  await main(page).getByLabel('Email').fill(email);
  await main(page).getByLabel('Password').fill(password);
  await submit(page, 'Continue');
}

async function codeStep(page: Page, code: string) {
  await main(page).getByLabel('6-digit code').fill(code);
  await submit(page, 'Log in');
}

/**
 * Enters the current code. A retried test reuses its account within the same
 * 30 seconds, and the backend rightly refuses a code twice: then wait for the
 * next code and enter that.
 */
async function enterFreshCode(page: Page, format = (c: string) => c) {
  await codeStep(page, format(totp(SECRET)));
  const leftLogin = await page
    .waitForURL((u) => !u.pathname.startsWith('/admin/login'), { timeout: 5000 })
    .then(
      () => true,
      () => false,
    );
  if (leftLogin) return;
  await page.waitForTimeout(30_000 - (Date.now() % 30_000) + 500);
  await codeStep(page, format(totp(SECRET)));
}

async function signIn(page: Page, email: string) {
  await page.goto('/admin/login');
  await passwordStep(page, email);
  await expect(page).toHaveURL(/\/admin\/login\/verify$/);
  await enterFreshCode(page);
  await expect(page).toHaveURL(/\/admin$/);
}

/** Log out from the account menu in the top bar. */
async function logOut(page: Page) {
  await page.getByRole('button', { name: /^Account menu for / }).click();
  await page.getByRole('menuitem', { name: 'Log out' }).click();
}

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(0);
}

test('logs in with a password and a pasted code, and logs out', async ({ page }, info) => {
  await page.goto('/admin/media');
  await expect(page).toHaveURL(/\/admin\/login\?returnTo=%2Fadmin%2Fmedia$/);
  await expect(page.getByText('Access is provided by the system administrator.')).toBeVisible();
  // No signup, no password reset and no public navigation in the admin area.
  await expect(page.getByRole('link', { name: /sign up|create|forgot|reset/i })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Destinations' })).toHaveCount(0);
  await expectNoSidewaysScroll(page);

  await page.goto('/admin/login');
  await passwordStep(page, ownerFor(0, info));
  await expect(page).toHaveURL(/\/admin\/login\/verify$/);
  await expectNoSidewaysScroll(page);
  await enterFreshCode(page, (code) => `${code.slice(0, 3)} ${code.slice(3)}`);
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Namaste, Site owner');
  await expectNoSidewaysScroll(page);

  for (const c of await page.context().cookies()) {
    if (c.name.includes('hst_a_')) {
      expect(c.httpOnly, c.name).toBe(true);
      expect(c.sameSite, c.name).toBe('Strict');
    }
  }
  expect((await page.context().cookies()).some((c) => c.name.endsWith('hst_a_mfa'))).toBe(false);

  await logOut(page);
  await expect(page).toHaveURL(/\/admin\/login\?reason=signed-out$/);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login/);
});

test('a wrong password gets the generic answer and keeps only the email', async ({
  page,
}, info) => {
  await page.goto('/admin/login');
  await passwordStep(page, ownerFor(1, info), 'not the password');
  await expect(main(page).getByRole('alert')).toHaveText("Those details didn't work.");
  await expect(main(page).getByLabel('Email')).toHaveValue(ownerFor(1, info));
  await expect(main(page).getByLabel('Password')).toHaveValue('');
  await passwordStep(page, visitor.email, visitor.password);
  await expect(main(page).getByRole('alert')).toHaveText("Those details didn't work.");
});

test('a wrong code is refused, then the right one works', async ({ page }, info) => {
  await page.goto('/admin/login?returnTo=%2Fadmin%2Fsettings');
  await passwordStep(page, ownerFor(2, info));
  await expect(page).toHaveURL(/\/admin\/login\/verify\?returnTo=%2Fadmin%2Fsettings$/);
  await codeStep(page, '000000');
  await expect(main(page).getByRole('alert')).toContainText("That code didn't work.");
  await expect(main(page).getByLabel('6-digit code')).toHaveValue('');
  await enterFreshCode(page);
  // /admin/settings does not exist yet; the login still sends the owner there.
  await expect(page).toHaveURL(/\/admin\/settings$/);
});

test('repeated failures bring the CAPTCHA slot, then a countdown', async ({ page }, info) => {
  const email = `nobody-${info.project.name}-${Date.now()}@e2e.test`;
  await page.goto('/admin/login');
  for (let i = 0; i < 3; i++) await passwordStep(page, email, `wrong ${i}`);
  await expect(page.locator('[data-captcha-slot]')).toBeVisible();
  for (let i = 0; i < 3; i++) await passwordStep(page, email, `again ${i}`);
  await expect(page.getByTestId('retry-wait')).toContainText(/\d+ min \d{2} s/);
  await expect(main(page).getByRole('button', { name: /Continue|Please wait/ })).toBeDisabled();
});

test('first login: enrol with the manual key, keep the recovery codes, use one later', async ({
  page,
}, info) => {
  const email = `enrol-${info.project.name}@e2e.test`;
  await page.goto('/admin/login');
  await passwordStep(page, email);
  await expect(page).toHaveURL(/\/admin\/login\/enrol$/);
  await expect(page.getByRole('img', { name: 'QR code for the authenticator app' })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await page.getByText("Can't scan it?").click();
  const secret = ((await page.getByTestId('manual-key').textContent()) ?? '').replace(/\s/g, '');
  expect(secret).toMatch(/^[A-Z2-7]{16,}$/);

  await main(page).getByLabel('6-digit code').fill(totp(secret));
  await submit(page, 'Confirm and continue');
  await expect(page.getByRole('heading', { name: 'Save your recovery codes' })).toBeFocused();
  const codes = await page
    .getByRole('list', { name: 'Recovery codes' })
    .getByRole('listitem')
    .allTextContents();
  expect(codes).toHaveLength(10);
  await expectNoSidewaysScroll(page);
  await expect(page.getByRole('button', { name: 'Continue to the admin area' })).toBeDisabled();
  await page.getByText('I have saved these codes').click();
  await page.getByRole('link', { name: 'Continue to the admin area' }).click();
  await expect(page).toHaveURL(/\/admin$/);

  // Log out, then log in with a recovery code instead of the app.
  await logOut(page);
  await passwordStep(page, email);
  await expect(page).toHaveURL(/\/admin\/login\/verify$/);
  await page.getByRole('link', { name: 'Use a recovery code instead' }).click();
  await main(page)
    .getByLabel('Recovery code')
    .fill((codes[0] ?? '').toLowerCase());
  await submit(page, 'Log in');
  await expect(page).toHaveURL(/\/admin$/);

  // Enrolment cannot be done again.
  await logOut(page);
  await page.goto('/admin/login/enrol');
  await expect(main(page).getByRole('alert')).toContainText('This sign-in step has ended');
});

test('the password alone does not open /admin', async ({ page, request }, info) => {
  await page.goto('/admin/login');
  await passwordStep(page, ownerFor(3, info));
  await expect(page).toHaveURL(/\/admin\/login\/verify$/);
  // Skip the code step.
  const response = await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login\?returnTo=%2Fadmin$/);
  expect(await response?.text()).not.toContain('Namaste');
  expect((await request.get('/admin', { maxRedirects: 0 })).status()).toBe(307);
});

test('a visitor session gets nothing from /admin', async ({ page }) => {
  await page.goto('/login');
  await main(page).getByLabel('Email').fill(visitor.email);
  await main(page).getByLabel('Password').fill(visitor.password);
  await main(page).getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/account$/);

  const response = await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login\?returnTo=%2Fadmin$/);
  const html = (await response?.text()) ?? '';
  expect(html).not.toContain('Namaste');
  expect(html).not.toContain('Logged in as');
  await page.goto('/admin/login/verify');
  await expect(page).toHaveURL(/\/admin\/login\?reason=step$/);
});

test('an ended admin session goes back to login with a notice', async ({ page, context }, info) => {
  await signIn(page, ownerFor(4, info));
  const refresh = (await context.cookies()).find((c) => c.name.endsWith('hst_a_rt'));
  expect(refresh).toBeDefined();
  await context.clearCookies();
  await context.addCookies([{ ...refresh!, value: 'revoked-admin-refresh-token-0000000000' }]);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login\?returnTo=%2Fadmin&reason=expired$/);
  await expect(
    page.getByRole('status').filter({ hasText: 'Your session has ended' }),
  ).toBeVisible();
});

test('admin pages are noindex and never cached, and robots.txt does not name them', async ({
  page,
  request,
}) => {
  const response = await page.goto('/admin/login');
  expect(response?.headers()['x-robots-tag']).toContain('noindex');
  expect(response?.headers()['cache-control']).toContain('no-store');
  expect(response?.headers()['content-security-policy']).toMatch(/'nonce-[^']+'/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('h1')).toHaveCount(1);
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).not.toContain('/admin');
});
