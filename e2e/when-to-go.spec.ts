import { expect, test } from '@playwright/test';

test('each trek shows its seasons, guide and price, and leads to booking the date shown', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/when-to-go');

  const card = page.getByRole('article').filter({ hasText: 'Langtang Valley' });
  const seasons = card.getByRole('list', { name: 'Seasons' }).getByRole('listitem');
  await expect(seasons).toHaveCount(4);
  await expect(seasons.nth(0)).toHaveText('Spring: good season');
  await expect(seasons.nth(3)).toContainText('Winter: not the best season');
  await expect(card).toContainText('Syabrubesi (return)');
  await expect(card).toContainText(/years guiding|Guide assigned before departure/);
  await expect(card).toContainText(/(NPR|USD) [\d,]+/);

  const date = (await card.getByRole('time').textContent()) ?? '';
  expect(date).not.toBe('');
  await card.getByRole('link', { name: 'Book this date' }).click();
  await expect(page).toHaveURL(/\/book\?departure=/);
  // The booking page has the date already and asks the next question.
  await expect(page.getByRole('heading', { level: 2, name: 'How many people' })).toBeVisible();
  await expect(page.locator('form').getByRole('time')).toHaveText(date);
});

test('the season links lead to what each season is like', async ({ page }) => {
  await page.goto('/when-to-go');
  await page
    .getByRole('navigation', { name: 'Read about a season' })
    .getByRole('link', { name: /Summer/ })
    .click();
  await expect(page).toHaveURL(/#summer$/);
  await expect(page.getByRole('heading', { name: 'Summer (monsoon)' })).toBeInViewport();
  // Upper Mustang lies in the rain shadow: the one trek suggested for summer.
  await expect(page.locator('#summer').getByRole('link', { name: 'Upper Mustang' })).toBeVisible();
});
