import { expect, test } from '@playwright/test';

test.describe('destinations list on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('a card shows route, guides and price, and its button leads to the packages', async ({
    page,
  }) => {
    await page.goto('/destinations');
    // The filters are folded, so the first trek already shows on the first screen.
    const first = page.getByRole('article').first();
    expect((await first.boundingBox())!.y).toBeLessThan(667);

    const card = page.getByRole('article').filter({ hasText: 'Langtang Valley' });
    await expect(card).toContainText('Syabrubesi (return)');
    await expect(card).toContainText(/Dawa\sT\./);
    await expect(card).toContainText('NPR 48,000');
    await card.getByRole('link', { name: 'Book this trek' }).click();
    await expect(page).toHaveURL(/\/destinations\/langtang-valley#packages$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Packages' })).toBeInViewport();
  });

  test('folded filters apply in place and say how many are on', async ({ page }) => {
    await page.goto('/destinations');
    await page.getByText('Filter and sort').click();
    await page.getByLabel('Region').focus();
    await page.getByLabel('Region').selectOption({ label: 'Mustang' });
    await expect(page.getByRole('heading', { level: 2, name: /^1 destination/ })).toBeVisible();
    await expect(page.getByText('Filter and sort (1 on)')).toBeVisible();
    await expect(page.getByLabel('Region')).toBeFocused();
  });
});

test('clearing the filters clears the form too', async ({ page }) => {
  await page.goto('/destinations?q=mustang&region=mustang');
  await expect(page.getByRole('heading', { level: 2, name: /^1 destination/ })).toBeVisible();
  await page.getByRole('link', { name: 'Clear all filters' }).click();
  await expect(page.getByRole('heading', { level: 2, name: '6 destinations' })).toBeVisible();
  await expect(page.getByRole('searchbox', { name: 'Find a trek' })).toHaveValue('');
  await expect(page.locator('#f-region')).toHaveValue('');
});
