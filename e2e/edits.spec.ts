import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const isMobile = (name: string) => name === 'mobile';
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];

async function sampleA(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Vague website' }).click();
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
}

test.describe('flow — edit, dismiss, downgrade (spec M8)', () => {
  test('dismiss removes a note from the tally and the text; restore brings it back', async ({ page }, info) => {
    await sampleA(page);
    await page.getByRole('article', { name: 'Style: modern' }).getByRole('button', { name: 'Dismiss' }).click();
    await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 1 Unclear · 8 Missing');
    await expect(page.getByRole('status')).toHaveText('Dismissed Style: modern.');
    if (isMobile(info.project.name)) await page.getByRole('tab', { name: 'Original' }).click();
    await expect(page.locator('mark').getByRole('button', { name: 'modern' })).toHaveCount(0);
    if (isMobile(info.project.name)) await page.getByRole('tab', { name: 'Review' }).click();

    await page.getByText('Dismissed (1)').click();
    await page.getByRole('button', { name: 'Restore Style: modern' }).click();
    await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
    await expect(page.getByText('Dismissed (1)')).toHaveCount(0);
  });

  test('downgrade turns a Confirmed note Unclear, and undo reverts it', async ({ page }) => {
    await sampleA(page);
    const card = page.getByRole('article', { name: 'Deliverable: Website' });
    await card.getByRole('button', { name: 'Downgrade to Unclear' }).click();
    await expect(page.getByTestId('counts')).toHaveText('0 Confirmed · 3 Unclear · 8 Missing');
    await expect(card).toContainText('Marked Unclear by you.');
    await expect(card.getByRole('button', { name: 'Downgrade to Unclear' })).toHaveCount(0);
    await card.getByRole('button', { name: 'Undo' }).click();
    await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
  });

  test('add an answer to a Missing note; empty saves are refused; undo removes it', async ({ page }) => {
    await sampleA(page);
    const card = page.getByRole('article', { name: 'Budget: To be confirmed' });
    await card.getByRole('button', { name: 'Add answer' }).click();
    const box = card.getByLabel('What did the client say?');
    await expect(box).toBeFocused();
    await card.getByRole('button', { name: 'Save' }).click();
    await expect(card.getByText('Type something first, or cancel.')).toBeVisible();
    await expect(box).toBeVisible();

    await box.fill('₹30k');
    await card.getByRole('button', { name: 'Save' }).click();
    await expect(card).toContainText('Added by you: ₹30k');
    await expect(card).toContainText('Missing'); // status never changes on an edit
    await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
    await card.getByRole('button', { name: 'Undo' }).click();
    await expect(card).not.toContainText('Added by you');
  });

  test('adding an answer unticks that question and says why; ticking it again clears the note', async ({ page }) => {
    await sampleA(page);
    const card = page.getByRole('article', { name: 'Budget: To be confirmed' });
    await card.getByRole('button', { name: 'Add answer' }).click();
    await card.getByLabel('What did the client say?').fill('₹30k');
    await card.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('tab', { name: 'Questions' }).click();
    const row = page.locator('#panel-questions li', { hasText: 'budget' }).first();
    await expect(row.getByRole('checkbox')).not.toBeChecked();
    await expect(row.getByTestId('unticked-note')).toHaveText('Unticked because you added an answer — tick it if you want the client to confirm in writing.');
    await expect(page.getByTestId('message-preview')).not.toContainText('budget');
    await row.getByRole('checkbox').check();
    await expect(row.getByTestId('unticked-note')).toHaveCount(0);
    await expect(page.getByTestId('message-preview')).toContainText('budget');
  });

  test('edit a Confirmed note: user words are labelled, client words stay', async ({ page }) => {
    await sampleA(page);
    const card = page.getByRole('article', { name: 'Deliverable: Website' });
    await card.getByRole('button', { name: 'Edit' }).click();
    await card.getByLabel('Your wording').fill('Landing page');
    await card.getByRole('button', { name: 'Save' }).click();
    await expect(card).toContainText('Edited by you: Landing page');
    await expect(card).toContainText('Confirmed');
  });

  test('Escape cancels an open editor and returns focus to its button', async ({ page }) => {
    await sampleA(page);
    const card = page.getByRole('article', { name: 'Budget: To be confirmed' });
    await card.getByRole('button', { name: 'Add answer' }).click();
    await page.keyboard.press('Escape');
    await expect(card.getByLabel('What did the client say?')).toHaveCount(0);
    await expect(card.getByRole('button', { name: 'Add answer' })).toBeFocused();
  });

  test('axe passes with an editor open and a dismissed note', async ({ page }) => {
    await sampleA(page);
    await page.getByRole('article', { name: 'Style: modern' }).getByRole('button', { name: 'Dismiss' }).click();
    await page.getByRole('article', { name: 'Budget: To be confirmed' }).getByRole('button', { name: 'Add answer' }).click();
    await page.getByText('Dismissed (1)').click();
    await page.evaluate(() => window.scrollTo(0, 0)); // the sticky tab strip covers whatever scrolls under it
    const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(results.violations).toEqual([]);
  });
});

test('paste error is written in ink, not the red pen', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Analyse' }).click();
  const msg = page.getByText('Paste the client’s request first.');
  await expect(msg).toBeVisible();
  const [color, pen] = await msg.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(document.documentElement).getPropertyValue('--pen')]);
  const toRgb = (hex: string) => {
    const n = parseInt(hex.trim().slice(1), 16);
    return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
  };
  expect(color).not.toBe(toRgb(pen));
});

test('an edited note cannot be downgraded (the edit would be hidden)', async ({ page }) => {
  await sampleA(page);
  const card = page.getByRole('article', { name: 'Deliverable: Website' });
  await card.getByRole('button', { name: 'Edit' }).click();
  await card.getByLabel('Your wording').fill('Landing\npage');
  await card.getByRole('button', { name: 'Save' }).click();
  await expect(card).toContainText('Edited by you: Landing page');
  await expect(card.getByRole('button', { name: 'Downgrade to Unclear' })).toHaveCount(0);
});

test('leaving Review with edits asks first (spec §9); without edits it does not', async ({ page }) => {
  await sampleA(page);
  await page.getByRole('button', { name: 'Edit request' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mark up a client’s request before you quote.');

  await page.getByRole('button', { name: 'Vague website' }).click();
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
  await page.getByRole('article', { name: 'Style: modern' }).getByRole('button', { name: 'Dismiss' }).click();

  await page.getByRole('button', { name: 'Edit request' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit the request and lose your edits?' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Use Reply to add the client’s answer instead.');
  await expect(dialog.getByRole('button', { name: 'Keep my edits' })).toBeFocused();
  const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(results.violations).toEqual([]);
  await dialog.getByRole('button', { name: 'Keep my edits' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 1 Unclear · 8 Missing');

  await page.getByRole('button', { name: 'Start over' }).click();
  const startOver = page.getByRole('dialog', { name: 'Start over and lose your edits?' });
  await expect(startOver).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(startOver).toBeHidden();
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 1 Unclear · 8 Missing');

  await page.getByRole('button', { name: 'Start over' }).click();
  await startOver.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mark up a client’s request before you quote.');
  await expect(page.getByLabel('Client’s request')).toHaveValue('');
});

test('save a session to a file and open it again with the edits kept (spec S4)', async ({ page }) => {
  await sampleA(page);
  await page.getByRole('article', { name: 'Style: modern' }).getByRole('button', { name: 'Dismiss' }).click();
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 1 Unclear · 8 Missing');

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save session' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^briefready-.*\.briefready\.json$/u);
  const file = await download.path();
  await expect(page.getByTestId('announcer')).toHaveText('Saved the session to a file on this device.');

  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start over' }).click();
  await page.getByLabel('Open a saved session').setInputFiles(file);
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 1 Unclear · 8 Missing');
  await expect(page.getByText('Dismissed (1)')).toBeVisible();

  // A file whose client words no longer match the saved text is refused.
  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Start over' }).click();
  const fs = await import('node:fs/promises');
  const saved = JSON.parse(await fs.readFile(file, 'utf8'));
  saved.text = saved.text.replace('website', 'webshop');
  await page.getByLabel('Open a saved session').setInputFiles({ name: 'edited.briefready.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)) });
  await expect(page.locator('#session-error')).toHaveText('This session was changed after it was saved, so it can’t be trusted.');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mark up a client’s request before you quote.');
});
