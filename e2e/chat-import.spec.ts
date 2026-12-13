import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { SAMPLES } from '../src/ui/samples';

// I3.b (Round 3 execution plan §2; docs/plans/ROUND3_EXECUTION.md at the tag round3-working-docs): open a WhatsApp export (.txt). Read in the browser; nothing
// is sent until Analyse. Uses the WhatsApp sample's text, so replay mode has its recorded AI.
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];
const CHAT = SAMPLES.find((s) => s.label === 'WhatsApp chat')!.text;

test('open a WhatsApp export: read locally, chat mode on, then the usual analysis', async ({ page }) => {
  const posts: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'POST') posts.push(r.url());
  });
  await page.goto('/');
  await page.getByLabel('Open a WhatsApp export (.txt)').setInputFiles({ name: 'WhatsApp Chat with Priya.txt', mimeType: 'text/plain', buffer: Buffer.from(CHAT) });
  await expect(page.getByTestId('chat-notice')).toHaveText('Opened the chat. Check who the client is, then press Analyse.');
  await expect(page.getByRole('textbox', { name: 'Client’s request' })).toHaveValue(CHAT);
  await expect(page.getByText(/Chat log: only .+’s lines can confirm anything/u)).toBeVisible();
  expect(posts).toEqual([]);
  expect((await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations).toEqual([]);

  await page.getByRole('button', { name: /^Analyse/ }).click();
  await expect(page.getByRole('article', { name: 'Budget: 20k' })).toContainText('Unclear');
  await expect(page.getByRole('article', { name: /15k/u })).toHaveCount(0);
});

test('a .zip export is refused with how to get the .txt', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Open a WhatsApp export (.txt)').setInputFiles({ name: 'WhatsApp Chat with Priya.zip', mimeType: 'application/zip', buffer: Buffer.from('PK') });
  await expect(page.getByTestId('chat-notice')).toHaveText('This is a .zip file. In WhatsApp choose Export chat → Without media, then open the .txt file.');
  await expect(page.getByRole('textbox', { name: 'Client’s request' })).toHaveValue('');
});
