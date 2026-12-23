import { expect, test, type Browser, type Page } from '@playwright/test';
import { ADMIN_PASSWORD, ownerFor, randomIp, signInAsAdmin } from './helpers/admin';
import { logInHere, signInAsVisitor, visitorFor, VISITOR_PASSWORD } from './helpers/visitor';

const main = (page: Page) => page.getByRole('main');

test.describe.configure({ timeout: 120_000 });

async function newPage(browser: Browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
  return page;
}

test('payments are read only, and the visitor list shows only what the agency needs', async ({
  browser,
}, info) => {
  const admin = await newPage(browser);
  await signInAsAdmin(admin, ownerFor(30, info));
  await admin.goto('/admin/payments');
  await expect(main(admin).getByRole('heading', { level: 1, name: 'Payments' })).toBeVisible();
  await expect(main(admin).getByRole('button', { name: /refund|edit|delete/i })).toHaveCount(0);

  await admin.goto('/admin/visitors');
  const table = main(admin).getByRole('table', { name: 'Visitors' });
  await expect(table).toBeVisible();
  for (const header of ['Name', 'Email', 'Country', 'Bookings', 'Status', 'Joined']) {
    // On phones the rows become cards and the header row is hidden, so match the cells.
    await expect(table.locator('th', { hasText: new RegExp(`^${header}`) })).toHaveCount(1);
  }
  // No phone numbers or addresses in the list.
  await expect(table.locator('th', { hasText: /phone|address|passport/i })).toHaveCount(0);
});

test('disabling a visitor needs the password, signs them out, and can be undone', async ({
  browser,
}, info) => {
  const email = visitorFor(20, info);
  const visitor = await newPage(browser);
  await signInAsVisitor(visitor, email, '/account');
  await expect(visitor).toHaveURL(/\/account$/);

  const admin = await newPage(browser);
  await signInAsAdmin(admin, ownerFor(31, info));
  await admin.goto(`/admin/visitors?q=${encodeURIComponent(email)}`);
  await main(admin)
    .getByRole('link', { name: /^Open / })
    .first()
    .click();
  await main(admin).getByRole('button', { name: 'Disable account' }).click();
  await admin
    .getByRole('dialog', { name: /^Disable / })
    .getByRole('button', { name: 'Disable account' })
    .click();
  const reauth = admin.getByRole('dialog', { name: 'Confirm it is you' });
  await reauth.getByLabel('Password').fill(ADMIN_PASSWORD);
  await reauth.getByRole('button', { name: 'Confirm' }).click();
  await expect(
    main(admin).getByText('Account disabled. They have been logged out everywhere.'),
  ).toBeVisible();

  // Their session is gone, and they cannot log in again.
  await visitor.goto('/account');
  await expect(visitor).toHaveURL(/\/login/);
  await visitor.getByRole('main').getByLabel('Email').fill(email);
  await visitor.getByRole('main').getByLabel('Password').fill(VISITOR_PASSWORD);
  await visitor.getByRole('main').getByRole('button', { name: 'Log in' }).click();
  await expect(visitor).toHaveURL(/\/login/);

  await admin.reload();
  await main(admin).getByRole('button', { name: 'Enable account' }).click();
  await admin
    .getByRole('dialog', { name: /^Enable / })
    .getByRole('button', { name: 'Enable account' })
    .click();
  await expect(main(admin).getByText('Account enabled.')).toBeVisible();
  await visitor.goto('/login?returnTo=%2Faccount');
  await logInHere(visitor, email);
  await expect(visitor).toHaveURL(/\/account$/);
});
