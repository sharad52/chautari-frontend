import { expect, test } from '@playwright/test';

test('a card shows route, guide and price, and its button leads to booking it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/packages');
  // The filters are folded, so the first package shows on the first screen.
  const first = page.getByRole('article').first();
  await expect(first.getByRole('heading', { level: 3 })).toBeInViewport({ ratio: 1 });

  const card = page.getByRole('article').filter({ hasText: 'Langtang Valley and Kyanjin Ri' });
  await expect(card).toContainText('Syabrubesi (return)');
  await expect(card).toContainText('Dawa T.');
  await expect(card).toContainText('NPR 62,000');
  await card.getByRole('link', { name: 'Book a departure' }).click();
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fbooking%2Flangtang-valley-trek$/);
});

test('a filter chosen before the code has loaded still counts', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/_next/static/chunks/*.js*', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/packages', { waitUntil: 'commit' });
  const fold = page.getByText('Filter packages');
  await expect(page.getByRole('heading', { level: 2, name: /^\d+ packages$/ })).toBeVisible();
  if (await fold.isVisible()) await fold.click();
  await page.getByLabel('Priced in').selectOption('NPR');
  release();
  // All the page's code loads only now: allow for a busy machine.
  await expect(page).toHaveURL(/currency=NPR/, { timeout: 15_000 });
  await expect(page.getByRole('heading', { level: 2, name: /^4 packages/ })).toBeVisible();
});

test('filters narrow the list, can match nothing, and clear', async ({ page }) => {
  await page.goto('/packages');
  await expect(page.getByRole('heading', { level: 2, name: /^\d+ packages$/ })).toBeVisible();
  // Phones fold the filters away; desktop shows them.
  const fold = page.getByText('Filter packages');
  if (await fold.isVisible()) await fold.click();

  await page.getByLabel('Priced in').selectOption('NPR');
  await expect(page).toHaveURL(/currency=NPR/);
  await expect(page.getByRole('heading', { level: 2, name: /^4 packages/ })).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: 'USD' })).toHaveCount(0);

  await page.getByLabel('Destination').selectOption('upper-mustang');
  await expect(
    page.getByRole('heading', { name: 'No packages match those filters' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Clear all filters' }).first().click();
  await expect(page.getByRole('heading', { level: 2, name: /^\d+ packages$/ })).toBeVisible();
  await expect(page.locator('#p-currency')).toHaveValue('');
});
