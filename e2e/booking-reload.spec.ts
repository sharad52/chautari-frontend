import { expect, test, type Page } from '@playwright/test';

const path = '/packages/langtang-valley-trek/book';
const next = (page: Page) => page.getByRole('button', { name: 'Continue' });
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 2, name });

async function fillUpToReview(page: Page) {
  await page.goto(path);
  await page.getByRole('radio', { disabled: false }).first().check();
  await next(page).click();
  await page.getByRole('button', { name: 'One more person' }).click();
  await next(page).click();
  await page.getByLabel(/full name/i).fill('Asha Trekker');
  await page.getByLabel(/^email/i).fill('asha@example.com');
  await page.getByLabel(/phone/i).fill('+44 7700 900123');
  await page.getByLabel(/nationality/i).fill('British');
}

const stored = (page: Page) =>
  page.evaluate(() => Object.entries(window.sessionStorage).flat().join(' '));

test('reloading keeps the step and every answer', async ({ page }) => {
  await fillUpToReview(page);
  await page.reload();
  await expect(heading(page, 'Your details')).toBeVisible();
  await expect(page.getByLabel(/full name/i)).toHaveValue('Asha Trekker');
  await expect(page.getByLabel(/^email/i)).toHaveValue('asha@example.com');

  await next(page).click();
  await expect(page).toHaveURL(/\?step=review$/);
  await page.reload();
  await expect(heading(page, 'Check and confirm')).toBeVisible();
  await expect(page.getByText('asha@example.com')).toBeVisible();
  await expect(page.locator('form').getByText('NPR 124,000')).toBeVisible();
  expect(page.url()).not.toMatch(/asha|example|7700/i);
});

test('Back and Forward move one step at a time', async ({ page }) => {
  await fillUpToReview(page);
  await page.goBack();
  await expect(heading(page, 'How many people')).toBeFocused();
  await expect(page.getByLabel('Number of people')).toHaveValue('2');
  await page.goBack();
  await expect(heading(page, 'Choose a date')).toBeFocused();
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(1);
  await page.goForward();
  await page.goForward();
  await expect(page.getByLabel(/full name/i)).toHaveValue('Asha Trekker');
});

test('a finished booking survives a reload, and the contact details are forgotten', async ({
  page,
}) => {
  await fillUpToReview(page);
  await next(page).click();
  expect(await stored(page)).toContain('asha@example.com');
  await page.getByRole('button', { name: 'Confirm demo booking' }).click();
  await expect(heading(page, 'Booking received')).toBeFocused();
  const number = (await page.locator('[data-booking-number]').textContent())?.trim() ?? '';
  expect(number).toMatch(/^CH-/);
  await expect.poll(() => stored(page)).not.toMatch(/Asha|asha@example|7700|British/);

  await page.reload();
  await expect(heading(page, 'Booking received')).toBeVisible();
  await expect(page.locator('[data-booking-number]')).toHaveText(number);
  await expect(page.getByRole('button', { name: 'Copy number' })).toBeVisible();

  // Back starts a new booking: the same one cannot be sent twice.
  await page.goBack();
  await expect(heading(page, 'Choose a date')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirm demo booking' })).toHaveCount(0);
  await page.goForward();
  await expect(page.locator('[data-booking-number]')).toHaveText(number);
});

test('leaving for another page and coming back keeps the answers', async ({ page }) => {
  await fillUpToReview(page);
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Langtang Valley and Kyanjin Ri' })
    .click();
  await expect(page).toHaveURL(/\/packages\/langtang-valley-trek$/);
  await page.goBack();
  await expect(heading(page, 'Your details')).toBeVisible();
  await expect(page.getByLabel(/full name/i)).toHaveValue('Asha Trekker');
});

test('a step that was not reached, and a date that is gone, lead to the dates', async ({
  page,
}) => {
  await page.goto(`${path}?step=review`);
  await expect(heading(page, 'Choose a date')).toBeVisible();
  await page.goto(`${path}?step=done`);
  await expect(heading(page, 'Choose a date')).toBeVisible();

  const gone = await page.getByRole('radio', { disabled: true }).first().getAttribute('value');
  await page.goto(`${path}?departure=${gone}`);
  await expect(page.getByText('That date is no longer open. Choose another one.')).toBeVisible();
});
