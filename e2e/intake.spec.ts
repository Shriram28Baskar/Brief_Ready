import { expect, test } from '@playwright/test';

// Round 3 improvement 1 (Round 2 PDF §12): intake. F5: a pasted "Name: message" conversation turns
// chat mode on by itself; a request written as labelled lines does not.

test('a pasted "Name: message" conversation switches chat mode on; labelled lines do not (F5)', async ({ page }) => {
  await page.goto('/');
  const box = page.getByRole('textbox', { name: 'Client’s request' });
  const chat = page.getByRole('checkbox', { name: /This is a chat log/u });

  await box.fill('Budget: 20k\nDeadline: 20 Dec\nPages: 5');
  await expect(chat).not.toBeChecked();

  await box.fill('Priya: need a website for my bakery\nMe: sure, what budget?\nPriya: 20k, by 20/12/2026');
  await expect(chat).toBeChecked();
  await expect(page.getByText(/Chat log: only .+’s lines can confirm anything/u)).toBeVisible();
});

// Screenshot intake: an invented chat screenshot, rendered here so no binary is committed.
const CHAT_SHOT = `<!doctype html><html><body style="margin:0;width:720px;background:#efe7dd;font:28px Arial,sans-serif">
<div style="padding:24px 20px;display:flex;flex-direction:column;gap:22px">
<div style="align-self:center;background:#fff;padding:6px 16px;border-radius:8px;font-size:22px">TODAY</div>
<div style="align-self:flex-start;max-width:70%;background:#fff;padding:14px 18px;border-radius:10px">Need a logo for my bakery, something bright 10:41</div>
<div style="align-self:flex-end;max-width:62%;background:#d9fdd3;padding:14px 18px;border-radius:10px">Sure! What is your budget? 10:42</div>
<div style="align-self:flex-start;max-width:70%;background:#fff;padding:14px 18px;border-radius:10px">Budget is Rs 8000, by 20/12/2026 10:43</div>
<div style="align-self:flex-end;max-width:62%;background:#d9fdd3;padding:14px 18px;border-radius:10px">Great, I will send a quote 10:44</div>
</div></body></html>`;

test('screenshot: read on this device, tagged, Analyse refused until checked, own messages never count', async ({ page, context, baseURL }) => {
  test.setTimeout(120_000);
  const origin = new URL(baseURL!).origin;
  const shotPage = await context.newPage();
  await shotPage.setViewportSize({ width: 720, height: 560 });
  await shotPage.setContent(CHAT_SHOT);
  const png = await shotPage.screenshot();
  await shotPage.close();

  const offOrigin: string[] = [];
  const posts: string[] = [];
  page.on('request', (r) => {
    if (!r.url().startsWith(origin) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) offOrigin.push(r.url());
    if (r.method() !== 'GET') posts.push(r.url());
  });

  await page.goto('/');
  await page.getByLabel('Read a screenshot').setInputFiles({ name: 'chat.png', mimeType: 'image/png', buffer: png });
  const card = page.getByTestId('transcript');
  await expect(card).toBeVisible({ timeout: 90_000 });
  await expect(card).toContainText('Transcribed — verify wording');
  const text = card.getByRole('textbox');
  await expect(text).toHaveValue(/^Client: Need a logo for my bakery/u);
  await expect(text).toHaveValue(/\nMe: Sure! What is your budget\?/u);

  // Not checked yet: Analyse is refused and nothing reaches the request.
  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByTestId('analyse-blocked')).toHaveText('Check the transcribed wording first: tick "I checked the wording" on each one.');
  await expect(card.getByRole('checkbox', { name: 'I checked the wording' })).toBeFocused();
  await expect(page.getByRole('textbox', { name: 'Client’s request' })).toHaveValue('');

  await card.getByRole('checkbox', { name: 'I checked the wording' }).check();
  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByTestId('counts')).toBeVisible();
  // Read as a chat with Client selected: "budget" comes from the client's line, and nothing from "Me".
  await expect(page.getByRole('article', { name: /Budget/u }).first()).toContainText('8000');
  await expect(page.getByRole('article', { name: /Budget/u }).first().getByTestId('transcribed-tag')).toContainText('screenshot');
  await expect(page.getByRole('article').filter({ hasText: 'send a quote' })).toHaveCount(0); // your own message never becomes a point

  expect(offOrigin).toEqual([]);
  expect(posts.every((u) => u.endsWith('/api/analyze'))).toBe(true);
});

// A group-chat screenshot (invented): incoming bubbles start with the sender's name.
const GROUP_SHOT = `<!doctype html><html><body style="margin:0;width:720px;background:#efe7dd;font:28px Arial,sans-serif">
<div style="padding:24px 20px;display:flex;flex-direction:column;gap:22px">
<div style="align-self:flex-start;max-width:72%;background:#fff;padding:12px 18px;border-radius:10px"><div style="color:#b5512a;font-weight:bold;font-size:24px">Priya Shah</div>Need a logo for our cafe, something bright 10:01</div>
<div style="align-self:flex-start;max-width:72%;background:#fff;padding:12px 18px;border-radius:10px"><div style="color:#1f7a4d;font-weight:bold;font-size:24px">Rahul</div>Also make a website 10:02</div>
<div style="align-self:flex-end;max-width:62%;background:#d9fdd3;padding:14px 18px;border-radius:10px">Sure, what is the budget? 10:03</div>
<div style="align-self:flex-start;max-width:72%;background:#fff;padding:12px 18px;border-radius:10px"><div style="color:#b5512a;font-weight:bold;font-size:24px">Priya Shah</div>Budget is Rs 8000 for the logo 10:04</div>
</div></body></html>`;

test('group-chat screenshot: sender names kept, the main sender is the client, others never count', async ({ page, context }) => {
  test.setTimeout(120_000);
  const shotPage = await context.newPage();
  await shotPage.setViewportSize({ width: 720, height: 520 });
  await shotPage.setContent(GROUP_SHOT);
  const png = await shotPage.screenshot();
  await shotPage.close();

  await page.goto('/');
  await page.getByLabel('Read a screenshot').setInputFiles({ name: 'group.png', mimeType: 'image/png', buffer: png });
  const card = page.getByTestId('transcript');
  await expect(card).toBeVisible({ timeout: 90_000 });
  const text = card.getByRole('textbox');
  await expect(text).toHaveValue(/^Priya Shah: Need a logo for our cafe/u);
  await expect(text).toHaveValue(/\nRahul: Also make a website/u);
  await expect(text).toHaveValue(/\nMe: Sure, what is the budget\?/u);
  await card.getByRole('checkbox', { name: 'I checked the wording' }).check();
  await card.getByRole('button', { name: 'Add to request' }).click();
  await expect(page.getByLabel('Who is the client?')).toHaveValue('Priya Shah');

  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByTestId('counts')).toBeVisible();
  await expect(page.getByRole('article', { name: /Budget/u }).first()).toContainText('8000');
  // Rahul is not the client: his "website" is not a Confirmed deliverable.
  await expect(page.getByRole('article', { name: /Deliverable: Website/u })).toHaveCount(0);
});
