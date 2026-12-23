import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { randomIp } from './helpers/admin';
import { signInAsVisitor, visitorFor } from './helpers/visitor';

// Its own package, so these bookings never use up the seats other specs look at.
const slug = 'manaslu-circuit-trek';
const main = (page: Page) => page.getByRole('main');

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

async function book(page: Page, n: number, info: TestInfo) {
  await signInAsVisitor(page, visitorFor(n, info), `/booking/${slug}`);
  await main(page).getByRole('radio', { disabled: false }).first().check();
  await main(page).getByLabel('Number of people').fill('1');
  await main(page).getByRole('button', { name: 'See the price' }).click();
  await main(page).getByRole('button', { name: 'Review the booking' }).click();
  await main(page).getByRole('button', { name: 'Confirm and go to payment' }).click();
  await expect(page).toHaveURL(/\/pay\?booking=HST-/);
  return new URL(page.url()).searchParams.get('booking') ?? '';
}

test('a visitor with no bookings sees an empty list', async ({ page }, info) => {
  await signInAsVisitor(page, visitorFor(11, info), '/account/bookings');
  await expect(main(page).getByRole('heading', { level: 1, name: 'My bookings' })).toBeVisible();
  await expect(main(page).getByText('No bookings yet')).toBeVisible();
});

test('lists the booking, opens it, and cancels it while unpaid', async ({ page }, info) => {
  const number = await book(page, 12, info);
  await page.goto('/account/bookings');
  const item = main(page).getByRole('listitem').filter({ hasText: number });
  await expect(item).toContainText('Waiting for payment');
  await item.getByRole('link').click();
  await expect(page).toHaveURL(new RegExp(`/account/bookings/${number}$`));
  await expect(main(page).getByRole('link', { name: 'Pay now' })).toBeVisible();

  // The tick box is required first.
  await main(page).getByRole('button', { name: 'Cancel booking' }).click();
  await expect(main(page).getByLabel('Yes, I want to cancel this booking')).toBeVisible();
  await main(page).getByLabel('Yes, I want to cancel this booking').check();
  await main(page).getByRole('button', { name: 'Cancel booking' }).click();
  await expect(
    main(page).getByText('Booking cancelled. The seats are back on sale.'),
  ).toBeVisible();
  await expect(main(page).getByText('Cancelled', { exact: true })).toBeVisible();
  await expect(main(page).getByRole('link', { name: 'Pay now' })).toHaveCount(0);
});

test("another visitor's booking is the same 404 as an unknown number", async ({
  browser,
  page,
}, info) => {
  const number = await book(page, 13, info);
  const other = await browser.newContext();
  const b = await other.newPage();
  await b.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
  await signInAsVisitor(b, visitorFor(14, info));
  for (const path of [
    `/account/bookings/${number}`,
    `/booking/${slug}/pay?booking=${number}`,
    `/booking/${slug}/confirmation?booking=${number}`,
  ]) {
    const res = await b.goto(path);
    expect(res?.status(), path).toBe(404);
    await expect(
      b.getByRole('heading', { level: 1, name: 'This trail does not go anywhere' }),
    ).toBeVisible();
  }
  const unknown = await b.goto('/account/bookings/HST-ZZZZZZ');
  expect(unknown?.status()).toBe(404);
  await expect(
    b.getByRole('heading', { level: 1, name: 'This trail does not go anywhere' }),
  ).toBeVisible();
  await other.close();
});

test('the account menu and page lead to My bookings', async ({ page }, info) => {
  await signInAsVisitor(page, visitorFor(15, info), '/account');
  await main(page).getByRole('link', { name: 'My bookings' }).click();
  await expect(page).toHaveURL(/\/account\/bookings$/);
});
