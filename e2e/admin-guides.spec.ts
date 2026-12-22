import { expect, test } from '@playwright/test';
import { ownerFor, randomIp, signInAsAdmin } from './helpers/admin';

test.beforeEach(async ({ page }, info) => {
  info.setTimeout(150_000);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1280, height: 860 },
  );
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

test('a guide: private details stay private, drafts stay off the site', async ({ page }, info) => {
  await signInAsAdmin(page, ownerFor(15, info));
  const main = page.getByRole('main');
  const id = `${info.project.name === 'mobile' ? 'm' : 'd'}${Date.now().toString(36)}`;
  const name = `Ang Nima ${id}`;
  const phone = `+97798${String(Date.now()).slice(-8)}`;
  const licence = `TG-${id}`.toUpperCase();

  await page.goto('/admin/guides/new');
  await expect(
    main.getByText('Only you see these. They are never shown on the site.'),
  ).toBeVisible();
  await main.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
  await main.getByRole('checkbox', { name: 'Nepali' }).check();
  await main.getByRole('checkbox', { name: 'English' }).check();
  await main.getByRole('textbox', { name: 'Years of guiding' }).fill('9');
  await main.getByRole('checkbox', { name: 'Langtang Valley' }).check();
  await main.getByRole('textbox', { name: 'Trekking guide licence number' }).fill(licence);
  await main.getByRole('textbox', { name: 'Phone' }).fill('981234'); // no country code
  await main.getByRole('button', { name: 'Create draft' }).click();
  const summary = main.getByRole('alert').filter({ hasText: 'to fix before saving' });
  await expect(summary).toBeFocused();
  await expect(summary).toContainText('Phone');

  await main.getByRole('textbox', { name: 'Phone' }).fill(phone);
  await main.getByRole('button', { name: 'Create draft' }).click();
  await expect(page).toHaveURL(/\/admin\/guides\/[0-9a-f-]{36}$/);
  await expect(page.getByText('Created.', { exact: true }).first()).toBeVisible();
  await expect(main.getByRole('textbox', { name: 'Phone' })).toHaveValue(phone);

  // A draft is not on the site.
  const slug = `ang-nima-${id}`;
  expect((await page.request.get(`/guides/${slug}`)).status()).toBe(404);
  expect(await (await page.request.get('/guides')).text()).not.toContain(name);

  await main.getByRole('button', { name: 'Publish' }).click();
  await expect(main.getByText('Published: visitors can see it.')).toBeVisible();

  // Published: listed and shown, but the HTML never holds the private details.
  const list = await (await page.request.get('/guides')).text();
  expect(list).toContain(name);
  const res = await page.request.get(`/guides/${slug}`);
  expect(res.status()).toBe(200);
  const html = await res.text();
  expect(html).toContain(name);
  for (const secret of [phone, phone.slice(4), licence, 'licenceNumber']) {
    expect(html).not.toContain(secret);
  }
  // Its destination page names the guide too.
  expect(await (await page.request.get('/destinations/langtang-valley')).text()).toContain(name);
});
