import { expect, test } from '@playwright/test';

// The list filters are plain GET forms: they must work with JavaScript off.
// (A loading.tsx on these routes would stream results behind a script, so they have none.)
test.use({ javaScriptEnabled: false });

test('destinations: filters work without JavaScript', async ({ page }) => {
  await page.goto('/destinations?difficulty=nonsense');
  await expect(page.getByRole('heading', { level: 2, name: '6 destinations' })).toBeVisible();
  // Phones fold the filters away; desktop shows them.
  const fold = page.getByText('Filter and sort');
  if (await fold.isVisible()) await fold.click();
  await page.getByLabel('Region').selectOption({ label: 'Mustang' });
  await page.getByRole('button', { name: 'Show treks' }).click();
  await expect(page).toHaveURL(/region=mustang/);
  await expect(page.getByRole('heading', { level: 2, name: /^1 destination/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Upper Mustang' })).toBeVisible();
});

test('guides: filters work without JavaScript and bad values are dropped', async ({ page }) => {
  await page.goto('/guides?language=english&destination=../x');
  await expect(page.getByRole('heading', { level: 2, name: /^\d+ guides$/ })).toBeVisible();
  // Phones fold the filters away; desktop shows them.
  const fold = page.getByText('Filter guides');
  if (await fold.isVisible()) await fold.click();
  await page.getByLabel('Destination').selectOption({ label: 'Upper Mustang' });
  await page.getByRole('button', { name: 'Show guides' }).click();
  await expect(page).toHaveURL(/destination=upper-mustang/);
  await expect(page.getByRole('heading', { level: 2, name: /^\d+ guides?/ })).toBeVisible();
});

test('packages: filters work without JavaScript and bad values are dropped', async ({ page }) => {
  await page.goto('/packages?length=forever&currency=EUR&destination=../x');
  await expect(page.getByRole('heading', { level: 2, name: /^\d+ packages$/ })).toBeVisible();
  const fold = page.getByText('Filter packages');
  if (await fold.isVisible()) await fold.click();
  await page.getByLabel('Destination').selectOption({ label: 'Langtang Valley' });
  await page.getByRole('button', { name: 'Show packages' }).click();
  await expect(page).toHaveURL(/destination=langtang-valley/);
  // Two seeded packages, plus any the admin tests published there.
  await expect(page.getByRole('heading', { level: 2, name: /^\d+ packages/ })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Langtang Valley and Kyanjin Ri' })).toBeVisible();
});

test('booking asks a signed-out visitor to log in, and comes back to the package', async ({
  page,
}) => {
  await page.goto('/booking/langtang-valley-trek');
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fbooking%2Flangtang-valley-trek$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});
