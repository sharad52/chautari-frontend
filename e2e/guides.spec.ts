import { expect, test } from '@playwright/test';

test.describe('guides', () => {
  test('filters guides by language and opens a guide page', async ({ page }) => {
    await page.goto('/guides');
    await expect(page.getByRole('heading', { level: 1, name: 'Local guides' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: '6 guides' })).toBeVisible();

    // Changing a select submits the form (FilterAutoSubmit) and keeps it in the URL.
    await page.getByLabel('Speaks').selectOption({ label: 'Japanese' });
    await expect(page).toHaveURL(/language=ja/);
    await expect(page.getByRole('heading', { level: 2, name: /^1 guide/ })).toBeVisible();

    await page.getByRole('link', { name: 'Karma D.' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Karma D.' })).toBeVisible();
    await expect(page.getByText('Independent guide', { exact: true })).toBeVisible();
    await expect(page.getByText('Sample data').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Packages they lead' })).toBeVisible();
  });

  test('a package links to its guide and the guide lists the package', async ({ page }) => {
    await page.goto('/packages/langtang-valley-trek');
    await page.getByRole('link', { name: 'Dawa T.' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Dawa T.' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Langtang Valley and Kyanjin Ri' })).toBeVisible();
  });

  test('unknown guide is a 404', async ({ page }) => {
    const res = await page.goto('/guides/nobody');
    expect(res?.status()).toBe(404);
  });
});
