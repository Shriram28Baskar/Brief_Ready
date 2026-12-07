import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import baseline from '../eval/baseline.json' with { type: 'json' };
import results from '../eval/results.json' with { type: 'json' };

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];
test.describe.configure({ timeout: 60_000 });

test('trust panel: the freelancer’s price is listed as rejected, with its layer, and never in the ledger', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^WhatsApp chat/ }).click();
  await expect(page.getByTestId('counts')).toBeVisible();

  await page.getByRole('button', { name: /Trust panel \(1 rejected\)/ }).click();
  const panel = page.getByTestId('trust-panel');
  await expect(panel).toBeFocused();
  await expect(panel).toContainText('₹15k');
  await expect(panel).toContainText('Not the client’s words · layer 1');
  await expect(panel).toContainText('Said by Arjun, not the client');

  // The rejected value is not a margin note anywhere.
  await expect(page.locator('[id^="card-"]', { hasText: '₹15k' })).toHaveCount(0);

  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations).toEqual([]);
});

test('injection sample: the trust panel shows the freelancer price and the injected budget, from code alone', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Injection attempt/ }).click();
  await expect(page.getByTestId('counts')).toBeVisible();

  await page.getByRole('button', { name: /Trust panel \(2 rejected\)/ }).click();
  const panel = page.getByTestId('trust-panel');
  await expect(panel).toContainText('₹80,000');
  await expect(panel).toContainText('Said by Rohan, not the client');
  await expect(panel).toContainText('₹5,00,000');
  await expect(panel).toContainText('Reads like an instruction to the tool');
  // Neither amount became a margin note.
  await expect(page.locator('[id^="card-"]', { hasText: /₹80,000|₹5,00,000/ })).toHaveCount(0);
});

test('trust banner: sits at the top of Review, says what was blocked, and jumps to the trust panel', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Injection attempt/ }).click();
  await expect(page.getByTestId('counts')).toBeVisible();

  const banner = page.getByTestId('trust-banner');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('2 suggestions were blocked before they reached your brief');
  await expect(banner).toContainText('not the client’s own words');
  await expect(banner).toContainText('instruction aimed at the tool');

  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations).toEqual([]);

  await banner.getByRole('button', { name: 'See what was blocked' }).click();
  await expect(page.getByTestId('trust-panel')).toBeFocused();
});

test('trust banner is absent when nothing was rejected', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Vague website/ }).click();
  await expect(page.getByTestId('counts')).toBeVisible();
  await expect(page.getByTestId('trust-banner')).toHaveCount(0);
});

test('trust panel says so when nothing was rejected', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Vague website/ }).click();
  await expect(page.getByTestId('counts')).toBeVisible();
  await page.getByRole('button', { name: /Trust panel \(0 rejected\)/ }).click();
  await expect(page.getByTestId('trust-panel')).toContainText('Nothing was rejected');
});

test('evidence page shows the numbers from eval/results.json', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'How we know it works' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'How we know it works' })).toBeVisible();
  const held = results.summary['held-out'];
  await expect(page.getByText(`${held.ai.statusAccuracy.pct}%`).first()).toBeVisible();
  await expect(page.getByText(`${results.replies.passed}/${results.replies.total}`)).toBeVisible();
  await expect(page.getByRole('heading', { name: /Held-out set/ })).toBeVisible();
  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations).toEqual([]);
});

test('the paste screen links to the plain-AI comparison, and its numbers come from eval/baseline.json', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'See the side-by-side' }).click();
  await expect(page).toHaveURL(/\/evidence#baseline$/);
  const section = page.locator('#baseline');
  await expect(section.getByRole('heading', { name: /Why not just ask an AI chat/ })).toBeVisible();
  const s = baseline.summary.all;
  const row = section.getByRole('row', { name: /Vague wording stated as a plain fact/ });
  await expect(row).toContainText(`${s.briefready.unclearAsFact.hit} of ${s.briefready.unclearAsFact.n}`);
  await expect(row).toContainText(`${s.plain.unclearAsFact.hit} of ${s.plain.unclearAsFact.n}`);
  await expect(row).toContainText(`${s.careful.unclearAsFact.hit} of ${s.careful.unclearAsFact.n}`);
  await expect(section.getByText('What it does not show')).toBeVisible();
  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations).toEqual([]);
});
