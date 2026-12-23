import { expect, test } from '@playwright/test';
import { ownerFor, randomIp, signInAsAdmin } from './helpers/admin';

test.beforeEach(async ({ page }, info) => {
  info.setTimeout(150_000);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1280, height: 860 },
  );
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

test('a page: reserved address refused, draft hidden, published at its address, then archived', async ({
  page,
}, info) => {
  await signInAsAdmin(page, ownerFor(18, info));
  const main = page.getByRole('main');
  const id = `${info.project.name}-${Date.now().toString(36)}`;
  const title = `About us ${id}`;
  const slug = `about-us-${id}`;
  const text = `We are a small team of trekkers in Pokhara (${id}).`;

  await page.goto('/admin/pages/new');
  await main.getByRole('textbox', { name: 'Title', exact: true }).fill(title);
  await main.getByRole('textbox', { name: /^Web address/ }).fill('packages');
  await main.getByRole('textbox', { name: 'Text', exact: true }).fill(text);
  await main.getByRole('button', { name: 'Create draft' }).click();
  const summary = main.getByRole('alert').filter({ hasText: 'to fix before saving' });
  await expect(summary).toBeFocused();
  await expect(main.locator('#f-slug-error')).toContainText('This address is used by the site');

  await main.getByRole('textbox', { name: /^Web address/ }).fill(slug);
  await main.getByRole('button', { name: 'Create draft' }).click();
  await expect(page).toHaveURL(/\/admin\/pages\/[0-9a-f-]{36}$/);
  await expect(page.getByText('Created.', { exact: true }).first()).toBeVisible();

  // A draft is not on the site.
  expect((await page.request.get(`/${slug}`)).status()).toBe(404);

  await main.getByRole('button', { name: 'Publish' }).click();
  await expect(main.getByText('Published: visitors can see it.')).toBeVisible();
  await page.goto(`/${slug}`);
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
  await expect(page.getByText(text)).toBeVisible();
  expect(await (await page.request.get('/sitemap.xml')).text()).toContain(`/${slug}<`);

  // Archived: gone again.
  await page.goBack();
  await main.getByRole('button', { name: 'Archive' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Archive' }).click();
  await expect(main.getByText('Archived: hidden from visitors')).toBeVisible();
  expect((await page.request.get(`/${slug}`)).status()).toBe(404);
});
