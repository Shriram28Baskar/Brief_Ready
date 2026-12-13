// Captures the screenshots used in the Round 3 product PDF (docs/round3/BriefReady-Round3.md).
// Drives the same steps as the e2e tests, against the live site by default, with invented text only.
//   node scripts/capture-product-screens.mjs [baseUrl]
// Writes docs/round3/pdf-images/*.png. Non-sample text calls the live AI (a few free-tier calls).
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const BASE = process.argv[2] ?? 'https://brief-ready-smoky.vercel.app';
const OUT = 'docs/round3/pdf-images';
mkdirSync(OUT, { recursive: true });

// Invented chat picture, as in e2e/intake.spec.ts.
const CHAT_SHOT = `<!doctype html><html><body style="margin:0;width:720px;background:#efe7dd;font:28px Arial,sans-serif">
<div style="padding:24px 20px;display:flex;flex-direction:column;gap:22px">
<div style="align-self:center;background:#fff;padding:6px 16px;border-radius:8px;font-size:22px">TODAY</div>
<div style="align-self:flex-start;max-width:70%;background:#fff;padding:14px 18px;border-radius:10px">Need a logo for my bakery, something bright 10:41</div>
<div style="align-self:flex-end;max-width:62%;background:#d9fdd3;padding:14px 18px;border-radius:10px">Sure! What is your budget? 10:42</div>
<div style="align-self:flex-start;max-width:70%;background:#fff;padding:14px 18px;border-radius:10px">Budget is Rs 8000, by 20/12/2026 10:43</div>
<div style="align-self:flex-end;max-width:62%;background:#d9fdd3;padding:14px 18px;border-radius:10px">Great, I will send a quote 10:44</div>
</div></body></html>`;

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1366, height: 900 },
  deviceScaleFactor: 2,
  colorScheme: 'light',
  permissions: ['clipboard-read', 'clipboard-write'],
});
const page = await context.newPage();
const shot = async (name, opts = {}) => {
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/${name}.png`, ...opts });
  console.log('wrote', name);
};
const clipboard = async (p) => (await p.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/gu, '\n');
const counts = () => page.getByTestId('counts');
const reply = async (text) => {
  await page.getByRole('textbox', { name: /Client’s reply/u }).fill(text);
  await page.getByRole('button', { name: 'Update' }).click();
};

// 1. Paste screen.
await page.goto(BASE);
await page.getByRole('button', { name: /^Vague website/u }).waitFor();
await shot('01-paste');

// 2. Review: the injection sample, with the trust banner.
await page.getByRole('button', { name: /^Injection attempt/u }).click();
await counts().waitFor();
await shot('02-review-injection');

// 3. Trust panel.
await page.getByRole('button', { name: /Trust panel/u }).first().click();
await page.waitForTimeout(600);
await shot('03-trust-panel');

// 4. Review: Vague website.
await page.goto(BASE);
await page.getByRole('button', { name: /^Vague website/u }).click();
await counts().waitFor();
await shot('04-review-vague');

// 5. Questions.
await page.getByRole('tab', { name: 'Questions' }).click();
await page.getByTestId('client-link').waitFor();
await shot('05-questions');

// 6. Client link on a phone.
await page.getByTestId('client-link').getByRole('button', { name: 'Copy client link' }).click();
const link = await clipboard(page);
const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] });
const client = await phone.newPage();
await client.goto(link);
await client.getByRole('heading', { name: 'A few questions about your project' }).waitFor();
const answer = async (name, text) => {
  const box = client.getByRole('textbox', { name });
  if (await box.count()) await box.first().fill(text);
};
await answer(/budget/iu, 'I can pay ₹25,000');
await answer(/pages/iu, '5 pages');
await answer(/(by when|deadline|live)/iu, 'by 20/12/2026');
await client.waitForTimeout(400);
await client.screenshot({ path: `${OUT}/06-client-link-phone.png` });
console.log('wrote 06-client-link-phone');
await client.getByRole('button', { name: 'Copy reply' }).click();
const clientReply = await clipboard(client);
await phone.close();

// 7. Reply 1 from the link, then Reply 2: the timeline.
await page.getByRole('tab', { name: 'Reply' }).click();
await reply(clientReply);
await page.getByTestId('changes-reply-1').waitFor();
await reply('Actually make it 8 pages please.');
await page.getByTestId('changes-reply-2').waitFor();
await page.getByTestId('timeline').screenshot({ path: `${OUT}/07-reply-timeline.png` });
console.log('wrote 07-reply-timeline');

// 8. Agreement: ask, the client's Hinglish yes, the agreed brief.
await page.goto(BASE);
await page.getByRole('button', { name: /^Vague website/u }).click();
await counts().waitFor();
await page.getByRole('tab', { name: 'Brief' }).click();
const card = page.getByTestId('agreement');
await card.getByRole('button', { name: 'Ask the client to confirm' }).click();
await card.getByRole('button', { name: 'Paste their reply' }).click();
await reply('haan theek hai, go ahead');
await page.getByTestId('agreement-outcome').waitFor();
await reply('Also need a logo, same price na?');
await page.getByTestId('changes-reply-2').waitFor();
await page.getByTestId('changes-reply-2').screenshot({ path: `${OUT}/08-change-request.png` });
console.log('wrote 08-change-request');
await page.getByRole('tab', { name: 'Brief' }).click();
await page.getByTestId('agreement').waitFor();
await shot('09-brief-agreed');

// 10. The Sign-Off sheet as it prints.
await page.evaluate(() => {
  window.print = () => {
    window.__sheet = document.getElementById('signoff-sheet')?.outerHTML;
  };
});
await page.getByTestId('agreement').getByRole('button', { name: 'Save Sign-Off as PDF' }).click();
const sheet = await page.evaluate(() => window.__sheet ?? '');
await page.evaluate((html) => {
  document.body.insertAdjacentHTML('beforeend', html);
  document.body.dataset.print = 'signoff';
}, sheet);
await page.emulateMedia({ media: 'print' });
await page.getByTestId('signoff-sheet').screenshot({ path: `${OUT}/10-signoff.png` });
console.log('wrote 10-signoff');
await page.emulateMedia({ media: 'screen' });

// 11. Bundled request (live AI call).
await page.goto(BASE);
await page.getByRole('textbox', { name: 'Client’s request' }).fill('Need a 5 page website for my bakery and a logo, by 20 Dec.');
await page.getByRole('button', { name: 'Analyse' }).click();
await counts().waitFor({ timeout: 60_000 });
await shot('11-bundled');

// 12. Screenshot intake: read on the device, tagged, gated.
const shotPage = await context.newPage();
await shotPage.setViewportSize({ width: 720, height: 560 });
await shotPage.setContent(CHAT_SHOT);
const png = await shotPage.screenshot();
await shotPage.close();
await page.goto(BASE);
await page.getByLabel('Read a screenshot').setInputFiles({ name: 'chat.png', mimeType: 'image/png', buffer: png });
await page.getByTestId('transcript').waitFor({ timeout: 90_000 });
await page.getByTestId('transcript').scrollIntoViewIfNeeded();
await shot('12-screenshot-intake');

// 13. Evidence page.
await page.goto(`${BASE}/evidence`);
await page.waitForLoadState('networkidle');
await shot('13-evidence');

// 14. Review on a phone, dark mode.
const dark = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: 'dark' });
const m = await dark.newPage();
await m.goto(BASE);
await m.evaluate(() => localStorage.setItem('briefready:theme', 'dark'));
await m.reload();
await m.getByRole('button', { name: /^Vague website/u }).click();
await m.getByTestId('counts').waitFor();
await m.waitForTimeout(400);
await m.screenshot({ path: `${OUT}/14-phone-dark.png` });
console.log('wrote 14-phone-dark');

await browser.close();
