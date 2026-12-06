import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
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
  await expect(panel).toContainText('Layer 1 · source check');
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
