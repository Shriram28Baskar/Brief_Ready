import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// I2.a/b (plans/ROUND3_EXECUTION.md §2): a bundled request gets every deliverable's checklist.
// Replay mode: this text has no recorded AI, so it runs rules-only (as the notice says).
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];
const BUNDLE = 'Need a website with 5 pages and a logo for my bakery. Budget ₹40,000, needed by 20 Dec 2026.';

test('website + logo: both checklists, the logo size asked, removable "Also" type', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: /client/i }).first().fill(BUNDLE);
  await page.getByRole('button', { name: /^Analyse/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Website request');
  const also = page.getByTestId('also-types');
  await expect(also).toContainText('Also in this request:Video/design');
  await expect(page.getByText('14 checklist points')).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);

  await page.getByRole('tab', { name: 'Questions' }).click();
  await expect(page.getByRole('tabpanel', { name: 'Questions' })).toContainText('You said "5 pages" — what size and format for the logo, video or design?');

  await also.getByRole('button', { name: 'Remove Video/design from this request' }).click();
  await expect(page.getByTestId('announcer')).toContainText('Removed Video/design from this request. Its 2 open points are marked not needed.');
  await expect(page.getByRole('tabpanel', { name: 'Questions' })).not.toContainText('logo, video or design');
  await also.getByRole('button', { name: 'Add back Video/design' }).click();
  await expect(page.getByRole('tabpanel', { name: 'Questions' })).toContainText('logo, video or design');
});
