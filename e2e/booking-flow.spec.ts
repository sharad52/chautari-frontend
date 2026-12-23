import { expect, test, type Page } from '@playwright/test';
import { randomIp } from './helpers/admin';
import { logInHere, signInAsVisitor, visitorFor } from './helpers/visitor';

const slug = 'langtang-valley-trek';
const main = (page: Page) => page.getByRole('main');
const heading = (page: Page, name: string) =>
  main(page).getByRole('heading', { level: 2, name, exact: true });

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

async function chooseFirstDate(page: Page, people: number) {
  await main(page).getByRole('radio', { disabled: false }).first().check();
  await main(page).getByLabel('Number of people').fill(String(people));
  await main(page).getByRole('button', { name: 'See the price' }).click();
  await expect(heading(page, 'Lead traveller')).toBeVisible();
}

async function toReview(page: Page) {
  await main(page).getByRole('button', { name: 'Review the booking' }).click();
  await expect(heading(page, 'Check and confirm')).toBeVisible();
}

test('signed out, "Book this date" asks to log in and comes back to that date', async ({
  page,
}, info) => {
  await page.goto(`/packages/${slug}`);
  const link = page.getByRole('link', { name: /^Book this date/ }).first();
  const label = (await link.getAttribute('aria-label')) ?? '';
  await link.click();
  await expect(page).toHaveURL(
    /\/login\?returnTo=%2Fbooking%2Flangtang-valley-trek%3Fdeparture%3D/,
  );
  await logInHere(page, visitorFor(0, info));
  await expect(page).toHaveURL(/\/booking\/langtang-valley-trek\?departure=/);
  await expect(heading(page, 'Choose a date and group size')).toBeVisible();
  const date = label.replace(/^Book this date:\s*/, '');
  await expect(main(page).getByRole('radio', { checked: true })).toHaveAccessibleName(
    new RegExp(date),
  );
});

test('books with the server price: details come from the account, the review shows the quote', async ({
  page,
}, info) => {
  await signInAsVisitor(page, visitorFor(1, info), `/booking/${slug}`);
  await chooseFirstDate(page, 2);
  // Filled in from the account, and editable.
  await expect(main(page).getByLabel('Email')).toHaveValue(visitorFor(1, info));
  await main(page).getByLabel('Full name').fill('Asha Trekker');
  await toReview(page);
  await expect(main(page).getByText('NPR 124,000').first()).toBeVisible();
  await expect(main(page).getByText(/Price held until \d\d:\d\d \(Nepal time\)/)).toBeVisible();
  await expect(main(page).getByText('Asha Trekker', { exact: false })).toBeVisible();
  await main(page).getByRole('button', { name: 'Confirm and go to payment' }).click();
  await expect(page).toHaveURL(/\/booking\/langtang-valley-trek\/pay\?booking=HST-[A-Z0-9]{6}$/);
});

test('a price or another package slipped into the form changes nothing', async ({ page }, info) => {
  await signInAsVisitor(page, visitorFor(2, info), `/booking/${slug}`);
  await main(page).getByRole('radio', { disabled: false }).first().check();
  await main(page).getByLabel('Number of people').fill('2');
  // Tamper: add price fields the server must ignore.
  await page.evaluate(() => {
    const form = document.querySelector('form:has(input[name="departureId"])');
    for (const [name, value] of [
      ['total', '1'],
      ['pricePerPerson', '1'],
      ['amount', '1'],
    ]) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = name ?? '';
      input.value = value ?? '';
      form?.append(input);
    }
  });
  await main(page).getByRole('button', { name: 'See the price' }).click();
  await toReview(page);
  await expect(main(page).getByText('NPR 124,000').first()).toBeVisible();

  // Tamper: point the form at another package. The server refuses it.
  await page.goto(`/booking/${slug}`);
  await main(page).getByRole('radio', { disabled: false }).first().check();
  await page.evaluate(() => {
    const input = document.querySelector<HTMLInputElement>('input[name="packageId"]');
    if (input) input.value = '00000000-0000-4000-8000-000000000000';
  });
  await main(page).getByRole('button', { name: 'See the price' }).click();
  await expect(main(page).getByRole('alert')).toContainText('Something went wrong');
});

test('a double click books once; going back leads on to the same booking', async ({
  page,
}, info) => {
  await signInAsVisitor(page, visitorFor(3, info), `/booking/${slug}`);
  await chooseFirstDate(page, 1);
  await toReview(page);
  await main(page).getByRole('button', { name: 'Confirm and go to payment' }).dblclick();
  await expect(page).toHaveURL(/\/pay\?booking=HST-/);
  const number = new URL(page.url()).searchParams.get('booking') ?? '';
  await page.goto(`/booking/${slug}?step=review`);
  await expect(
    main(page).getByText(`You have already booked this trip as ${number}.`),
  ).toBeVisible();
  await expect(main(page).getByRole('button', { name: 'Confirm and go to payment' })).toHaveCount(
    0,
  );
});

test('refuses a card number in the note and keeps what was typed', async ({ page }, info) => {
  await signInAsVisitor(page, visitorFor(4, info), `/booking/${slug}`);
  await chooseFirstDate(page, 1);
  await main(page)
    .getByLabel(/Anything we should know/)
    .fill('Card 4111 1111 1111 1111');
  await main(page).getByRole('button', { name: 'Review the booking' }).click();
  await expect(main(page).getByRole('alert').filter({ hasText: 'card number' })).toBeVisible();
  await expect(main(page).getByLabel(/Anything we should know/)).toHaveValue(
    'Card 4111 1111 1111 1111',
  );
});

test('the steps work with JavaScript turned off', async ({ browser }, info) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
  await signInAsVisitor(page, visitorFor(5, info), `/booking/${slug}`);
  await chooseFirstDate(page, 1);
  await toReview(page);
  await main(page).getByRole('button', { name: 'Confirm and go to payment' }).click();
  await expect(page).toHaveURL(/\/pay\?booking=HST-/);
  await context.close();
});
