import { expect, test, type Page } from '@playwright/test';
import { ownerFor, randomIp, signInAsAdmin } from './helpers/admin';

// One home page for the whole site: these tests change it in turn, and put it back.
test.describe.configure({ mode: 'serial' });

test.beforeEach(async ({ page }, info) => {
  info.setTimeout(180_000);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1280, height: 860 },
  );
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

const desktopOnly = (name: string) =>
  test.skip(name !== 'desktop', 'the shared home page is edited by one project');

async function saveOrder(page: Page) {
  await page.getByRole('button', { name: 'Save order' }).click();
  await expect(page.getByText('Order saved. The home page shows it now.')).toBeVisible();
}

async function headingOrder(page: Page, ids: string[]) {
  return page
    .locator(ids.map((id) => `#${id}`).join(', '))
    .evaluateAll((els) => els.map((e) => e.id));
}

test('a new hero title shows on the home page', async ({ page }, info) => {
  desktopOnly(info.project.name);
  await signInAsAdmin(page, ownerFor(22, info));
  const main = page.getByRole('main');
  await page.goto('/admin/homepage/hero');
  const title = main.locator('#f-title');
  const before = await title.inputValue();
  const next = `Walk Nepal with clear prices ${Date.now().toString(36)}`;
  await title.fill(next);
  await main.getByRole('button', { name: 'Save section' }).click();
  await expect(main.getByText('Section saved. The home page shows it now.')).toBeVisible();

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(next);

  await page.goto('/admin/homepage/hero');
  await title.fill(before);
  await main.getByRole('button', { name: 'Save section' }).click();
  await expect(main.getByText('Section saved. The home page shows it now.')).toBeVisible();
});

test('sections move and hide, and the home page follows', async ({ page }, info) => {
  desktopOnly(info.project.name);
  await signInAsAdmin(page, ownerFor(23, info));
  const main = page.getByRole('main');
  await page.goto('/');
  expect(await headingOrder(page, ['steps-title', 'regions-title'])).toEqual([
    'steps-title',
    'regions-title',
  ]);

  await page.goto('/admin/homepage');
  // The top banner stays first: it cannot move or be hidden.
  await expect(main.getByRole('button', { name: 'Move up: Top banner' })).toBeDisabled();
  await expect(main.getByRole('checkbox', { name: 'Show Top banner' })).toHaveCount(0);
  await main.getByRole('button', { name: 'Move up: Regions' }).click();
  await expect(main.getByRole('button', { name: 'Move up: Regions' })).toBeFocused();
  await main.getByRole('checkbox', { name: 'Show Why book with us' }).uncheck();
  await saveOrder(page);

  await page.goto('/');
  expect(await headingOrder(page, ['steps-title', 'regions-title'])).toEqual([
    'regions-title',
    'steps-title',
  ]);
  await expect(page.locator('#values-title')).toHaveCount(0);

  await page.goto('/admin/homepage');
  await main.getByRole('button', { name: 'Move down: Regions' }).click();
  await main.getByRole('checkbox', { name: 'Show Why book with us' }).check();
  await saveOrder(page);
});

test('a testimonial shows on the home page only when published and picked', async ({
  page,
}, info) => {
  desktopOnly(info.project.name);
  await signInAsAdmin(page, ownerFor(24, info));
  const main = page.getByRole('main');
  const name = `Lena ${Date.now().toString(36)}`;
  const quote = `The tea houses were warm and our guide knew every family on the trail ${name}.`;

  await page.goto('/admin/testimonials/new');
  await main.getByRole('textbox', { name: /^Name as they agreed/ }).fill(name);
  await main.getByLabel('Country').selectOption('AT');
  await main.getByRole('textbox', { name: 'Quote' }).fill(quote);
  await main.getByLabel('Month of the trek').fill('2026-10');
  await main.getByLabel(/^Date they agreed/).fill('2026-11-02');
  await main.getByLabel(/^How they agreed/).selectOption('email');
  await main.getByRole('button', { name: 'Create draft' }).click();
  await expect(page).toHaveURL(/\/admin\/testimonials\/[0-9a-f-]{36}$/);
  const editUrl = page.url();

  // Picked while still a draft: the site does not show it yet.
  await page.goto('/admin/homepage/testimonials');
  await main.getByRole('checkbox', { name: new RegExp(`^${name}`) }).check();
  await main.getByRole('button', { name: 'Save section' }).click();
  await expect(main.getByText('Section saved. The home page shows it now.')).toBeVisible();
  await page.goto('/admin/homepage');
  await main.getByRole('checkbox', { name: 'Show Testimonials' }).check();
  await saveOrder(page);
  await page.goto('/');
  await expect(page.getByText(quote)).toHaveCount(0);

  await page.goto(editUrl);
  await main.getByRole('button', { name: 'Publish' }).click();
  await expect(main.getByText('Published: visitors can see it.')).toBeVisible();
  await page.goto('/');
  await expect(page.getByText(quote)).toBeVisible();
  await expect(page.getByText(`Austria · trekked October 2026`).first()).toBeVisible();

  await page.goto(editUrl);
  await main.getByRole('button', { name: 'Unpublish' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Unpublish' }).click();
  await expect(main.getByText('Draft: only you can see it.')).toBeVisible();
  await page.goto('/');
  await expect(page.getByText(quote)).toHaveCount(0);

  await page.goto('/admin/homepage');
  await main.getByRole('checkbox', { name: 'Show Testimonials' }).uncheck();
  await saveOrder(page);
});

test('popular searches must be paths on this site', async ({ page }, info) => {
  await signInAsAdmin(page, ownerFor(25, info));
  const main = page.getByRole('main');
  await page.goto('/admin/homepage');
  await expect(main.getByRole('list', { name: 'Home page sections, in order' })).toBeVisible();
  await main.getByRole('link', { name: 'Edit Top banner' }).click();
  await expect(main.getByRole('heading', { name: 'Top banner', level: 1 })).toBeVisible();
  await main.locator('#f-popularSearches-0-href').fill('https://evil.example/');
  await main.getByRole('button', { name: 'Save section' }).click();
  await expect(
    main.getByRole('alert').filter({ hasText: 'There is 1 thing to fix' }),
  ).toBeFocused();
  await expect(main.locator('#f-popularSearches-0-href-error')).toBeVisible();
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
});
