import { expect, test, type Page } from '@playwright/test';
import { ownerFor, randomIp, signInAsAdmin } from './helpers/admin';

test.beforeEach(async ({ page }, info) => {
  info.setTimeout(180_000);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1280, height: 860 },
  );
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

/** A date this many days from now, as the date input takes it. */
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

async function addDate(page: Page, date: string, seats: string) {
  const add = page
    .getByRole('main')
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Add date' }) });
  await add.getByLabel('Date').fill(date);
  await add.getByLabel('Seats').fill(seats);
  await add.getByRole('button', { name: 'Add date' }).click();
  await expect(page.getByRole('main').locator(`time[datetime="${date}"]`).first()).toBeVisible();
}

test('a package: typed price, two dates, one closed, published with the server price', async ({
  page,
}, info) => {
  await signInAsAdmin(page, ownerFor(16, info));
  const main = page.getByRole('main');
  const id = `${info.project.name === 'mobile' ? 'm' : 'd'}${Date.now().toString(36)}`;
  const title = `Langtang slow walk ${id}`;
  const offset = info.project.name === 'mobile' ? 0 : 5;
  const open = inDays(200 + offset);
  const closed = inDays(230 + offset);

  await page.goto('/admin/packages/new');
  await expect(main.getByText('Save the package first, then add its dates.')).toBeVisible();
  await main.getByRole('textbox', { name: 'Title', exact: true }).fill(title);
  await main.getByLabel('Destination').selectOption({ label: 'Langtang Valley' });
  await main.getByLabel('Route').selectOption({ index: 1 });
  await main.getByRole('textbox', { name: 'Days' }).fill('9');
  await main.getByRole('textbox', { name: 'Price per person' }).fill('1250.505');
  await main.getByLabel('Currency').selectOption('USD');
  await main.getByLabel('Lead guide').selectOption({ label: 'Dawa T.' });
  await main.getByRole('button', { name: 'Create draft' }).click();
  const summary = main.getByRole('alert').filter({ hasText: 'to fix before saving' });
  await expect(summary).toContainText('Price per person: Use at most two decimals');

  await main.getByRole('textbox', { name: 'Price per person' }).fill('1,250.50');
  await main.getByRole('button', { name: 'Create draft' }).click();
  await expect(page).toHaveURL(/\/admin\/packages\/[0-9a-f-]{36}$/);
  await expect(page.getByText('Created.', { exact: true }).first()).toBeVisible();
  // Shown back the way it is typed, from the stored integer.
  await expect(main.getByRole('textbox', { name: 'Price per person' })).toHaveValue('1250.50');

  // Two dates; a past one is refused.
  const add = main.locator('form').filter({ has: page.getByRole('button', { name: 'Add date' }) });
  await add.getByLabel('Date').fill(inDays(-3));
  await add.getByLabel('Seats').fill('8');
  await add.getByRole('button', { name: 'Add date' }).click();
  await expect(add.getByText('Choose a date after today.')).toBeVisible();
  await addDate(page, open, '8');
  await addDate(page, closed, '6');

  // Close the second date.
  const row = main
    .getByRole('listitem')
    .filter({ has: page.locator(`time[datetime="${closed}"]`) });
  await row.getByRole('button', { name: /^Change / }).click();
  await row.getByLabel('Bookings').selectOption('closed');
  await row.getByRole('button', { name: 'Save date' }).click();
  await expect(row.getByText('Closed', { exact: true })).toBeVisible();

  await main.getByRole('button', { name: 'Publish' }).click();
  await expect(main.getByText('Published: visitors can see it.')).toBeVisible();

  // The public page: the stored price, the open date bookable, the closed one not.
  const slug = `langtang-slow-walk-${id}`;
  await page.goto(`/packages/${slug}`);
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await expect(page.getByText('USD 1,250.50').filter({ visible: true }).first()).toBeVisible();
  const dates = page.locator('#dates');
  await expect(
    dates
      .locator('li')
      .filter({ has: page.locator(`time[datetime="${open}"]`) })
      .getByRole('link', { name: /^Book this date/ }),
  ).toBeVisible();
  const closedRow = dates.locator('li').filter({ has: page.locator(`time[datetime="${closed}"]`) });
  await expect(closedRow.getByText('Sold out')).toBeVisible();
  await expect(closedRow.getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Dawa T.' }).first()).toBeVisible();

  // Listed on /packages.
  await page.goto('/packages');
  await expect(page.getByRole('link', { name: title })).toBeVisible();
});

test('on a phone each list filter takes a full row, so its choice can be read', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'mobile', 'the phone layout');
  await signInAsAdmin(page, ownerFor(39, info));
  await page.goto('/admin/packages');
  const main = page.getByRole('main');
  const search = await main.getByLabel('Search').boundingBox();
  for (const label of ['Status', 'Destination']) {
    const box = await main.getByLabel(label).boundingBox();
    expect(box?.width, `${label} width`).toBeGreaterThan((search?.width ?? 0) - 1);
  }
  await expect(main.getByLabel('Status')).toHaveValue('');
  await expect(main.getByLabel('Status').locator('option:checked')).toHaveText('All statuses');
});
