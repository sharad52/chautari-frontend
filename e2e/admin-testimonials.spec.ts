import { expect, test } from '@playwright/test';
import { ownerFor, randomIp, signInAsAdmin } from './helpers/admin';

test.beforeEach(async ({ page }, info) => {
  info.setTimeout(150_000);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1280, height: 860 },
  );
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

test('a testimonial cannot be published without the traveller’s consent', async ({
  page,
}, info) => {
  await signInAsAdmin(page, ownerFor(20, info));
  const main = page.getByRole('main');
  const name = `Anna ${info.project.name[0]?.toUpperCase()}. ${Date.now().toString(36)}`;

  await page.goto('/admin/testimonials/new');
  await expect(main.getByText(/no invented or unconsented reviews/)).toBeVisible();
  await main.getByRole('textbox', { name: /^Name as they agreed/ }).fill(name);
  await main.getByLabel('Country').selectOption('DE');
  await main
    .getByRole('textbox', { name: 'Quote' })
    .fill('Our guide made every long day feel easy. We would go again tomorrow.');
  await main.getByLabel('Rating').selectOption('5');
  // A trek month in the future is refused on the server.
  await main.getByLabel('Month of the trek').fill('2099-01');
  await main.getByRole('button', { name: 'Create draft' }).click();
  await expect(main.locator('#f-tripMonth-error')).toContainText('cannot be in the future');

  await main.getByLabel('Month of the trek').fill('2026-10');
  await main.getByRole('button', { name: 'Create draft' }).click();
  await expect(page).toHaveURL(/\/admin\/testimonials\/[0-9a-f-]{36}$/);

  // No consent: publishing is refused, and the panel says why.
  await main.getByRole('button', { name: 'Publish' }).click();
  await expect(main.getByText(/Add the traveller’s consent/)).toBeVisible();
  await expect(main.getByText('Draft: only you can see it.')).toBeVisible();

  // With consent it can be published.
  await main.getByLabel(/^Date they agreed/).fill('2026-11-02');
  await main.getByLabel(/^How they agreed/).selectOption('email');
  await main.getByRole('button', { name: 'Save changes' }).first().click();
  await expect(page.getByText('Changes saved.', { exact: true }).first()).toBeVisible();
  await main.getByRole('button', { name: 'Publish' }).click();
  await expect(main.getByText('Published: visitors can see it.')).toBeVisible();

  await page.goto(`/admin/testimonials?q=${encodeURIComponent(name)}`);
  const row = main.getByRole('row').filter({ hasText: name });
  await expect(row.getByText('Given')).toBeVisible();
});
