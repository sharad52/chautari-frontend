import { expect, test, type Page } from '@playwright/test';
import { ADMIN_PASSWORD, ownerFor, randomIp, signInAsAdmin } from './helpers/admin';

test.beforeEach(async ({ page }, info) => {
  info.setTimeout(150_000);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1280, height: 860 },
  );
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

const unique = (info: { project: { name: string } }) =>
  `Test Ridge ${info.project.name} ${Date.now().toString(36)}`;
/** The flash message after a save; screen readers get a copy of it in a live region. */
const toast = (page: Page, text: string) => page.getByText(text, { exact: true }).first();
const slugOf = (name: string) => name.toLowerCase().replace(/\s+/g, '-');

/** Fills the required fields of a new destination and creates the draft. */
async function createDraft(
  page: Page,
  name: string,
  summary = 'A quiet ridge walk above the rhododendron forest.',
) {
  await page.goto('/admin/destinations/new');
  const main = page.getByRole('main');
  await main.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
  await main.getByLabel('Region').selectOption({ index: 1 });
  await main.getByRole('textbox', { name: 'Summary' }).fill(summary);
  await main.getByLabel('Difficulty').selectOption('moderate');
  await main.getByRole('textbox', { name: 'Shortest' }).fill('5');
  await main.getByRole('textbox', { name: 'Longest' }).fill('7');
  await main.getByRole('textbox', { name: 'Highest point, in metres' }).fill('4500');
  await main.getByRole('checkbox', { name: 'Autumn' }).check();
  await main.getByRole('textbox', { name: 'Starts at' }).fill('Kande');
  await main.getByRole('textbox', { name: 'Ends at' }).fill('Siding');
  await main.getByRole('button', { name: 'Create draft' }).click();
  await expect(page).toHaveURL(/\/admin\/destinations\/[0-9a-f-]{36}$/);
  await expect(main.getByRole('heading', { level: 1, name })).toBeVisible();
  return page.url();
}

async function publicStatus(page: Page, path: string) {
  return (await page.request.get(path, { maxRedirects: 0 })).status();
}

test('create a draft, publish it, edit it, archive it: the public site follows each step', async ({
  page,
}, info) => {
  await signInAsAdmin(page, ownerFor(10, info));
  const main = page.getByRole('main');

  // A failed save lists what to fix and moves focus there.
  await page.goto('/admin/destinations/new');
  await main.getByRole('button', { name: 'Create draft' }).click();
  const summary = main.getByRole('alert').filter({ hasText: 'things to fix before saving' });
  await expect(summary).toBeFocused();
  await expect(main.getByRole('textbox', { name: 'Name', exact: true })).toHaveAttribute(
    'aria-invalid',
    'true',
  );

  const name = unique(info);
  const slug = slugOf(name);
  const editUrl = await createDraft(page, name);
  await expect(toast(page, 'Created.')).toBeVisible();
  await expect(main.getByText('Draft: only you can see it.')).toBeVisible();

  // A draft is not public.
  expect(await publicStatus(page, `/destinations/${slug}`)).toBe(404);
  expect(await (await page.request.get('/destinations')).text()).not.toContain(name);

  // Preview shows the page with a banner.
  await main.getByRole('link', { name: 'Preview' }).click();
  await expect(page.getByRole('note')).toContainText('visitors cannot see this');
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await page.getByRole('link', { name: 'Back to editing' }).click();

  // Publish: now public.
  await main.getByRole('button', { name: 'Publish' }).click();
  await expect(main.getByText('Published: visitors can see it.')).toBeVisible();
  expect(await publicStatus(page, `/destinations/${slug}`)).toBe(200);
  expect(await (await page.request.get('/destinations')).text()).toContain(name);

  // Edit: the public page shows the change.
  const newSummary = 'Now with a note on the high camp, edited from the admin panel.';
  await main.getByRole('textbox', { name: 'Summary' }).fill(newSummary);
  await expect(main.getByText('Save your changes before you publish')).toBeVisible();
  await main.getByRole('button', { name: 'Save changes' }).first().click();
  await expect(toast(page, 'Changes saved.')).toBeVisible();
  expect(await (await page.request.get(`/destinations/${slug}`)).text()).toContain(newSummary);

  // Archive: gone from the site again.
  await main.getByRole('button', { name: 'Archive' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive' }).click();
  await expect(main.getByText('Archived: hidden from visitors')).toBeVisible();
  expect(page.url()).toBe(editUrl);
  expect(await publicStatus(page, `/destinations/${slug}`)).toBe(404);
});

test('an edit conflict keeps what the owner typed', async ({ page, context }, info) => {
  await signInAsAdmin(page, ownerFor(11, info));
  const editUrl = await createDraft(page, unique(info));

  const other = await context.newPage();
  await other.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
  await other.goto(editUrl);
  await other
    .getByRole('main')
    .getByRole('textbox', { name: 'Summary' })
    .fill('The other tab saved this summary first.');
  await other.getByRole('main').getByRole('button', { name: 'Save changes' }).first().click();
  await expect(toast(other, 'Changes saved.')).toBeVisible();

  const main = page.getByRole('main');
  const mine = 'My own summary, typed while the other tab was saving.';
  await main.getByRole('textbox', { name: 'Summary' }).fill(mine);
  await main.getByRole('button', { name: 'Save changes' }).first().click();
  await expect(
    main.getByRole('heading', { name: /Someone else changed this destination/ }),
  ).toBeVisible();
  await expect(main.getByText('Changed by them:')).toBeVisible();
  await expect(main.getByRole('textbox', { name: 'Summary' })).toHaveValue(mine);

  await main.getByRole('button', { name: 'Keep my changes' }).click();
  await expect(toast(page, 'Changes saved.')).toBeVisible();
  await page.reload();
  await expect(main.getByRole('textbox', { name: 'Summary' })).toHaveValue(mine);
});

test('delete: refused while packages use a destination, allowed for a fresh draft after re-auth', async ({
  page,
}, info) => {
  await signInAsAdmin(page, ownerFor(12, info));
  const main = page.getByRole('main');

  await page.goto('/admin/destinations?q=everest');
  await main
    .getByRole('link', { name: /Everest/ })
    .first()
    .click();
  await expect(main.getByText(/packages use it, so it cannot be deleted/)).toBeVisible();
  await expect(main.getByRole('button', { name: 'Delete' })).toHaveCount(0);

  await createDraft(page, unique(info));
  await main.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
  const reauth = page.getByRole('dialog', { name: 'Confirm it is you' });
  await reauth.getByLabel('Password').fill(ADMIN_PASSWORD);
  await reauth.getByRole('button', { name: 'Confirm' }).click();
  await expect(page).toHaveURL(/\/admin\/destinations$/);
  await expect(toast(page, 'Deleted.')).toBeVisible();
});

test('photos: SVG uploads are refused, and the upload route needs a CSRF token', async ({
  page,
}, info) => {
  await signInAsAdmin(page, ownerFor(13, info));
  await page.goto('/admin/destinations/new');
  await page.getByRole('main').getByRole('button', { name: 'Choose image' }).click();
  const dialog = page.getByRole('dialog', { name: 'Choose an image' });
  await dialog.getByLabel('Upload new image').setInputFiles({
    name: 'logo.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
  });
  await expect(dialog.getByRole('alert')).toContainText('SVG and other files are not accepted');

  const forged = await page.request.post('/admin/media/upload', {
    multipart: { file: { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('x') } },
  });
  expect(forged.status()).toBe(403);
});
