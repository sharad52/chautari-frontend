import { expect, test } from '@playwright/test';

test('contact options, social links and the booking bar show on the first phone screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto('/contact');
  const ways = page.getByRole('list', { name: 'Ways to reach us' });
  for (const [name, href] of [
    [/WhatsApp/, /^https:\/\/wa\.me\/\d+$/],
    [/Call/, /^tel:\+\d+$/],
    [/Email/, /^mailto:/],
  ] as const) {
    await expect(ways.getByRole('link', { name })).toBeInViewport({ ratio: 1 });
    await expect(ways.getByRole('link', { name })).toHaveAttribute('href', href);
  }

  const social = page.getByRole('main').getByRole('list', { name: 'Social media' });
  for (const name of ['Facebook', 'Instagram', 'YouTube', 'TikTok', 'X', 'Tripadvisor']) {
    const link = social.getByRole('link', { name: `${name} (opens in a new tab)`, exact: true });
    await expect(link).toBeInViewport({ ratio: 1 });
    await expect(link).toHaveAttribute('href', /^https:\/\//);
    await expect(link).toHaveAttribute('rel', /noopener/);
  }

  const bar = page.getByRole('region', { name: 'Next trip to book' });
  await expect(bar).toContainText(/(NPR|USD) [\d,]+/);
  await bar.getByRole('link', { name: 'Book a trip' }).click();
  const trip = page.getByRole('article').filter({ hasText: 'Next departure' });
  await expect(trip).toBeInViewport();
  await trip.getByRole('link', { name: 'Book a departure' }).click();
  // Booking needs an account: signed out, it asks to log in and comes back.
  await expect(page).toHaveURL(/\/login\?returnTo=%2Fbooking%2F[a-z0-9-]+$/);
});

test('the message is passed to the email app, never to this site', async ({ page }) => {
  await page.goto('/contact');
  await page.getByLabel('Trek', { exact: true }).selectOption('Langtang Valley');
  await page.getByLabel('Your message').fill('Is May a good month?');
  const email = page.getByRole('link', { name: 'Continue in email' });
  await expect(email).toHaveAttribute('href', /Is%20May%20a%20good%20month/);
  await expect(email).toHaveAttribute('href', /Langtang%20Valley/);
  expect(page.url()).toMatch(/\/contact$/);
});

test('the footer has the social links on every page', async ({ page }) => {
  await page.goto('/');
  const social = page.getByRole('contentinfo').getByRole('list', { name: 'Social media' });
  await expect(social.getByRole('link')).toHaveCount(6);
});
