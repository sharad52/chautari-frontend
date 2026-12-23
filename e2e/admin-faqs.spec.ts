import { expect, test, type Page } from '@playwright/test';
import { ownerFor, randomIp, signInAsAdmin } from './helpers/admin';

test.beforeEach(async ({ page }, info) => {
  info.setTimeout(180_000);
  await page.setViewportSize(
    info.project.name === 'mobile' ? { width: 375, height: 812 } : { width: 1280, height: 860 },
  );
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': randomIp() });
});

type Place =
  | { scope: 'general' }
  | { scope: 'destination'; label: 'Destination'; name: string }
  | { scope: 'package'; label: 'Package'; name: string };

async function publishFaq(page: Page, question: string, place: Place) {
  const main = page.getByRole('main');
  await page.goto('/admin/faqs/new');
  await main.getByRole('textbox', { name: 'Question' }).fill(question);
  await main
    .getByRole('textbox', { name: 'Answer', exact: true })
    .fill('Yes. We arrange it for you once your booking is confirmed.');
  await main.getByLabel('Category').selectOption('booking');
  if (place.scope !== 'general') {
    await main.getByLabel('Shows on').selectOption(place.scope);
    await main.getByLabel(place.label, { exact: true }).selectOption({ label: place.name });
  }
  await main.getByRole('button', { name: 'Create draft' }).click();
  await expect(page).toHaveURL(/\/admin\/faqs\/[0-9a-f-]{36}$/);
  await main.getByRole('button', { name: 'Publish' }).click();
  await expect(main.getByText('Published: visitors can see it.')).toBeVisible();
}

const unescape = (html: string) => html.replaceAll('&#x27;', "'");

test('FAQs: published, reordered, and shown in the new order where they belong', async ({
  page,
}, info) => {
  await signInAsAdmin(page, ownerFor(19, info));
  const main = page.getByRole('main');
  const id = `${info.project.name}-${Date.now().toString(36)}`;
  const first = `Is a porter included (${id})?`;
  const second = `Can I pay on arrival (${id})?`;

  // Each project orders its own place, so parallel runs never save the same list.
  const desktop = info.project.name !== 'mobile';
  const place: Place = desktop
    ? { scope: 'general' }
    : { scope: 'package', label: 'Package', name: 'Langtang Valley and Kyanjin Ri' };
  const publicPath = desktop ? '/faqs' : '/packages/langtang-valley-trek';
  const publicText = async () => unescape(await (await page.request.get(publicPath)).text());

  await publishFaq(page, first, place);
  await publishFaq(page, second, place);
  const before = await publicText();
  expect(before.indexOf(first)).toBeGreaterThan(-1);
  expect(before.indexOf(first)).toBeLessThan(before.indexOf(second));

  // Move the second above the first and save.
  await page.goto('/admin/faqs/order');
  if (!desktop) {
    await main.getByLabel('Place').selectOption({ label: 'Langtang Valley and Kyanjin Ri' });
    await main.getByRole('button', { name: 'Show' }).click();
    await expect(page).toHaveURL(/scope=package/);
  }
  const rows = main.getByRole('list', { name: /in order/ }).getByRole('listitem');
  await expect(rows.filter({ hasText: first })).toHaveCount(1);
  await expect(rows.filter({ hasText: second })).toHaveCount(1);
  const indexOf = async (q: string) =>
    (await rows.allTextContents()).findIndex((t) => t.includes(q));
  expect(await indexOf(second)).toBeGreaterThan(await indexOf(first));
  while ((await indexOf(second)) > (await indexOf(first))) {
    await main.getByRole('button', { name: `Move up: ${second}` }).click();
  }
  // Focus stays on the moved question's row.
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? ''))
    .toMatch(new RegExp(`^Move (up|down): ${second.replace(/[()?]/g, '\\$&')}$`));
  await main.getByRole('button', { name: 'Save order' }).click();
  await expect(main.getByText('Order saved. Visitors see it now.')).toBeVisible();

  const after = await publicText();
  expect(after.indexOf(second)).toBeLessThan(after.indexOf(first));

  // A second save from the same screen sends the new versions, so it is not refused.
  await main.getByRole('button', { name: `Move up: ${first}` }).click();
  await main.getByRole('button', { name: 'Save order' }).click();
  await expect(main.getByText('Order saved. Visitors see it now.')).toBeVisible();
  await expect(main.getByRole('alert')).toHaveCount(0);

  // Questions open to their answers.
  await page.goto(publicPath);
  await page.getByText(first).click();
  await expect(
    page.getByText('We arrange it for you once your booking is confirmed.').first(),
  ).toBeVisible();

  if (desktop) {
    // A destination FAQ shows on that destination's page, not on /faqs.
    const local = `Is there phone signal in Langtang (${id})?`;
    await publishFaq(page, local, {
      scope: 'destination',
      label: 'Destination',
      name: 'Langtang Valley',
    });
    const destination = unescape(
      await (await page.request.get('/destinations/langtang-valley')).text(),
    );
    expect(destination).toContain(local);
    expect(await publicText()).not.toContain(local);
  }
});
