import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// Flow 3 (spec §10.2): client-reply re-run changes statuses; undo per change and undo all work.
// The reply is example D (spec §11), recorded in fixtures/ai and replayed (AI_MODE=replay).
const REPLY_D = '5 pages, I will send the content, need it by 20 Dec, budget ₹25,000';
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];
// Several analyses plus an axe scan; the dev server compiles on first hit.
test.describe.configure({ timeout: 90_000 });

test('reply re-run: Missing/Unclear → Confirmed, "modern" stays Unclear; undo one; undo all', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Vague website/ }).click();
  const counts = page.getByTestId('counts');
  await expect(counts).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');

  await page.getByRole('tab', { name: 'Reply' }).click();
  await page.getByRole('textbox', { name: /Client’s reply/ }).fill(REPLY_D);
  await page.getByRole('button', { name: 'Update' }).click();

  const changes = page.getByTestId('changes-reply-1');
  await expect(changes).toBeVisible();
  await expect(counts).toHaveText('5 Confirmed · 1 Unclear · 5 Missing');
  await expect(changes.getByRole('heading', { name: /Missing → Confirmed \(3\)/ })).toBeVisible();
  await expect(changes.getByRole('heading', { name: /Unclear → Confirmed \(1\)/ })).toBeVisible();
  await expect(page.getByTestId('announcer')).toHaveText(/Reply 1: 4 changes, 4 now confirmed/);

  // The brief now carries the reply's words.
  await page.getByRole('tab', { name: 'Brief' }).click();
  await expect(page.getByText('Budget: ₹25,000', { exact: false }).first()).toBeVisible();
  await page.getByRole('tab', { name: 'Reply' }).click();

  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations).toEqual([]);

  // "Show in text" opens the reply as the source.
  await changes.getByRole('button', { name: /Show Budget in text/ }).click();
  await expect(page.getByRole('radio', { name: 'Reply 1' })).toBeChecked();
  await expect(page.getByRole('heading', { name: 'Client’s reply 1' })).toBeVisible();

  // Undo one change.
  await page.getByRole('tab', { name: 'Reply' }).click();
  await changes.getByRole('button', { name: 'Undo Size change' }).click();
  await expect(counts).toHaveText('4 Confirmed · 1 Unclear · 6 Missing');
  await expect(changes.getByText('Undone')).toBeVisible();

  // Undo all returns to the analysed request.
  await page.getByRole('button', { name: /Undo all/ }).click();
  await expect(counts).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
  await expect(changes).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Reply 1' })).toHaveCount(0);
});

test('an empty reply is refused without a request', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Vague website/ }).click();
  await expect(page.getByTestId('counts')).toBeVisible();
  await page.getByRole('tab', { name: 'Reply' }).click();
  let posted = 0;
  page.on('request', (r) => {
    if (r.url().includes('/api/analyze')) posted++;
  });
  await page.getByRole('button', { name: 'Update' }).click();
  await expect(page.getByText(/Paste the client’s reply first/)).toBeVisible();
  expect(posted).toBe(0);
});

test('timeline: Request → Reply 1 → Reply 2 with before → after diffs; single undo only in the latest reply', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Vague website/ }).click();
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
  await page.getByRole('tab', { name: 'Reply' }).click();
  const box = page.getByRole('textbox', { name: /Client’s reply/ });
  await box.fill(REPLY_D);
  await page.getByRole('button', { name: 'Update' }).click();
  await expect(page.getByTestId('changes-reply-1')).toBeVisible();
  // Reply 2 has no recorded AI, so it runs on rules: "actually … 8 pages" replaces 5 pages.
  await box.fill('Actually make it 8 pages please.');
  await page.getByRole('button', { name: 'Update' }).click();
  await expect(page.getByTestId('changes-reply-2')).toBeVisible();

  const timeline = page.getByTestId('timeline');
  await expect(timeline.getByTestId('timeline-request')).toContainText('Request — 1 Confirmed · 2 Unclear · 8 Missing');
  await expect(timeline.getByTestId('timeline-reply-1')).toContainText('Reply 1 — 5 Confirmed · 1 Unclear · 5 Missing');
  await expect(timeline.getByTestId('timeline-reply-1')).toContainText('To be confirmed (Missing) → 5 pages (Confirmed)');
  await expect(timeline.getByTestId('timeline-reply-2')).toContainText('5 pages (Confirmed) → 8 pages (Confirmed)');

  // Reply 1 keeps "Undo this and later replies" but no single-change Undo; Reply 2 has both.
  await expect(page.getByTestId('changes-reply-1').getByRole('button', { name: 'Undo Size change' })).toHaveCount(0);
  await expect(page.getByTestId('changes-reply-1').getByRole('button', { name: /Undo this and later replies/ })).toBeVisible();
  await page.getByTestId('changes-reply-2').getByRole('button', { name: 'Undo Size change' }).click();
  await expect(timeline.getByTestId('timeline-reply-2')).toContainText('Undone');
  await expect(timeline.getByTestId('timeline-reply-2')).toContainText('Reply 2 — 5 Confirmed · 1 Unclear · 5 Missing');

  await page.getByTestId('changes-reply-1').getByRole('button', { name: /Undo this and later replies/ }).click();
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
  await expect(timeline).toHaveCount(0);
});
