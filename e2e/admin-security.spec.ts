import { expect, test, type Browser, type Page } from '@playwright/test';
import { ADMIN_PASSWORD, ADMIN_SECRET, ownerFor, randomIp, signInAsAdmin } from './helpers/admin';
import { totp } from './helpers/totp';

const main = (page: Page) => page.getByRole('main');

// Each test signs in more than once with its own account, and may wait for a fresh code.
test.describe.configure({ timeout: 180_000 });

async function newPage(browser: Browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
  return page;
}

/** Waits until the authenticator shows a code that has not been used yet. */
async function nextCode(page: Page, secret: string) {
  await page.waitForTimeout(30_000 - (Date.now() % 30_000) + 500);
  return totp(secret);
}

/** A second sign-in to the same account needs a new code: the backend refuses one twice. */
async function signInAgain(page: Page, email: string) {
  await page.waitForTimeout(30_000 - (Date.now() % 30_000) + 500);
  await signInAsAdmin(page, email);
}

/**
 * Re-auth with a code. When the sign-in helper had to fall back to the next
 * code (slow server), the "next" one here may already be used: try once more.
 */
async function reauthWithCode(page: Page) {
  const reauth = page.getByRole('dialog', { name: 'Confirm it is you' });
  for (let attempt = 0; attempt < 2; attempt++) {
    await reauth.getByLabel('6-digit code').fill(await nextCode(page, ADMIN_SECRET));
    await reauth.getByRole('button', { name: 'Confirm' }).click();
    const done = await reauth.waitFor({ state: 'hidden', timeout: 5000 }).then(
      () => true,
      () => false,
    );
    if (done) return;
  }
  throw new Error('the re-auth code was refused twice');
}

async function changePassword(page: Page, from: string, to: string) {
  await main(page).getByLabel('Current password').fill(from);
  await main(page).getByLabel('New password', { exact: true }).fill(to);
  await main(page).getByLabel('New password again').fill(to);
  await main(page).getByRole('button', { name: 'Change password' }).click();
}

test('changing the password refuses a wrong current one and signs out every other session', async ({
  browser,
}, info) => {
  const email = ownerFor(34, info);
  const here = await newPage(browser);
  const there = await newPage(browser);
  await signInAsAdmin(here, email);
  await signInAgain(there, email);

  await here.goto('/admin/security');
  await expect(main(here).getByRole('heading', { level: 1, name: 'My security' })).toBeVisible();
  await changePassword(here, 'not my password', 'a brand new admin password');
  await expect(main(here).getByText('That is not your current password.')).toBeVisible();
  // The fields are emptied after every answer.
  await expect(main(here).getByLabel('Current password')).toHaveValue('');

  await changePassword(here, ADMIN_PASSWORD, 'a brand new admin password');
  await expect(
    main(here).getByText('Password changed. Every other session was signed out.'),
  ).toBeVisible();
  await there.goto('/admin');
  await expect(there).toHaveURL(/\/admin\/login/);
  await here.goto('/admin');
  await expect(here).toHaveURL(/\/admin$/);

  // Put it back, so a retry of this test can sign in again.
  await here.goto('/admin/security');
  await changePassword(here, 'a brand new admin password', ADMIN_PASSWORD);
  await expect(main(here).getByText(/^Password changed/)).toBeVisible();
});

test('new recovery codes need the password again and are shown only once', async ({
  page,
}, info) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
  await signInAsAdmin(page, ownerFor(35, info));
  await page.goto('/admin/security');
  await main(page).getByRole('button', { name: 'Make new codes' }).click();
  await page
    .getByRole('dialog', { name: 'Make new recovery codes?' })
    .getByRole('button', { name: 'Make new codes' })
    .click();
  const reauth = page.getByRole('dialog', { name: 'Confirm it is you' });
  await reauth.getByLabel('Password').fill(ADMIN_PASSWORD);
  await reauth.getByRole('button', { name: 'Confirm' }).click();

  const codes = main(page).getByRole('list', { name: 'New recovery codes' }).getByRole('listitem');
  await expect(codes).toHaveCount(10);
  await expect(codes.first()).toHaveText(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/);
  await expect(main(page).getByRole('button', { name: 'Download as text' })).toBeVisible();

  await page.reload();
  await expect(main(page).getByRole('list', { name: 'New recovery codes' })).toHaveCount(0);
  await expect(main(page).getByText('10 of 10 codes left.')).toBeVisible();
});

test('moving to a new authenticator needs a code from the current app, then a code from the new one', async ({
  page,
}, info) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
  await signInAsAdmin(page, ownerFor(36, info));
  await page.goto('/admin/security');
  await main(page).getByRole('button', { name: 'Move to a new authenticator app' }).click();

  const reauth = page.getByRole('dialog', { name: 'Confirm it is you' });
  // Only a code will do here: no password field and no switch to one.
  await expect(reauth.getByLabel('Password')).toHaveCount(0);
  await expect(reauth.getByRole('button', { name: /password instead/ })).toHaveCount(0);
  await reauthWithCode(page);

  await expect(
    main(page).getByRole('img', { name: 'QR code for the new authenticator app' }),
  ).toBeVisible();
  await main(page).getByText('Can’t scan it?').click();
  const secret = ((await main(page).getByTestId('rotation-key').textContent()) ?? '').replace(
    /\s/g,
    '',
  );
  expect(secret).toMatch(/^[A-Z2-7]{32}$/);

  await main(page).getByLabel('6-digit code from the new app').fill('000000');
  await main(page).getByRole('button', { name: 'Confirm the new app' }).click();
  await expect(main(page).getByText(/That code did not match/)).toBeVisible();

  await main(page).getByLabel('6-digit code from the new app').fill(totp(secret));
  await main(page).getByRole('button', { name: 'Confirm the new app' }).click();
  await expect(main(page).getByText(/^Done\. Use the new app from now on/)).toBeVisible();
});

test('sessions: this device is marked, another can be signed out, then all others at once', async ({
  browser,
}, info) => {
  const email = ownerFor(37, info);
  const here = await newPage(browser);
  const phone = await newPage(browser);
  await signInAsAdmin(here, email);
  await signInAgain(phone, email);

  await here.goto('/admin/security');
  const table = main(here).getByRole('table', { name: 'Your sessions' });
  await expect(table.getByText('This device')).toHaveCount(1);
  await expect(table.getByText(/^10\.\d+\.\d+\.0\/24$/).first()).toBeVisible();
  await table
    .getByRole('button', { name: /^Sign out / })
    .first()
    .click();
  await expect(main(here).getByText('That session was signed out.')).toBeVisible();
  await phone.goto('/admin');
  await expect(phone).toHaveURL(/\/admin\/login/);
  await expect(main(here).getByText('You are signed in only here.')).toBeVisible();

  const third = await newPage(browser);
  await signInAgain(third, email);
  await here.reload();
  await main(here).getByRole('button', { name: 'Sign out all other sessions' }).click();
  await here
    .getByRole('dialog', { name: 'Sign out everywhere else?' })
    .getByRole('button', { name: 'Sign out all other sessions' })
    .click();
  await expect(main(here).getByText('Every other session was signed out.')).toBeVisible();
  await third.goto('/admin');
  await expect(third).toHaveURL(/\/admin\/login/);
  await here.goto('/admin');
  await expect(here).toHaveURL(/\/admin$/);
});
