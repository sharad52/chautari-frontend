import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';
import { ADMIN_PASSWORD, ownerFor, randomIp, signInAsAdmin } from './helpers/admin';
import { signInAsVisitor, visitorFor } from './helpers/visitor';

// Its own package, so these bookings never use up the seats other specs look at.
const slug = 'upper-mustang-trek';
const main = (page: Page) => page.getByRole('main');

// Each test books, pays and signs an admin in (which may wait for a fresh code).
test.describe.configure({ timeout: 120_000 });

async function newPage(browser: Browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
  return page;
}

/** A visitor books one place and pays on the test checkout: the booking waits for the agency. */
async function paidBooking(page: Page, n: number, info: TestInfo) {
  await signInAsVisitor(page, visitorFor(n, info), `/booking/${slug}`);
  await main(page).getByRole('radio', { disabled: false }).first().check();
  await main(page).getByLabel('Number of people').fill('1');
  await main(page).getByRole('button', { name: 'See the price' }).click();
  await main(page).getByRole('button', { name: 'Review the booking' }).click();
  await main(page).getByRole('button', { name: 'Confirm and go to payment' }).click();
  await expect(page).toHaveURL(/\/pay\?booking=HST-/);
  const number = new URL(page.url()).searchParams.get('booking') ?? '';
  await main(page).getByRole('button', { name: /^Pay / }).click();
  await page.getByRole('button', { name: 'Pay', exact: true }).click();
  await expect(main(page).getByRole('heading', { name: 'Payment received' })).toBeVisible();
  return number;
}

async function openInAdmin(page: Page, number: string) {
  await page.goto(`/admin/bookings?q=${number}`);
  await main(page)
    .getByRole('link', { name: `Open booking ${number}` })
    .click();
  await expect(
    main(page).getByRole('heading', { level: 1, name: `Booking ${number}` }),
  ).toBeVisible();
}

async function move(page: Page, label: string) {
  await main(page).getByRole('button', { name: label }).click();
  const dialog = page.getByRole('dialog', { name: /^Change booking/ });
  await dialog.getByRole('button', { name: label }).click();
}

test('the admin confirms a paid booking; the visitor asks to cancel and the admin sees why', async ({
  browser,
}, info) => {
  const visitor = await newPage(browser);
  const number = await paidBooking(visitor, 16, info);

  const admin = await newPage(browser);
  await signInAsAdmin(admin, ownerFor(26, info));
  await openInAdmin(admin, number);
  await expect(main(admin).getByText('Paid, waiting for the agency').first()).toBeVisible();
  // Read only: no refund or payment edit buttons.
  await expect(main(admin).getByRole('button', { name: /refund/i })).toHaveCount(0);
  await move(admin, 'Confirm booking');
  await expect(main(admin).getByText('Saved. The booking is now: Confirmed.')).toBeVisible();

  await visitor.goto(`/account/bookings/${number}`);
  await main(visitor).getByLabel('Why do you want to cancel?').fill('Injured my knee');
  await main(visitor).getByRole('button', { name: 'Send cancellation request' }).click();
  await expect(main(visitor).getByText('Request sent. The agency will email you.')).toBeVisible();
  await expect(main(visitor).getByText('Injured my knee')).toBeVisible();

  await admin.reload();
  await expect(main(admin).getByRole('heading', { name: 'Cancellation request' })).toBeVisible();
  await expect(main(admin).getByText('Injured my knee')).toBeVisible();
});

test('cancelling a confirmed, paid booking asks for the password and says to refund at the provider', async ({
  browser,
}, info) => {
  const visitor = await newPage(browser);
  const number = await paidBooking(visitor, 17, info);
  const admin = await newPage(browser);
  await signInAsAdmin(admin, ownerFor(27, info));
  await openInAdmin(admin, number);
  await move(admin, 'Confirm booking');
  await expect(main(admin).getByText('Saved. The booking is now: Confirmed.')).toBeVisible();
  await admin.reload();

  await expect(
    main(admin).getByText(/Refund it in the payment provider’s dashboard/),
  ).toBeVisible();
  await move(admin, 'Cancel booking');
  const reauth = admin.getByRole('dialog', { name: 'Confirm it is you' });
  await reauth.getByLabel('Password').fill(ADMIN_PASSWORD);
  await reauth.getByRole('button', { name: 'Confirm' }).click();
  await expect(
    main(admin).getByText(
      'Saved. The booking is now: Cancelled. Refund the payment in the payment provider’s dashboard.',
    ),
  ).toBeVisible();
});

test('a change made in another tab is refused as a conflict, not overwritten', async ({
  browser,
}, info) => {
  const visitor = await newPage(browser);
  const number = await paidBooking(visitor, 18, info);
  const admin = await newPage(browser);
  await signInAsAdmin(admin, ownerFor(28, info));
  await openInAdmin(admin, number);
  const second = await admin.context().newPage();
  await second.goto(admin.url());

  await move(admin, 'Confirm booking');
  await expect(main(admin).getByText('Saved. The booking is now: Confirmed.')).toBeVisible();
  // The second tab still shows the old status and version.
  await move(second, 'Decline booking');
  await expect(main(second).getByRole('alert')).toContainText(/not allowed|changed this booking/);
});

test('the list filters by status and finds a booking by number', async ({ browser }, info) => {
  const visitor = await newPage(browser);
  const number = await paidBooking(visitor, 19, info);
  const admin = await newPage(browser);
  await signInAsAdmin(admin, ownerFor(29, info));
  await admin.goto('/admin/bookings?status=pending_confirmation');
  await expect(main(admin).getByRole('link', { name: `Open booking ${number}` })).toBeVisible();
  await admin.goto('/admin/bookings?status=confirmed');
  await expect(main(admin).getByRole('link', { name: `Open booking ${number}` })).toHaveCount(0);
});
