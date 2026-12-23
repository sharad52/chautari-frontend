import { expect, test } from '@playwright/test';

const path = '/destinations/langtang-valley';

test.describe('destination page on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('price and booking button show from the start and lead to the booking page', async ({
    page,
  }) => {
    await page.goto(path);
    const bar = page.getByRole('region', { name: 'Plan this trek' });
    const book = bar.getByRole('link', { name: 'Book this trek' });
    await expect(bar.getByText(/^(NPR|USD)/)).toBeInViewport({ ratio: 1 });
    await expect(book).toBeInViewport({ ratio: 1 });

    await book.click();
    await expect(page.getByRole('heading', { level: 2, name: 'Packages' })).toBeInViewport();
    // The bar ends where the packages begin: by now it is up behind the 64px site header.
    await expect
      .poll(async () => {
        const box = await bar.boundingBox();
        return box ? box.y + box.height : 0;
      })
      .toBeLessThanOrEqual(65);

    const card = page.getByRole('article').filter({ hasText: 'Langtang Valley and Kyanjin Ri' });
    await card.getByRole('link', { name: 'Book a departure' }).click();
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fbooking%2Flangtang-valley-trek$/);
  });

  test('section links reach the route, guides and packages', async ({ page }) => {
    await page.goto(path);
    const nav = page.getByRole('navigation', { name: 'On this page' });
    for (const name of ['Route', 'Guides', 'Packages']) {
      await nav.getByRole('link', { name }).click();
      await expect(page.getByRole('heading', { level: 2, name })).toBeInViewport();
    }
  });
});

test('a map that cannot load leaves the page and the route list in place', async ({ page }) => {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  // Only the map's code is still to be downloaded.
  await page.route('**/_next/static/chunks/**', (route) => route.abort());
  await page.getByRole('heading', { level: 2, name: 'Route' }).scrollIntoViewIfNeeded();
  await expect(page.getByText('The map could not load.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Langtang Valley' })).toBeAttached();
  await expect(page.getByRole('heading', { level: 2, name: 'Packages' })).toBeAttached();
});
