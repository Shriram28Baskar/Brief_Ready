import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// I3.a (Round 3 execution plan §2; docs/plans/ROUND3_EXECUTION.md at the tag round3-working-docs): an email reply with quoted history. Only the current words
// count; the quoted ones are shown dimmed and listed in the trust panel. Replay mode, rules-only.
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];
const THREAD = [
  'Hi Ravi,',
  'We need a website with 6 pages, budget ₹30,000.',
  '',
  'Sent from my iPhone',
  '',
  'On Mon, 9 Dec 2026 at 10:15, Ravi <ravi@example.com> wrote:',
  '> Can you confirm 8 pages and ₹20,000?',
].join('\n');

test('an email thread: current words confirm, quoted history is dimmed and listed as not counted', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('textbox', { name: /client/i }).first().fill(THREAD);
  await page.getByRole('button', { name: /^Analyse/ }).click();
  await expect(page.getByTestId('counts')).toBeVisible();
  await expect(page.getByTestId('earlier-label')).toHaveText('Earlier message (quoted) — not counted');
  await expect(page.getByRole('article', { name: /Pages: 6 pages/ })).toBeVisible();
  await expect(page.getByRole('article', { name: /8 pages/ })).toHaveCount(0);
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);

  await page.getByRole('button', { name: /Trust panel \(\d+ rejected\)/ }).click();
  const panel = page.getByTestId('trust-panel');
  await expect(panel).toContainText('From quoted history — not the client\'s current words');
  await expect(panel).toContainText('8 pages');
});
