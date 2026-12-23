import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { randomIp } from './helpers/admin';
import { signInAsVisitor, visitorFor } from './helpers/visitor';

// Its own package, so these bookings never use up the seats other specs look at.
const slug = 'gokyo-lakes-trek';
const main = (page: Page) => page.getByRole('main');

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

/** Books one place through the real steps and stops on the payment page. */
async function bookToPayment(page: Page, n: number, info: TestInfo) {
  await signInAsVisitor(page, visitorFor(n, info), `/booking/${slug}`);
  await main(page).getByRole('radio', { disabled: false }).first().check();
  await main(page).getByLabel('Number of people').fill('1');
  await main(page).getByRole('button', { name: 'See the price' }).click();
  await main(page).getByRole('button', { name: 'Review the booking' }).click();
  await main(page).getByRole('button', { name: 'Confirm and go to payment' }).click();
  await expect(page).toHaveURL(/\/booking\/gokyo-lakes-trek\/pay\?booking=HST-/);
  return new URL(page.url()).searchParams.get('booking') ?? '';
}

async function toCheckout(page: Page) {
  await main(page).getByRole('button', { name: /^Pay / }).click();
  await expect(page).toHaveURL(/\/mock-checkout\/[0-9a-f-]{36}$/);
  await expect(page.getByText('Test payment page, no money moves.')).toBeVisible();
  return page.url().split('/').at(-1) ?? '';
}

const status = (page: Page, name: string) =>
  main(page).getByRole('heading', { level: 2, name, exact: true });

test('pays on the provider page; the booking then waits for the agency', async ({ page }, info) => {
  const number = await bookToPayment(page, 6, info);
  await expect(main(page).getByText(/never see or store your card details/)).toBeVisible();
  await expect(main(page).locator('input[type="text"], input[inputmode="numeric"]')).toHaveCount(0);
  const paymentId = await toCheckout(page);
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`/booking/gokyo-lakes-trek/confirmation\\?booking=${number}$`),
  );
  await expect(status(page, 'Payment received')).toBeVisible();
  await expect(main(page).getByText(/^Paid: (NPR|USD) [\d,]+$/)).toBeVisible();

  // Paying twice: the payment page and the old checkout both refuse.
  await page.goto(`/booking/${slug}/pay?booking=${number}`);
  await expect(page).toHaveURL(/\/confirmation\?booking=/);
  await page.goto(`/mock-checkout/${paymentId}`);
  await expect(page.getByText('This checkout is finished.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pay', exact: true })).toHaveCount(0);
});

test('a forged "paid" return does not confirm anything', async ({ page }, info) => {
  const number = await bookToPayment(page, 7, info);
  const paymentId = await toCheckout(page);
  // Skip the provider and claim success in the return address.
  await page.goto(`/payments/return?payment=${paymentId}&booking=${number}&status=paid`);
  await expect(page).toHaveURL(/\/confirmation\?booking=/);
  await expect(status(page, 'Confirming payment')).toBeVisible();
  await expect(main(page).getByText(/^Paid:/)).toHaveCount(0);
});

test('a pending payment stays "Confirming payment" until the provider decides', async ({
  page,
}, info) => {
  await bookToPayment(page, 8, info);
  await toCheckout(page);
  await page.getByRole('button', { name: 'Leave pending' }).click();
  await expect(status(page, 'Confirming payment')).toBeVisible();
  await expect(main(page).getByText('Checking every few seconds…')).toBeVisible();
  // Two polls later it still says so, and offers no second payment.
  await page.waitForTimeout(6500);
  await expect(status(page, 'Confirming payment')).toBeVisible();
  await expect(main(page).getByRole('link', { name: /Try paying again|Pay now/ })).toHaveCount(0);
  await expect(main(page).getByRole('link', { name: 'Check again' })).toBeVisible();
});

test('a failed payment offers a retry with a new checkout', async ({ page }, info) => {
  await bookToPayment(page, 9, info);
  const first = await toCheckout(page);
  await page.getByRole('button', { name: 'Fail' }).click();
  await expect(status(page, 'The payment did not go through')).toBeVisible();
  await main(page).getByRole('link', { name: 'Try paying again' }).click();
  await expect(
    main(page).getByText('The last payment did not go through.', { exact: false }),
  ).toBeVisible();
  const second = await toCheckout(page);
  expect(second).not.toBe(first);
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await expect(status(page, 'Payment received')).toBeVisible();
});

test('going back from the checkout and paying again resumes the same checkout', async ({
  page,
}, info) => {
  await bookToPayment(page, 10, info);
  const first = await toCheckout(page);
  await page.goBack();
  await expect(page).toHaveURL(/\/pay\?booking=/);
  expect(await toCheckout(page)).toBe(first);
});
