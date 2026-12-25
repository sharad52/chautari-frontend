import { expect, test, type Page } from '@playwright/test';

// Accounts from playwright.config.ts (mock backend, test-only).
const visitor = { email: 'visitor@e2e.test', password: 'e2e visitor password' };

const randomIp = () =>
  `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${1 + Math.floor(Math.random() * 250)}`;

test.beforeEach(async ({ page }, testInfo) => {
  // The spec asks for 375px and 1280px; each test runs once at each width.
  await page.setViewportSize(
    testInfo.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1280, height: 860 },
  );
  // Each test has its own client address, so the mock's per-IP limit does not carry over.
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

const main = (page: Page) => page.getByRole('main');

async function logIn(page: Page, email = visitor.email, password = visitor.password) {
  await main(page).getByLabel('Email').fill(email);
  await main(page).getByLabel('Password').fill(password);
  await main(page).getByRole('button', { name: 'Log in' }).click();
}

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, `scrolls sideways by ${overflow}px`).toBeLessThanOrEqual(0);
}

test('logs in, returns to the page asked for, and logs out with a POST', async ({ page }) => {
  await page.goto('/login?returnTo=%2Fwhen-to-go');
  await expectNoSidewaysScroll(page);
  await logIn(page);
  await expect(page).toHaveURL(/\/when-to-go$/);

  const avatar = page.getByRole('button', { name: 'Account menu for Mock' });
  await expect(avatar).toBeVisible();
  await avatar.click();
  await page.getByRole('menuitem', { name: 'My account' }).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hello, Mock');
  await expectNoSidewaysScroll(page);

  await page.getByRole('button', { name: 'Account menu for Mock' }).click();
  const [logout] = await Promise.all([
    page.waitForRequest((r) => r.method() === 'POST'),
    page.getByRole('menuitem', { name: 'Log out' }).click(),
  ]);
  expect(logout.method()).toBe('POST');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('banner').getByRole('link', { name: 'Log in' })).toBeVisible();

  await page.goto('/account');
  await expect(page).toHaveURL(/\/login\?returnTo=%2Faccount/);
});

test('a wrong password gives the generic message, keeps the email and clears the password', async ({
  page,
}) => {
  await page.goto('/login');
  await logIn(page, visitor.email, 'not the right password');
  await expect(main(page).getByRole('alert')).toHaveText('Email or password is incorrect.');
  await expect(main(page).getByLabel('Email')).toHaveValue(visitor.email);
  await expect(main(page).getByLabel('Password')).toHaveValue('');
  await expect(page).toHaveURL(/\/login$/);
  await expectNoSidewaysScroll(page);
});

test('an unknown email gets exactly the same answer', async ({ page }) => {
  await page.goto('/login');
  await logIn(page, `nobody-${Date.now()}@e2e.test`, 'some password here');
  await expect(main(page).getByRole('alert')).toHaveText('Email or password is incorrect.');
});

test('after too many tries it shows how long to wait and blocks the button', async ({
  page,
}, testInfo) => {
  const email = `limited-${testInfo.project.name}-${Date.now()}@e2e.test`;
  await page.goto('/login');
  const button = main(page).getByRole('button', { name: /Log in|Please wait/ });
  for (let i = 0; i < 6; i++) {
    await logIn(page, email, `wrong password ${i}`);
    await expect(main(page).getByRole('alert')).toBeVisible();
    if (await page.getByTestId('retry-wait').isVisible()) break;
  }
  await expect(main(page).getByRole('alert')).toContainText('Too many tries');
  await expect(page.getByTestId('retry-wait')).toContainText(
    /You can try again in \d+ min \d{2} s\./,
  );
  await expect(button).toBeDisabled();
  await expect(main(page).getByLabel('Email')).toHaveValue(email);
});

test('an outside returnTo is ignored after login', async ({ page }) => {
  for (const evil of ['//evil.example/steal', 'https://evil.example', '/\\evil.example']) {
    await page.context().clearCookies();
    await page.goto(`/login?returnTo=${encodeURIComponent(evil)}`);
    await logIn(page);
    await expect(page).toHaveURL(/^http:\/\/localhost:\d+\/account$/);
  }
});

test('an expired session sends the visitor to login with a notice', async ({ page, context }) => {
  await page.goto('/login');
  await logIn(page);
  await expect(page).toHaveURL(/\/account$/);

  const cookies = await context.cookies();
  const refresh = cookies.find((c) => c.name.endsWith('hst_v_rt'));
  expect(refresh, 'refresh cookie').toBeDefined();
  for (const c of cookies) expect(c.httpOnly, `${c.name} is httpOnly`).toBe(true);
  // The access token has run out and the refresh token was revoked.
  await context.clearCookies();
  await context.addCookies([{ ...refresh!, value: 'revoked-refresh-token' }]);

  await page.goto('/account');
  await expect(page).toHaveURL(/\/login\?returnTo=%2Faccount&reason=expired$/);
  await expect(
    page.getByRole('status').filter({ hasText: 'Your session has ended' }),
  ).toBeVisible();
  expect((await context.cookies()).some((c) => c.name.endsWith('hst_v_rt'))).toBe(false);
});

test('signup ends on "check your email", with no email in the address', async ({ page }) => {
  const email = `new-${Date.now()}@e2e.test`;
  await page.goto('/signup');
  await expectNoSidewaysScroll(page);
  const form = main(page);
  await form.getByLabel('Full name').fill('Asha Gurung');
  await form.getByLabel('Email').fill(email);
  await form.getByLabel('Phone, with country code').fill('+977 9812345678');
  await form.getByLabel('Country you live in').selectOption('NP');
  await form.getByLabel('Password').fill('a long and good password');
  await form.getByText('I accept the booking terms').click();
  await form.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/signup\/check-email$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Check your email');
  expect(page.url()).not.toContain(encodeURIComponent(email));
});

test('signup marks every wrong field and keeps what was typed, except the password', async ({
  page,
}) => {
  await page.goto('/signup');
  const form = main(page);
  await form.getByLabel('Full name').fill('Asha Gurung');
  await form.getByLabel('Password').fill('short');
  await form.getByRole('button', { name: 'Create account' }).click();
  await expect(form.getByRole('alert').first()).toHaveText(/Some details are not right/);
  await expect(form.getByText('Enter an email address like name@example.com.')).toBeVisible();
  await expect(form.getByText('Accept the terms to create an account.')).toBeVisible();
  await expect(form.getByLabel('Full name')).toHaveValue('Asha Gurung');
  await expect(form.getByLabel('Password')).toHaveValue('');
});

test('forgot password gives the same answer for any email', async ({ page }) => {
  await page.goto('/forgot-password');
  for (const email of [visitor.email, `nobody-${Date.now()}@e2e.test`]) {
    await main(page).getByLabel('Email').fill(email);
    await main(page).getByRole('button', { name: 'Send reset link' }).click();
    await expect(
      main(page).getByRole('status').filter({ hasText: 'If an account exists for this email' }),
    ).toBeVisible();
  }
});

test('emailed-link pages need the token in the fragment and send no Referer', async ({ page }) => {
  for (const path of ['/verify-email', '/reset-password']) {
    const response = await page.goto(path);
    expect(response?.headers()['referrer-policy']).toBe('no-referrer');
    await expect(main(page).getByRole('alert')).toContainText('This link is incomplete');
  }
  await page.goto('/reset-password#token=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA');
  await expect(main(page).getByLabel('New password', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/reset-password$/); // the token left the address bar
  await main(page).getByLabel('New password', { exact: true }).fill('a long new password');
  await main(page).getByLabel('Type the new password again').fill('a long new password');
  await main(page).getByRole('button', { name: 'Save new password' }).click();
  await expect(main(page).getByRole('alert')).toHaveText(
    'This link has expired or was already used.',
  );
});

test('Log in goes straight to the login page, which links to signup and has no staff link unless switched on', async ({
  page,
}) => {
  await page.goto('/packages');
  const login = page.getByRole('banner').getByRole('link', { name: 'Log in' });
  await expect(login).toHaveAttribute('href', '/login?returnTo=%2Fpackages');
  await expect(page.getByRole('menu')).toHaveCount(0);
  await login.click();
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fpackages$/);
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Create an account' }),
  ).toHaveAttribute('href', '/signup');
  await expect(page.getByRole('link', { name: 'Superadmin login' })).toHaveCount(0);
});

test.describe('auth pages', () => {
  for (const path of [
    '/login',
    '/signup',
    '/signup/check-email',
    '/forgot-password',
    '/verify-email',
    '/reset-password',
  ]) {
    test(`${path}: one h1, noindex and a nonce CSP`, async ({ page }) => {
      const response = await page.goto(path);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
      expect(response?.headers()['content-security-policy']).toMatch(/'nonce-[^']+'/);
      await expectNoSidewaysScroll(page);
    });
  }
});
