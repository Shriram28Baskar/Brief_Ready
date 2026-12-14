import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];
test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

async function sampleA(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Vague website' }).click();
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
}
// The OS clipboard may hand back CRLF on Windows.
const clipboard = async (page: Page) => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/gu, '\n');

test.describe('Brief tab (spec M6)', () => {
  test('shows the draft stamp, client facts and To be confirmed, never Unclear words', async ({ page }) => {
    await sampleA(page);
    await page.getByRole('tab', { name: 'Brief' }).click();
    const panel = page.locator('#panel-brief');
    await expect(panel.getByText('Draft — not agreed scope')).toBeVisible();
    await expect(panel).toContainText('Deliverable: Website');
    await expect(panel).toContainText('Deadline: To be confirmed');
    // "quickly" and "modern" may appear only inside the Confirmed deliverable's own quote.
    await expect(panel).not.toContainText('Deadline: quickly');
    await expect(panel).not.toContainText('Style: modern');
    const text = (await panel.innerText()).replace('(client: “Build a modern website quickly.”)', '');
    expect(text).not.toMatch(/modern|quickly/u);
  });

  test('an added answer appears in the brief, labelled Added by you', async ({ page }) => {
    await sampleA(page);
    const card = page.getByRole('article', { name: 'Budget: To be confirmed' });
    await card.getByRole('button', { name: 'Add answer' }).click();
    await card.getByLabel('What did the client say?').fill('₹30k');
    await card.getByRole('button', { name: 'Save' }).click();
    await page.getByRole('tab', { name: 'Brief' }).click();
    const line = page.locator('#panel-brief li', { hasText: 'Budget: ₹30k' }).first();
    await expect(line).toContainText('Added by you');
  });

  test('copy as Markdown and copy the checklist', async ({ page }) => {
    await sampleA(page);
    await page.getByRole('tab', { name: 'Brief' }).click();
    await page.locator('#panel-brief').getByLabel('Your notes').fill('Call on Friday');
    await page.getByRole('radio', { name: 'Markdown' }).check();
    await page.getByRole('button', { name: 'Copy brief' }).click();
    await expect(page.getByTestId('announcer')).toHaveText('Copied the brief as Markdown.');
    const md = await clipboard(page);
    expect(md.startsWith('# Project brief\n\n> **Draft — not agreed scope**')).toBe(true);
    expect(md).toContain('- Call on Friday _(Added by you)_');
    await page.getByRole('button', { name: 'Copy checklist' }).click();
    expect((await clipboard(page)).split('\n')[0]).toBe('[ ] Deliverable: Website');
  });

  test('"see question N" opens that question', async ({ page }) => {
    await sampleA(page);
    await page.getByRole('tab', { name: 'Brief' }).click();
    await page.getByRole('button', { name: 'See question 4' }).click();
    await expect(page.getByRole('tab', { name: 'Questions' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#question-4')).toBeFocused();
  });
});

test('printing from the Brief tab prints only the brief and checklist (spec S5)', async ({ page }) => {
  await sampleA(page);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('banner')).toBeVisible(); // other tabs print as they are
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('tab', { name: 'Brief' }).click();
  await page.locator('#panel-brief').getByLabel('Your notes').fill('Call on Friday');
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('banner')).toBeHidden();
  await expect(page.getByRole('contentinfo')).toBeHidden();
  await expect(page.getByRole('tablist')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Print or save as PDF' })).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Project brief' })).toBeVisible();
  await expect(page.getByText('Draft — not agreed scope')).toBeVisible();
  await expect(page.locator('#panel-brief')).toContainText('Call on Friday (Added by you)');
  await expect(page.getByRole('heading', { name: 'Deliverables checklist' })).toBeVisible();
});

test.describe('Questions tab (spec M7, S3)', () => {
  test('ranked list with P1 first, live preview, edits, Hinglish and copy', async ({ page }) => {
    await sampleA(page);
    await page.getByRole('tab', { name: 'Questions' }).click();
    const panel = page.locator('#panel-questions');
    const rows = panel.getByRole('listitem').filter({ has: page.getByRole('checkbox') });
    await expect(rows).toHaveCount(7);
    await expect(panel.getByRole('heading', { name: /Before you quote/u })).toBeVisible();
    const preview = page.getByTestId('message-preview');

    // Deselect question 1 (budget): its text leaves the preview.
    const q1 = await rows.nth(0).getByTestId('question-text').innerText();
    await rows.nth(0).getByRole('checkbox').uncheck();
    await expect(preview).not.toContainText(q1);

    // Edit question 2: the preview uses the user's words.
    await rows.nth(1).getByRole('button', { name: 'Edit' }).click();
    await rows.nth(1).getByLabel('Your wording').fill('Roughly how many pages?');
    await rows.nth(1).getByRole('button', { name: 'Save' }).click();
    await expect(rows.nth(1)).toContainText('Edited by you');
    await expect(preview).toContainText('1. Roughly how many pages?');

    // Hinglish.
    await page.getByRole('radio', { name: 'Hinglish' }).check();
    await expect(preview).toContainText('Aapne "quickly" likha');

    // Copy the WhatsApp message.
    await page.getByRole('radio', { name: 'WhatsApp' }).check();
    await page.getByRole('button', { name: 'Copy message' }).click();
    await expect(page.getByTestId('announcer')).toHaveText('Copied the WhatsApp message.');
    expect((await clipboard(page)).endsWith('Rough answers are fine 🙂')).toBe(true);
  });

  test('format and language choices survive switching tabs', async ({ page }) => {
    await sampleA(page);
    await page.getByRole('tab', { name: 'Brief' }).click();
    await page.locator('#panel-brief').getByRole('radio', { name: 'Markdown' }).check();
    await page.getByRole('tab', { name: 'Questions' }).click();
    await page.locator('#panel-questions').getByRole('radio', { name: 'Hinglish' }).check();
    await page.getByRole('tab', { name: 'Review' }).click();
    await page.getByRole('tab', { name: 'Brief' }).click();
    await expect(page.locator('#panel-brief').getByRole('radio', { name: 'Markdown' })).toBeChecked();
    await page.getByRole('tab', { name: 'Questions' }).click();
    await expect(page.locator('#panel-questions').getByRole('radio', { name: 'Hinglish' })).toBeChecked();
  });

  test('question edits survive an edit in the Review tab', async ({ page }) => {
    await sampleA(page);
    await page.getByRole('tab', { name: 'Questions' }).click();
    const rows = page.locator('#panel-questions').getByRole('listitem').filter({ has: page.getByRole('checkbox') });
    await rows.nth(0).getByRole('button', { name: 'Edit' }).click();
    await rows.nth(0).getByLabel('Your wording').fill('What budget works for you?');
    await rows.nth(0).getByRole('button', { name: 'Save' }).click();

    await page.getByRole('tab', { name: 'Review' }).click();
    await page.getByRole('article', { name: 'Revisions: To be confirmed' }).getByRole('button', { name: 'Dismiss' }).click();
    await page.getByRole('tab', { name: 'Questions' }).click();
    await expect(rows.nth(0)).toContainText('What budget works for you?');
    await expect(page.locator('#panel-questions')).not.toContainText('rounds of changes');
  });

  test('nothing selected: the copy button explains why it is off', async ({ page }) => {
    await sampleA(page);
    await page.getByRole('tab', { name: 'Questions' }).click();
    for (const box of await page.locator('#panel-questions').getByRole('checkbox').all()) await box.uncheck();
    await expect(page.getByRole('button', { name: 'Copy message' })).toBeDisabled();
    await expect(page.getByTestId('message-preview')).toContainText('Select at least one question');
  });
});

for (const scheme of ['light', 'dark'] as const) {
  test(`axe passes on Brief and Questions (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await sampleA(page);
    for (const tab of ['Brief', 'Questions']) {
      await page.getByRole('tab', { name: tab }).click();
      const results = await new AxeBuilder({ page }).withTags(WCAG).analyze();
      expect(results.violations, tab).toEqual([]);
    }
  });
}

test.describe('review fixes', () => {
  test('blocked clipboard: the brief text is shown and selected for Ctrl+C', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('blocked')) } });
    });
    await sampleA(page);
    await page.getByRole('tab', { name: 'Brief' }).click();
    await page.getByRole('button', { name: 'Copy brief' }).click();
    const pre = page.getByLabel('Text to copy');
    await expect(pre).toContainText('*Project brief*');
    expect(await page.evaluate(() => window.getSelection()?.toString() ?? '')).toContain('Draft — not agreed scope');
  });

  test('numbers follow the message: a deselected question has none, and the brief points to the new number', async ({ page }) => {
    await sampleA(page);
    await page.getByRole('tab', { name: 'Questions' }).click();
    const rows = page.locator('#panel-questions').getByRole('listitem').filter({ has: page.getByRole('checkbox') });
    await rows.nth(0).getByRole('checkbox').uncheck();
    await expect(rows.nth(0)).toContainText('–');
    await expect(rows.nth(3)).toContainText('3.');
    await page.getByRole('tab', { name: 'Brief' }).click();
    await page.getByRole('button', { name: 'See question 3' }).first().click();
    await expect(page.locator('#question-3')).toContainText('quickly');
  });

  test('Deselect all and Select all update every question and toggle copy/link buttons', async ({ page }) => {
    await sampleA(page);
    await page.getByRole('tab', { name: 'Questions' }).click();
    const panel = page.locator('#panel-questions');
    const rows = panel.getByRole('listitem').filter({ has: page.getByRole('checkbox') });
    await expect(rows).toHaveCount(7);

    await panel.getByRole('button', { name: 'Deselect all' }).click();
    await expect(panel.getByText('0 of 7 selected')).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Select all' })).toBeVisible();
    await expect(page.getByTestId('message-preview')).toContainText('Select at least one question to build the message.');
    await expect(panel.getByRole('button', { name: 'Copy message' })).toBeDisabled();
    await expect(panel.getByRole('button', { name: 'Copy client link' })).toBeDisabled();
    for (let i = 0; i < 7; i++) await expect(rows.nth(i).getByRole('checkbox')).not.toBeChecked();

    await panel.getByRole('button', { name: 'Select all' }).click();
    await expect(panel.getByText('7 of 7 selected')).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Deselect all' })).toBeVisible();
    await expect(panel.getByRole('button', { name: 'Copy message' })).toBeEnabled();
    await expect(panel.getByRole('button', { name: 'Copy client link' })).toBeEnabled();
    await expect(page.getByTestId('message-preview')).toContainText('7.');
    for (let i = 0; i < 7; i++) await expect(rows.nth(i).getByRole('checkbox')).toBeChecked();
  });
});

test.describe('Share sheet (phones)', () => {
  test('no share button when the browser has no share sheet', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); });
    await sampleA(page);
    await page.getByRole('tab', { name: 'Questions' }).click();
    await expect(page.getByRole('button', { name: 'Copy message' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Share/ })).toHaveCount(0);
  });

  test('Share hands the same message text to the share sheet; nothing else', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { shared: unknown[] }).shared = [];
      Object.defineProperty(navigator, 'share', {
        configurable: true,
        value: (data: unknown) => { (window as unknown as { shared: unknown[] }).shared.push(data); return Promise.resolve(); },
      });
    });
    await sampleA(page);
    await page.getByRole('tab', { name: 'Questions' }).click();
    const preview = page.getByTestId('message-preview');
    await page.getByRole('radio', { name: 'WhatsApp' }).check();
    const shown = (await preview.innerText()).replace(/\r\n/gu, '\n');
    await page.getByRole('button', { name: /^Share/ }).click();
    await expect(page.getByTestId('announcer')).toHaveText('Opened the share sheet with the WhatsApp message.');
    const shared = await page.evaluate(() => (window as unknown as { shared: { text?: string }[] }).shared);
    expect(shared).toHaveLength(1);
    expect(Object.keys(shared[0])).toEqual(['text']);
    expect(shared[0].text).toBe(shown);

    await page.getByRole('tab', { name: 'Brief' }).click();
    await page.getByRole('button', { name: /^Share/ }).click();
    const after = await page.evaluate(() => (window as unknown as { shared: { text?: string }[] }).shared);
    expect(after).toHaveLength(2);
    expect(after[1].text).toContain('Draft — not agreed scope');
    const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(axe.violations).toEqual([]);
  });

  test('closing the share sheet is silent', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'share', { configurable: true, value: () => Promise.reject(new DOMException('closed', 'AbortError')) });
    });
    await sampleA(page);
    await page.getByRole('tab', { name: 'Questions' }).click();
    await page.getByRole('button', { name: /^Share/ }).click();
    // Cancelling adds no announcement or error: the announcer still holds the earlier "Analysis complete" message.
    await expect(page.getByTestId('announcer')).toHaveText(/^Analysis complete/u);
    await expect(page.getByRole('button', { name: /^Share/ })).toBeEnabled();
  });
});

test.describe('Before you quote and scope boundaries', () => {
  test('sample A: one factual risk at the top of Review; a well-specified request shows none', async ({ page }) => {
    await sampleA(page);
    const callout = page.getByTestId('before-you-quote');
    await expect(callout.getByRole('heading', { name: 'Before you quote' })).toBeVisible();
    await expect(callout.getByRole('listitem')).toHaveText(['Both size and budget are unconfirmed — ask P1 questions before giving a fixed quote.']);

    await page.goto('/');
    await page.getByRole('button', { name: 'Well specified' }).click();
    await expect(page.getByTestId('counts')).toBeVisible();
    await expect(page.getByTestId('before-you-quote')).toHaveCount(0);
  });

  test('copy boundaries copies only the Scope boundaries block', async ({ page }) => {
    await sampleA(page);
    await page.getByRole('tab', { name: 'Brief' }).click();
    await page.getByRole('radio', { name: 'Plain' }).check();
    await page.getByRole('button', { name: 'Copy boundaries' }).click();
    await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible();
    expect(await clipboard(page)).toBe(
      'Scope boundaries\n- Not included until confirmed: Pages, Features, Content, Style, References, Deadline, Budget, Revisions, Definition of done, Technical setup',
    );
  });
});
