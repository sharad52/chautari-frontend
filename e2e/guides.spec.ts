import { expect, test } from '@playwright/test';

test.describe('guides', () => {
  test('filters guides by language and opens a guide page', async ({ page }) => {
    await page.goto('/guides');
    await expect(page.getByRole('heading', { level: 1, name: 'Local guides' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: /^\d+ guides$/ })).toBeVisible();

    // Changing a select submits the form (FilterAutoSubmit) and keeps it in the URL.
    // Phones fold the filters away; desktop shows them.
    const fold = page.getByText('Filter guides');
    if (await fold.isVisible()) await fold.click();
    await page.getByLabel('Speaks').selectOption({ label: 'Japanese' });
    await expect(page).toHaveURL(/language=ja/);
    await expect(page.getByRole('heading', { level: 2, name: /^1 guide/ })).toBeVisible();

    await page.getByRole('link', { name: 'Karma D.' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Karma D.' })).toBeVisible();
    await expect(page.getByText('Taking bookings', { exact: true })).toBeVisible();
    await expect(page.getByText('Sample data').first()).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Packages they lead' })).toBeVisible();
  });

  test('a card shows routes and the next trip, and its button leads to booking it', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/guides');
    // The filters are folded, so the first guide shows on the first screen.
    const first = page.getByRole('article').first();
    await expect(first.getByRole('heading', { level: 3 })).toBeInViewport({ ratio: 1 });

    const card = page.getByRole('article').filter({ hasText: 'Dawa T.' });
    await expect(card).toContainText('Langtang Valley');
    await expect(card.getByRole('link', { name: 'Langtang Valley and Kyanjin Ri' })).toBeVisible();
    await expect(card).toContainText('NPR 62,000');
    await card.getByRole('link', { name: 'Book a departure' }).click();
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fbooking%2Flangtang-valley-trek$/);
  });

  test('clearing the filters clears the form too', async ({ page }) => {
    await page.goto('/guides?language=ja');
    await expect(page.getByRole('heading', { level: 2, name: /^1 guide/ })).toBeVisible();
    await page.getByRole('link', { name: 'Clear all filters' }).click();
    await expect(page.getByRole('heading', { level: 2, name: /^\d+ guides$/ })).toBeVisible();
    await expect(page.locator('#g-language')).toHaveValue('');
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
