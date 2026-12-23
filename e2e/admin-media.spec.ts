import { expect, test } from '@playwright/test';
import { ADMIN_PASSWORD, ownerFor, randomIp, signInAsAdmin } from './helpers/admin';

test.beforeEach(async ({ page }, info) => {
  info.setTimeout(150_000);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1280, height: 860 },
  );
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

// A valid 800 × 600 PNG header: enough for the type and size checks.
const png = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 3,
  0x20, 0, 0, 2, 0x58,
]);

test('media: upload, describe, see where it is used, delete only once unused', async ({
  page,
}, info) => {
  await signInAsAdmin(page, ownerFor(17, info));
  const main = page.getByRole('main');
  const id = `${info.project.name}-${Date.now().toString(36)}`;
  const alt = `Prayer flags on a test ridge ${id}`;

  // Upload from the library: it opens the new image's details.
  await page.goto('/admin/media');
  await expect(main.getByRole('heading', { level: 1, name: 'Media library' })).toBeVisible();
  await main.locator('input[type=file]').setInputFiles({
    name: `ridge-${id}.png`,
    mimeType: 'image/png',
    buffer: png,
  });
  await expect(page).toHaveURL(/\/admin\/media\/[0-9a-f-]{36}$/);
  const mediaUrl = page.url();
  await expect(main.getByText('Not used anywhere.')).toBeVisible();

  // Describe it; a credit link must be https.
  await main.getByRole('textbox', { name: 'Description (alt text)' }).fill(alt);
  await main.getByRole('textbox', { name: 'Author' }).fill('Test Photographer');
  await main.getByRole('textbox', { name: /^Licence\s*(\(optional\))?$/ }).fill('CC BY 4.0');
  await main.getByRole('textbox', { name: 'Original photo link' }).fill('javascript:alert(1)');
  await main.getByRole('button', { name: 'Save details' }).click();
  await expect(main.getByText('Must be an https:// address')).toBeVisible();
  await main
    .getByRole('textbox', { name: 'Original photo link' })
    .fill('https://example.com/ridge');
  await main.getByRole('button', { name: 'Save details' }).click();
  await expect(main.getByText('Details saved.')).toBeVisible();

  // Use it as a destination's cover.
  const destination = `Media Test Ridge ${id}`;
  await page.goto('/admin/destinations/new');
  await main.getByRole('textbox', { name: 'Name', exact: true }).fill(destination);
  await main.getByLabel('Region').selectOption({ index: 1 });
  await main
    .getByRole('textbox', { name: 'Summary' })
    .fill('A ridge used to test the media library.');
  await main.getByLabel('Difficulty').selectOption('easy');
  await main.getByRole('textbox', { name: 'Shortest' }).fill('2');
  await main.getByRole('textbox', { name: 'Longest' }).fill('3');
  await main.getByRole('textbox', { name: 'Highest point, in metres' }).fill('3200');
  await main.getByRole('checkbox', { name: 'Spring' }).check();
  await main.getByRole('textbox', { name: 'Starts at' }).fill('Dhampus');
  await main.getByRole('textbox', { name: 'Ends at' }).fill('Australian Camp');
  await main.getByRole('button', { name: 'Choose image' }).first().click();
  const picker = page.getByRole('dialog', { name: 'Choose an image' });
  await picker.getByRole('searchbox').fill(id);
  await picker.getByRole('button', { name: `Use image: ${alt}` }).click();
  await main.getByRole('button', { name: 'Create draft' }).click();
  await expect(page).toHaveURL(/\/admin\/destinations\/[0-9a-f-]{36}$/);
  const destinationUrl = page.url();

  // The library names where it is used, links there, and refuses to delete it.
  await page.goto(mediaUrl);
  await expect(main.getByRole('link', { name: destination })).toHaveAttribute(
    'href',
    new URL(destinationUrl).pathname,
  );
  await expect(main.getByText(/It is used in 1 place/)).toBeVisible();
  await expect(main.getByRole('button', { name: 'Delete image' })).toHaveCount(0);
  await page.goto(`/admin/media?usage=unused&q=${id}`);
  await expect(main.getByText(/^Nothing matches/)).toBeVisible();

  // Stop using it, then delete it after re-auth.
  await page.goto(destinationUrl);
  await main.getByRole('button', { name: 'Remove image' }).first().click();
  await main.getByRole('button', { name: 'Save changes' }).first().click();
  await expect(page.getByText('Changes saved.', { exact: true }).first()).toBeVisible();
  await page.goto(mediaUrl);
  await expect(main.getByText('Not used anywhere.')).toBeVisible();
  await main.getByRole('button', { name: 'Delete image' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete image' }).click();
  const reauth = page.getByRole('dialog', { name: 'Confirm it is you' });
  await reauth.getByLabel('Password').fill(ADMIN_PASSWORD);
  await reauth.getByRole('button', { name: 'Confirm' }).click();
  await expect(page).toHaveURL(/\/admin\/media$/);
  await expect(page.getByText('Deleted.', { exact: true }).first()).toBeVisible();
  await page.goto(`/admin/media?q=${id}`);
  await expect(main.getByText(/^Nothing matches/)).toBeVisible();
});
