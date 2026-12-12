import { expect, test } from '@playwright/test';

// Opt-in phone-speed PROXY, not a phone: Chrome DevTools CPU throttling on this laptop.
// 4x is Lighthouse's mobile preset; 6x approximates a low-end Android. Results go to docs/TESTING.md.
//   PHONE_PROXY=1 pnpm e2e e2e/phone-proxy.spec.ts --project=mobile
//   add VOICE_WAV=<wav with invented speech> to time voice too (downloads the ~80 MB model once per run).
test.skip(!process.env.PHONE_PROXY, 'set PHONE_PROXY=1 to measure under CPU throttling');

const SHOT = `<!doctype html><html><body style="margin:0;width:720px;background:#efe7dd;font:28px Arial,sans-serif">
<div style="padding:24px 20px;display:flex;flex-direction:column;gap:22px">
<div style="align-self:flex-start;max-width:70%;background:#fff;padding:14px 18px;border-radius:10px">Need a logo for my bakery, something bright 10:41</div>
<div style="align-self:flex-end;max-width:62%;background:#d9fdd3;padding:14px 18px;border-radius:10px">Sure! What is your budget? 10:42</div>
<div style="align-self:flex-start;max-width:70%;background:#fff;padding:14px 18px;border-radius:10px">Budget is Rs 8000, by 20/12/2026 10:43</div>
<div style="align-self:flex-end;max-width:62%;background:#d9fdd3;padding:14px 18px;border-radius:10px">Great, I will send a quote 10:44</div>
</div></body></html>`;

for (const rate of [4, 6]) {
  test(`phone proxy ${rate}x CPU: screenshot and voice timings`, async ({ page, context }) => {
    test.setTimeout(900_000);
    const shotPage = await context.newPage();
    await shotPage.setViewportSize({ width: 720, height: 560 });
    await shotPage.setContent(SHOT);
    const png = await shotPage.screenshot();
    await shotPage.close();

    await page.goto('/');
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate });

    let t = Date.now();
    await page.getByLabel('Read a screenshot').setInputFiles({ name: 'chat.png', mimeType: 'image/png', buffer: png });
    const card = page.getByTestId('transcript').first();
    await expect(card).toBeVisible({ timeout: 300_000 });
    const ocr = (Date.now() - t) / 1000;
    await expect(card.getByRole('textbox')).toHaveValue(/8000/u);
    await card.getByRole('button', { name: 'Discard' }).click();

    let voice = 'not run';
    if (process.env.VOICE_WAV) {
      let tListen = 0;
      void page.getByText('Listening…').waitFor({ timeout: 800_000 }).then(() => { tListen = Date.now(); }, () => {});
      t = Date.now();
      await page.getByLabel('Transcribe a voice note').setInputFiles(process.env.VOICE_WAV);
      await expect(page.getByTestId('transcript')).toBeVisible({ timeout: 800_000 });
      voice = `total ${(Date.now() - t) / 1000} s (incl. model download), recognition ${tListen ? (Date.now() - tListen) / 1000 : '?'} s`;
    }
    console.log(`[phone proxy ${rate}x] screenshot (first run, incl. OCR engine load) ${ocr} s; voice ${voice}`);
  });
}
