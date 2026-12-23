import { expect, test } from '@playwright/test';

const path = '/packages/langtang-valley-trek';

test.describe('package page on a phone', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('route, price and booking show from the start, and the bar stays to the end', async ({
    page,
  }) => {
    await page.goto(path);
    await expect(page.getByText('Syabrubesi (return)')).toBeInViewport();
    const bar = page.getByRole('region', { name: 'Book this package' });
    await expect(bar.getByText('NPR 62,000')).toBeInViewport({ ratio: 1 });
    const book = bar.getByRole('link', { name: 'Book a departure' });
    await expect(book).toBeInViewport({ ratio: 1 });

    await page.getByRole('heading', { name: 'Cancellation policy' }).scrollIntoViewIfNeeded();
    await expect(book).toBeInViewport({ ratio: 1 });
    await book.click();
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fbooking%2Flangtang-valley-trek$/);
  });

  test('section links reach every section', async ({ page }) => {
    await page.goto(path);
    const nav = page.getByRole('navigation', { name: 'On this page' });
    for (const [link, title] of [
      ['Dates', 'Departure dates'],
      ['Route', 'Day by day'],
      ['Included', 'What the price covers'],
      ['Cancellation', 'Cancellation policy'],
    ] as const) {
      await nav.getByRole('link', { name: link }).click();
      await expect(page.getByRole('heading', { level: 2, name: title })).toBeInViewport();
    }
  });
});

test('dates that can be booked come first', async ({ page }) => {
  await page.goto(path);
  const rows = page.locator('#dates').getByRole('listitem');
  await expect(rows).toHaveCount(6);
  for (const i of [0, 1, 2]) {
    await expect(rows.nth(i).getByRole('link', { name: /book this date/i })).toBeVisible();
  }
  await expect(rows.nth(3)).toContainText('Departed');
});

test('the route is not called the plan when its days differ from the trip', async ({ page }) => {
  await page.goto(path);
  await expect(page.getByText(/This trip takes 7 days, so its plan will differ/)).toBeVisible();
});
