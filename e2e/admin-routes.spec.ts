import { expect, test, type Page } from '@playwright/test';
import { ownerFor, randomIp, signInAsAdmin } from './helpers/admin';

test.beforeEach(async ({ page }, info) => {
  info.setTimeout(150_000);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1280, height: 860 },
  );
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

const tag = (info: { project: { name: string } }) =>
  `${info.project.name} ${Date.now().toString(36)}`;
const toast = (page: Page, text: string) => page.getByText(text, { exact: true }).first();

async function fillDay(page: Page, n: number, title: string, to: string) {
  const main = page.getByRole('main');
  const i = n - 1;
  await main.getByRole('textbox', { name: 'Title', exact: true }).nth(i).fill(title);
  await main.getByRole('textbox', { name: 'From', exact: true }).nth(i).fill('Lukla');
  await main.getByRole('textbox', { name: 'To', exact: true }).nth(i).fill(to);
  await main
    .getByRole('textbox', { name: 'Altitude where you sleep, in metres' })
    .nth(i)
    .fill('3440');
  await main
    .getByRole('textbox', { name: 'Latitude' })
    .nth(i)
    .fill(`27.${80 + n}`);
  await main.getByRole('textbox', { name: 'Longitude' }).nth(i).fill('86.71');
}

test('a route: days in order, moved, published, then shown on its destination', async ({
  page,
}, info) => {
  await signInAsAdmin(page, ownerFor(14, info));
  const main = page.getByRole('main');
  const suffix = tag(info);

  // A draft destination to attach the route to.
  const destination = `Route Test Valley ${suffix}`;
  await page.goto('/admin/destinations/new');
  await main.getByRole('textbox', { name: 'Name', exact: true }).fill(destination);
  await main.getByLabel('Region').selectOption({ index: 1 });
  await main
    .getByRole('textbox', { name: 'Summary' })
    .fill('A valley used to test routes from the admin panel.');
  await main.getByLabel('Difficulty').selectOption('easy');
  await main.getByRole('textbox', { name: 'Shortest' }).fill('2');
  await main.getByRole('textbox', { name: 'Longest' }).fill('3');
  await main.getByRole('textbox', { name: 'Highest point, in metres' }).fill('3500');
  await main.getByRole('checkbox', { name: 'Spring' }).check();
  await main.getByRole('textbox', { name: 'Starts at' }).fill('Lukla');
  await main.getByRole('textbox', { name: 'Ends at' }).fill('Namche');
  await main.getByRole('button', { name: 'Create draft' }).click();
  await expect(page).toHaveURL(/\/admin\/destinations\/[0-9a-f-]{36}$/);
  const destinationUrl = page.url();

  // A route with a missing map point: the summary names the day and the field.
  await page.goto('/admin/routes/new');
  const route = `Valley Loop ${suffix}`;
  await main.getByRole('textbox', { name: 'Name', exact: true }).fill(route);
  await main.getByLabel('Destination').selectOption({ label: destination });
  await fillDay(page, 1, 'Fly in and walk', 'Phakding');
  await main.getByRole('textbox', { name: 'Latitude' }).first().fill('');
  await main.getByRole('button', { name: 'Add a day' }).click();
  await expect(main.getByRole('textbox', { name: 'Title', exact: true }).nth(1)).toBeFocused();
  await fillDay(page, 2, 'Climb to Namche', 'Namche Bazaar');
  await main.getByRole('button', { name: 'Create draft' }).click();
  const summary = main.getByRole('alert').filter({ hasText: 'to fix before saving' });
  await expect(summary).toBeFocused();
  await expect(summary).toContainText('Day 1, Map point');
  // Everything typed is still there.
  await expect(main.getByRole('textbox', { name: 'Title', exact: true }).nth(1)).toHaveValue(
    'Climb to Namche',
  );

  // Fix it, move day 2 up, save: the days are saved in the new order.
  await main.getByRole('textbox', { name: 'Latitude' }).first().fill('27.70');
  await main.getByRole('button', { name: 'Move day 2 up' }).click();
  await expect(main.getByRole('button', { name: 'Move day 1 down' })).toBeFocused();
  await main.getByRole('button', { name: 'Create draft' }).click();
  await expect(page).toHaveURL(/\/admin\/routes\/[0-9a-f-]{36}$/);
  await expect(toast(page, 'Created.')).toBeVisible();
  await expect(main.getByRole('textbox', { name: 'Title', exact: true }).first()).toHaveValue(
    'Climb to Namche',
  );

  await main.getByRole('button', { name: 'Show the days on a map' }).click();
  await expect(main.getByText('2 days drawn.')).toBeVisible();

  await main.getByRole('button', { name: 'Publish' }).click();
  await expect(main.getByText('Published: visitors can see it.')).toBeVisible();

  // Choose it on the destination; the preview shows its days.
  await page.goto(destinationUrl);
  await main.getByLabel('Route shown on this page').selectOption({ label: route });
  await main.getByRole('button', { name: 'Save changes' }).first().click();
  await expect(toast(page, 'Changes saved.')).toBeVisible();
  await main.getByRole('link', { name: 'Preview' }).click();
  await expect(page.getByText('Climb to Namche').first()).toBeVisible();

  // The route list finds it by destination.
  await page.goto('/admin/routes');
  await main.getByLabel('Destination').selectOption({ label: destination });
  await main.getByRole('button', { name: 'Search' }).click();
  await expect(main.getByRole('link', { name: route, exact: true })).toBeVisible();
  await expect(main.getByText('2 days')).toBeVisible();
});
