import { expect, test, type Page } from '@playwright/test';

const path = '/packages/langtang-valley-trek/book';
test.use({ viewport: { width: 375, height: 667 } });

/** From the first step to "Check and confirm", for two people on the date with two seats left. */
async function fillUpToReview(page: Page) {
  await page.goto(path);
  await page
    .locator('label')
    .filter({ has: page.getByText('2 seats left', { exact: true }) })
    .getByRole('radio')
    .check();
  const next = page.getByRole('button', { name: 'Continue' });
  await next.click();
  await page.getByRole('button', { name: 'One more person' }).click();
  await next.click();
  await page.getByLabel(/full name/i).fill('Asha Trekker');
  await page.getByLabel(/^email/i).fill('asha@example.com');
  await page.getByLabel(/phone/i).fill('+44 7700 900123');
  await page.getByLabel(/nationality/i).fill('British');
  await next.click();
  await expect(page.getByRole('heading', { name: 'Check and confirm' })).toBeVisible();
}

test('route, guide, price and the next button show on the first screen', async ({ page }) => {
  await page.goto(path);
  await expect(page.getByText('Syabrubesi (return)')).toBeInViewport();
  await expect(page.getByText('Guide: Dawa T.')).toBeInViewport();
  const bar = page.getByRole('region', { name: 'Price and next step' });
  await expect(bar.getByText('NPR 62,000')).toBeInViewport({ ratio: 1 });
  const next = bar.getByRole('button', { name: 'Continue' });
  await expect(next).toBeInViewport({ ratio: 1 });

  // Without a date: the message shows and focus goes to the first open date.
  await next.click();
  await expect(page.getByRole('alert').getByText('Choose a departure date.')).toBeInViewport();
  const firstOpen = page.getByRole('radio', { disabled: false }).first();
  await expect(firstOpen).toBeFocused();
  await firstOpen.check();
  await next.click();
  await page.getByRole('button', { name: 'One more person' }).click();
  await expect(bar.getByText('NPR 124,000')).toBeVisible();
});

test('a date that sells out leads back to the dates and keeps the details', async ({
  page,
  context,
}) => {
  await fillUpToReview(page);
  const other = await context.newPage();
  await fillUpToReview(other);
  await other.getByRole('button', { name: 'Confirm demo booking' }).click();
  await expect(other.getByRole('heading', { name: 'Booking received' })).toBeVisible();

  await page.getByRole('button', { name: 'Confirm demo booking' }).click();
  await expect(page.getByRole('heading', { name: 'Choose a date' })).toBeFocused();
  await expect(page.getByRole('alert').getByText(/just sold out/)).toBeInViewport();
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);

  await page.getByRole('radio', { disabled: false }).first().check();
  // Nothing else needs changing, so this leads straight back to the last step.
  await page.getByRole('button', { name: 'Save and review' }).click();
  await expect(page.getByRole('heading', { name: 'Check and confirm' })).toBeFocused();
  await expect(page.getByText('Asha Trekker')).toBeVisible();
});
