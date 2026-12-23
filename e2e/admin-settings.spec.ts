import { expect, test, type Page } from '@playwright/test';
import { ownerFor, randomIp, signInAsAdmin } from './helpers/admin';

test.beforeEach(async ({ page }, info) => {
  info.setTimeout(150_000);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1280, height: 860 },
  );
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

async function save(page: Page) {
  await page.getByRole('button', { name: 'Save settings' }).click();
}

test('an unsafe footer link is refused and the form says where', async ({ page }, info) => {
  await signInAsAdmin(page, ownerFor(21, info));
  const main = page.getByRole('main');
  await page.goto('/admin/settings');
  await expect(main.getByRole('heading', { name: 'Site settings', level: 1 })).toBeVisible();

  const rows = main.locator('input[name^="footerLinks."][name$=".href"]');
  const n = await rows.count();
  await main.getByRole('button', { name: 'Add link' }).click();
  await main.locator(`#f-footerLinks-${n}-label`).fill('Click me');
  await main.locator(`#f-footerLinks-${n}-href`).fill('javascript:alert(1)');
  await save(page);

  await expect(
    main.getByRole('alert').filter({ hasText: 'There is 1 thing to fix' }),
  ).toBeFocused();
  await expect(main.locator(`#f-footerLinks-${n}-href-error`)).toBeVisible();
  // Nothing was saved: the footer has no such link.
  await page.goto('/');
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Click me' })).toHaveCount(
    0,
  );
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
});

test('a new phone number and notice show on the contact page and in the footer', async ({
  page,
}, info) => {
  // One settings record for the whole site: only one project edits it.
  test.skip(info.project.name !== 'desktop', 'shared settings are edited by one project');
  await signInAsAdmin(page, ownerFor(21, info));
  const main = page.getByRole('main');
  await page.goto('/admin/settings');
  const phone = main.locator('#f-contact-phone');
  const notice = main.locator('#f-notice');
  const before = { phone: await phone.inputValue(), notice: await notice.inputValue() };

  const stamp = Date.now().toString(36);
  await phone.fill('+977 1 555 0199');
  await notice.fill(`Closed for Dashain ${stamp}`);
  await save(page);
  await expect(main.getByText('Settings saved. Every page shows them now.')).toBeVisible();

  await page.goto('/contact');
  await expect(
    page
      .getByRole('main')
      .getByRole('link', { name: /\+97715550199/ })
      .first(),
  ).toBeVisible();
  await expect(page.getByRole('contentinfo')).toContainText(`Closed for Dashain ${stamp}`);

  // Put the values back for the other tests.
  await page.goto('/admin/settings');
  await phone.fill(before.phone);
  await notice.fill(before.notice);
  await save(page);
  await expect(main.getByText('Settings saved. Every page shows them now.')).toBeVisible();
});
