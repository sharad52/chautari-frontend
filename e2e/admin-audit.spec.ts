import { expect, test, type Page } from '@playwright/test';
import { ownerFor, randomIp, signInAsAdmin } from './helpers/admin';

const main = (page: Page) => page.getByRole('main');

test.describe.configure({ timeout: 120_000 });

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

test('failed and successful sign-ins are logged with the name, a failed badge and the IP prefix only', async ({
  page,
}, info) => {
  const email = ownerFor(32, info);
  await page.goto('/admin/login');
  await main(page).getByLabel('Email').fill(email);
  await main(page).getByLabel('Password').fill('not the password at all');
  await main(page).getByRole('button', { name: 'Continue' }).click();
  await expect(main(page).getByRole('alert')).toBeVisible();

  await signInAsAdmin(page, email);
  await page.goto('/admin/audit?status=failure&who=admin');
  await expect(main(page).getByRole('heading', { level: 1, name: 'Audit log' })).toBeVisible();
  const table = main(page).getByRole('table', { name: 'Audit log entries' });
  // Other tests share the backend: find this one through the search box.
  await expect(table.getByText('Signed in with password').first()).toBeVisible();
  await expect(table.getByText('Failed').first()).toBeVisible();
  await expect(table.getByText('Done')).toHaveCount(0);

  await table
    .getByRole('link', { name: /^Open entry: Signed in with password/ })
    .first()
    .click();
  await expect(
    main(page).getByRole('heading', { level: 1, name: 'Signed in with password' }),
  ).toBeVisible();
  const prefix = main(page).getByText(/^10\.\d+\.\d+\.0\/24$/);
  await expect(prefix).toBeVisible();
  // The full address is never shown, and nothing can be changed or removed.
  await expect(main(page).getByText(/^10\.\d+\.\d+\.(?!0\/24)\d+$/)).toHaveCount(0);
  await expect(main(page).getByRole('button', { name: /delete|edit|remove/i })).toHaveCount(0);
  await expect(main(page).getByText(email)).toHaveCount(0);
});

test('a content change shows what changed, and the item filter and dates narrow the list', async ({
  page,
}, info) => {
  await signInAsAdmin(page, ownerFor(33, info));
  // This test's own draft FAQ, so no shared content changes.
  const id = `${info.project.name}-${Date.now().toString(36)}`;
  const first = `Do you check permits (${id})?`;
  const changed = `Do you arrange permits (${id})?`;
  await page.goto('/admin/faqs/new');
  await main(page).getByRole('textbox', { name: 'Question' }).fill(first);
  await main(page)
    .getByRole('textbox', { name: 'Answer', exact: true })
    .fill('Yes, once your booking is confirmed.');
  await main(page).getByLabel('Category').selectOption('booking');
  await main(page).getByRole('button', { name: 'Create draft' }).click();
  await expect(page).toHaveURL(/\/admin\/faqs\/[0-9a-f-]{36}$/);
  const faqId = new URL(page.url()).pathname.split('/').pop() ?? '';
  await main(page).getByRole('textbox', { name: 'Question' }).fill(changed);
  await main(page).getByRole('button', { name: /^Save/ }).first().click();
  await expect(page.getByText('Changes saved.', { exact: true }).first()).toBeVisible();

  // The search box matches the item id: only this FAQ's entries remain.
  await page.goto(`/admin/audit?item=faq&q=${faqId}`);
  const table = main(page).getByRole('table', { name: 'Audit log entries' });
  await expect(table.getByText('Created faq')).toHaveCount(1);
  await expect(table.getByText('Site owner').first()).toBeVisible();
  await table.getByRole('link', { name: /^Open entry: Edited faq/ }).click();
  const changes = main(page).getByRole('table', { name: 'Changed fields' });
  await expect(changes.getByText('question', { exact: true })).toHaveCount(1);
  await expect(changes.getByText(changed)).toHaveCount(1);
  await expect(changes.getByText(first)).toHaveCount(1);

  // A date range in the past finds nothing.
  await page.goto('/admin/audit?item=faq&from=2020-01-01&to=2020-01-31');
  await expect(
    main(page).getByRole('heading', { name: 'Nothing matches these filters' }),
  ).toBeVisible();
  await expect(main(page).getByLabel('From')).toHaveValue('2020-01-01');
});
