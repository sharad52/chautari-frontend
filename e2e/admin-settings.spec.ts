import { expect, test, type Page } from '@playwright/test';
import { ownerFor, randomIp, signInAsAdmin } from './helpers/admin';

// Site settings and Page videos save the same settings record: one test at a time.
test.describe.configure({ mode: 'default' });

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

test('page videos: their own menu item, a bad link refused, a new video on the page', async ({
  page,
}, info) => {
  await signInAsAdmin(page, ownerFor(38, info));
  const main = page.getByRole('main');
  if (info.project.name === 'desktop') {
    await page.getByRole('navigation').getByRole('link', { name: 'Page videos' }).click();
  } else {
    await page.goto('/admin/videos');
  }
  await expect(main.getByRole('heading', { name: 'Page videos', level: 1 })).toBeVisible();
  for (const name of ['Destinations', 'Packages', 'When to go', 'Guides', 'Contact']) {
    await expect(main.getByRole('heading', { name, level: 2 })).toBeVisible();
  }
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  // One settings record for the whole site: only one project edits it.
  if (info.project.name !== 'desktop') return;

  const url = main.locator('#f-contact-url');
  const title = main.locator('#f-contact-title');
  const before = { url: await url.inputValue(), title: await title.inputValue() };
  const saveVideos = () => main.getByRole('button', { name: 'Save videos' }).click();

  await url.fill('https://vimeo.com/123456789');
  await saveVideos();
  await expect(
    main.getByRole('alert').filter({ hasText: 'There is 1 thing to fix' }),
  ).toBeFocused();
  await expect(main.locator('#f-contact-url-error')).toHaveText(/Paste a link to a YouTube video/);

  const stamp = `Ask us anything ${Date.now().toString(36)}`;
  await main.locator('#f-contact-url').fill('https://youtu.be/gTL7TTkBsIo?si=share');
  await main.locator('#f-contact-title').fill(stamp);
  await saveVideos();
  await expect(main.getByText('Videos saved. The pages show them now.')).toBeVisible();
  // Only the id is kept: the field now shows the plain watch address.
  await expect(main.locator('#f-contact-url')).toHaveValue(
    'https://www.youtube.com/watch?v=gTL7TTkBsIo',
  );

  await page.goto('/contact');
  await expect(page.getByRole('link', { name: `Watch the video ${stamp}` })).toHaveAttribute(
    'href',
    'https://www.youtube.com/watch?v=gTL7TTkBsIo',
  );

  // Site settings still save, and keep the videos as they are.
  await page.goto('/admin/settings');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(main.getByText('Settings saved. Every page shows them now.')).toBeVisible();
  await page.goto('/contact');
  await expect(page.getByRole('link', { name: `Watch the video ${stamp}` })).toBeVisible();

  await page.goto('/admin/videos');
  await main.locator('#f-contact-url').fill(before.url);
  await main.locator('#f-contact-title').fill(before.title);
  await saveVideos();
  await expect(main.getByText('Videos saved. The pages show them now.')).toBeVisible();
});
