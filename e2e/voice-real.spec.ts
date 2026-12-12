import { expect, test } from '@playwright/test';

// Opt-in: runs the real Whisper model (downloads about 80 MB from Hugging Face once).
// VOICE_WAV=<path to a wav with invented speech> pnpm e2e e2e/voice-real.spec.ts --project=desktop
// Not part of the default run; voice.spec.ts covers the flow with the recogniser stubbed.
test.skip(!process.env.VOICE_WAV, 'set VOICE_WAV to run the real speech model');

test('real Whisper: a voice note is transcribed on this device, audio never sent', async ({ page, baseURL }) => {
  test.setTimeout(600_000);
  const origin = new URL(baseURL!).origin;
  const sent: string[] = [];
  page.on('request', (r) => {
    if (r.method() !== 'GET') sent.push(`${r.method()} ${r.url()}`);
    else if (!r.url().startsWith(origin) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) sent.push(`GET ${new URL(r.url()).host}`);
  });
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') console.log('[page]', m.text()); });
  await page.goto('/');
  if (process.env.VOICE_LANG === 'hindi') await page.getByLabel('Spoken in').selectOption('hindi');
  const t0 = Date.now();
  let tListen = 0;
  void page.getByText('Listening…').waitFor({ timeout: 580_000 }).then(() => { tListen = Date.now(); }, () => {});
  await page.getByLabel('Transcribe a voice note').setInputFiles(process.env.VOICE_WAV!);
  const card = page.getByTestId('transcript');
  await expect(card).toBeVisible({ timeout: 580_000 });
  console.log('total s:', (Date.now() - t0) / 1000, 'recognition only s:', tListen ? (Date.now() - tListen) / 1000 : '?', 'text:', await card.getByRole('textbox').inputValue());
  console.log('non-GET or off-origin requests:', [...new Set(sent)]);
  await expect(card).toContainText('Transcribed — verify wording');
  expect(sent.filter((s) => !s.startsWith('GET '))).toEqual([]);
  expect([...new Set(sent)].every((s) => /^GET (huggingface\.co|[a-z0-9.-]*\.(hf\.co|huggingface\.co|xethub\.hf\.co))$/u.test(s))).toBe(true);
});
