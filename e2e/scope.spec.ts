import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// I1 (Round 3 execution plan §2; docs/plans/ROUND3_EXECUTION.md at the tag round3-working-docs): the client's own "yes" closes the brief; later "small
// changes" are caught and answered politely. Replay mode: unrecorded replies run rules-only.
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];
test.use({ permissions: ['clipboard-read', 'clipboard-write'] });
test.describe.configure({ timeout: 90_000 });

const clipboard = async (page: Page) => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/gu, '\n');

async function sendForSignOff(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Vague website' }).click();
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
  await page.getByRole('tab', { name: 'Brief' }).click();
  const card = page.getByTestId('agreement');
  await expect(card.getByRole('heading', { name: 'Get the client’s yes on this scope' })).toBeVisible();
  await card.getByRole('button', { name: 'Ask the client to confirm' }).click();
  return card;
}

async function reply(page: Page, text: string) {
  await page.getByRole('textbox', { name: /Client’s reply/ }).fill(text);
  await page.getByRole('button', { name: 'Update' }).click();
}

test('I1 whole path: ask → client yes → agreed → change request → accept / undo → survives a reload', async ({ page }) => {
  const card = await sendForSignOff(page);
  const msg = await clipboard(page);
  expect(msg.split('\n')[0]).toBe('Hi! Before I start, here is what I have from your messages:');
  expect(msg).toContain('• Deliverable: Website');
  expect(msg.trim().split('\n').at(-1)).toBe('Please reply YES if this is right, or tell me what to change.');
  await expect(page.locator('.stamp')).toContainText('Draft — sent to the client to confirm on');
  await expect(card.getByRole('heading', { name: 'Waiting for the client’s yes' })).toBeVisible();
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);

  await card.getByRole('button', { name: 'Paste their reply' }).click();
  await reply(page, 'haan theek hai, go ahead');
  await expect(page.getByTestId('agreement-outcome')).toHaveText('The client said yes. This is now the agreed scope.');
  await expect(page.getByTestId('announcer')).toContainText('The client agreed');

  await reply(page, 'Also need a logo, same price na?');
  const changes = page.getByTestId('changes-reply-2');
  await expect(changes).toContainText('Change request — not in the agreed scope');
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
  await expect(page.getByTestId('change-reply')).toContainText('Happy to help with "');
  await expect(page.getByTestId('change-reply')).toContainText('It wasn’t in the scope we agreed on');
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);

  await changes.getByRole('button', { name: /Accept into scope/ }).click();
  await expect(changes).toContainText('Accepted into scope');
  await expect(page.getByTestId('counts')).toHaveText('2 Confirmed · 2 Unclear · 8 Missing');
  await changes.getByRole('button', { name: /Undo accepting/ }).click();
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
  await changes.getByRole('button', { name: /Accept into scope/ }).click();

  await page.getByRole('tab', { name: 'Brief' }).click();
  await expect(page.locator('.stamp')).toContainText('Agreed with the client on');
  await expect(page.locator('.stamp')).toContainText('(client: "haan theek hai, go ahead")');
  await expect(page.getByRole('article', { name: 'Project brief' })).toContainText('Logo');

  await page.reload();
  await page.getByTestId('resume-card').getByRole('button', { name: 'Resume' }).click();
  await expect(page.getByTestId('counts')).toHaveText('2 Confirmed · 2 Unclear · 8 Missing');
  await page.getByRole('tab', { name: 'Brief' }).click();
  await expect(page.getByTestId('agreement').getByRole('heading', { name: 'The client agreed to this scope' })).toBeVisible();
});

test('the message can be sent as Email or in Hinglish', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Vague website' }).click();
  await page.getByRole('tab', { name: 'Brief' }).click();
  const card = page.getByTestId('agreement');
  await card.getByText('See or change the message').click();
  await card.getByRole('radio', { name: 'Email' }).check();
  await card.getByRole('radio', { name: 'Hinglish' }).check();
  const msg = card.getByTestId('signoff-message');
  await expect(msg).toContainText('Subject: Kaam shuru karne se pehle scope confirm karna hai');
  await expect(msg).toContainText('Abhi tay karna baaki hai:');
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);
});

test('a "yes, but…" is not an agreement: the user is asked, and their mark is labelled as theirs', async ({ page }) => {
  await sendForSignOff(page);
  await page.getByTestId('agreement').getByRole('button', { name: 'Paste their reply' }).click();
  await reply(page, 'yes but add a blog');
  const outcome = page.getByTestId('agreement-outcome');
  await expect(outcome).toContainText('Couldn’t tell if the client agreed — mark it yourself?');
  await outcome.getByRole('button', { name: 'Mark as agreed' }).click();
  await page.getByRole('tab', { name: 'Brief' }).click();
  await expect(page.locator('.stamp')).toContainText('Marked agreed by you on');
  await expect(page.getByTestId('agreement')).toContainText('You marked this scope as agreed');
  await page.getByTestId('agreement').getByRole('button', { name: 'Undo agreement' }).click();
  await expect(page.locator('.stamp')).toContainText('Draft — sent to the client to confirm on');
});

test('Scope-Locked Sign-Off: after the client\'s yes, Save as PDF prints only the sheet, and it renders as a PDF', async ({ page }) => {
  const card = await sendForSignOff(page);
  await card.getByRole('button', { name: 'Paste their reply' }).click();
  await reply(page, 'haan theek hai, go ahead');
  await expect(page.getByTestId('agreement-outcome')).toBeVisible();
  await page.getByRole('tab', { name: 'Brief' }).click();
  // Capture the sheet at the moment the print dialog would open (print is stubbed in the test).
  await page.evaluate(() => {
    const w = window as unknown as { __sheet?: string; __print?: string; __title?: string };
    window.print = () => {
      w.__sheet = document.getElementById('signoff-sheet')?.outerHTML;
      w.__print = document.body.dataset.print;
      w.__title = document.title;
    };
  });
  await page.getByTestId('agreement').getByRole('button', { name: 'Save Sign-Off as PDF' }).click();
  const captured = await page.evaluate(() => {
    const w = window as unknown as { __sheet?: string; __print?: string; __title?: string };
    return { sheet: w.__sheet ?? '', print: w.__print, title: w.__title ?? '' };
  });
  expect(captured.print).toBe('signoff');
  expect(captured.title).toMatch(/^Scope-Locked Sign-Off · Website · [0-9a-f]{12}$/u);
  expect(captured.sheet).toContain('Agreed by the client on');
  expect(captured.sheet).toContain('haan theek hai, go ahead');
  expect(captured.sheet).toContain('Deliverable: Website');
  expect(captured.sheet).toMatch(/Lock code: <strong>[0-9a-f]{12}<\/strong>/u);
  expect(captured.sheet).not.toContain('To be confirmed');
  // The sheet is gone again and the page is back to normal.
  await expect(page.getByTestId('signoff-sheet')).toHaveCount(0);
  expect(await page.evaluate(() => document.body.dataset.print)).toBeUndefined();

  // Chromium renders the same sheet, alone, as a real PDF.
  await page.evaluate((html) => {
    document.body.insertAdjacentHTML('beforeend', html);
    document.body.dataset.print = 'signoff';
  }, captured.sheet);
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByTestId('signoff-sheet')).toBeVisible();
  await expect(page.getByTestId('agreement')).toBeHidden();
  const pdf = await page.pdf({ format: 'A4' });
  if (process.env.SIGNOFF_PDF_OUT) (await import('node:fs')).writeFileSync(process.env.SIGNOFF_PDF_OUT, pdf);
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  expect(pdf.length).toBeGreaterThan(5_000);
});
