import { expect, test } from '@playwright/test';

test.describe('home page on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('price and booking button show from the start and lead to a booking page', async ({
    page,
  }) => {
    await page.goto('/');
    const bar = page.getByRole('region', { name: 'Next trip to book' });
    const price = bar.getByText(/^(NPR|USD)/);
    await expect(price).toBeInViewport({ ratio: 1 });
    const shown = (await price.textContent()) ?? '';
    await bar.getByRole('link', { name: 'Book a trip' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Next departures' })).toBeInViewport();

    // The first package is the one the bar priced.
    const first = page.locator('#packages').getByRole('article').first();
    await expect(first).toContainText(shown);
    await first.getByRole('link', { name: 'Book a departure' }).click();
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fbooking%2F[a-z0-9-]+$/);
  });

  test('links under the title reach the routes, guides, packages and steps', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'On this page' });
    for (const [link, heading] of [
      [/routes?$/, 'Popular routes'],
      [/guides?$/, 'Walk with someone who knows the trail'],
      [/packages?$/, 'Next departures'],
      ['How to book', 'How booking works'],
    ] as const) {
      await nav.getByRole('link', { name: link }).click();
      await expect(page.getByRole('heading', { level: 2, name: heading })).toBeInViewport();
    }
  });
});

test('the home search lists matching destinations', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('searchbox', { name: 'Where do you want to walk?' }).fill('Langtang');
  await page.getByRole('search').getByRole('button', { name: 'Search' }).click();
  await expect(page).toHaveURL(/\/destinations\?q=Langtang/);
  await expect(page.getByRole('link', { name: 'Langtang Valley' })).toBeVisible();
});
