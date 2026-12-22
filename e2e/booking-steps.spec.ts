import { expect, test, type Page } from '@playwright/test';

const heading = (page: Page, name: string) => page.getByRole('heading', { level: 2, name });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function fillContact(page: Page) {
  await page.getByLabel(/full name/i).fill('Asha Trekker');
  await page.getByLabel(/^email/i).fill('asha@example.com');
  await page.getByLabel(/phone/i).fill('+44 7700 900123');
  await page.getByLabel(/nationality/i).fill('British');
}

test('"Book this date" asks for the people next, and the date can still be changed', async ({
  page,
}) => {
  await page.goto('/packages/langtang-valley-trek');
  const link = page.getByRole('link', { name: /book this date/i }).first();
  const date = ((await link.getAttribute('aria-label')) ?? '').replace('Book this date: ', '');
  await link.click();
  await expect(heading(page, 'How many people')).toBeVisible();
  await expect(page.locator('form').getByText(date)).toBeVisible();

  // A reload stays here; "Change date" shows the dates with this one chosen.
  await page.reload();
  await expect(heading(page, 'How many people')).toBeVisible();
  await button(page, 'Change date').click();
  await expect(heading(page, 'Choose a date')).toBeFocused();
  await expect(
    page.locator('label').filter({ has: page.getByRole('radio', { checked: true }) }),
  ).toContainText(date);
});

test('a group minimum shows on the dates, and the number of people starts at one', async ({
  page,
}) => {
  await page.goto('/packages/langtang-budget-group/book');
  await expect(page.getByText('Open to solo travellers').first()).toBeVisible();
  // The date nobody has booked yet needs the whole minimum of 3.
  await page
    .locator('label')
    .filter({ hasText: 'Needs 3 or more people' })
    .getByRole('radio', { disabled: false })
    .check();
  await button(page, 'Continue').click();
  await expect(page.getByLabel('Number of people')).toHaveValue('1');
  await expect(page.getByText('From 3 to 12 people for this date.')).toBeVisible();
  await button(page, 'Continue').click();
  await expect(page.getByText(/needs at least 3 people in your booking/)).toBeVisible();
  await button(page, 'One more person').click();
  await button(page, 'One more person').click();
  await button(page, 'Continue').click();
  await expect(heading(page, 'Your details')).toBeVisible();
});

test('contact errors go once the field is right', async ({ page }) => {
  await page.goto('/packages/langtang-valley-trek/book');
  await page.getByRole('radio', { disabled: false }).first().check();
  await button(page, 'Continue').click();
  await button(page, 'Continue').click();
  await button(page, 'Continue').click();
  const email = page.getByLabel(/^email/i);
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await email.fill('asha@');
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await email.fill('asha@example.com');
  await expect(email).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel(/full name/i)).toHaveAttribute('aria-invalid', 'true');
});

test('"Change" on the last step leads straight back to it', async ({ page }) => {
  await page.goto('/packages/langtang-valley-trek/book');
  const open = page.getByRole('radio', { disabled: false });
  await open.first().check();
  await button(page, 'Continue').click();
  for (let i = 0; i < 3; i++) await button(page, 'One more person').click();
  await button(page, 'Continue').click();
  await fillContact(page);
  await button(page, 'Continue').click();
  await expect(heading(page, 'Check and confirm')).toBeVisible();

  await page.getByRole('button', { name: 'Change: Contact' }).click();
  await page.getByLabel(/full name/i).fill('Asha Gurung');
  await button(page, 'Save and review').click();
  await expect(heading(page, 'Check and confirm')).toBeFocused();
  await expect(page.getByText('Asha Gurung')).toBeVisible();

  // Four people do not fit the date with two seats: the change is explained.
  await page.getByRole('button', { name: 'Change: Departure' }).click();
  await page
    .locator('label')
    .filter({ has: page.getByText('2 seats left', { exact: true }) })
    .getByRole('radio')
    .check();
  await button(page, 'Save and review').click();
  await expect(heading(page, 'How many people')).toBeFocused();
  await expect(page.getByText(/changed the number of people from 4 to 2/)).toBeVisible();
  await button(page, 'Save and review').click();
  await expect(heading(page, 'Check and confirm')).toBeFocused();
  await expect(page.locator('form').getByText('NPR 124,000')).toBeVisible();
});
