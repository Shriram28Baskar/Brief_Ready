import { expect, test } from '@playwright/test';

// Voice-note intake (Round 3 improvement 1). The speech worker is replaced by a stub that answers
// like the real one, so CI never downloads the model; voice-real.spec.ts runs the real model.
// Checks: the transcript goes through the same "verify wording" gate, cancel works, no audio is sent.

function wav(seconds = 0.5, rate = 8000): Buffer {
  const n = Math.round(seconds * rate);
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 8000), 44 + i * 2);
  return b;
}

const STUB = (text: string, hold: boolean) => `(() => {
  const Real = window.Worker;
  window.__speech = { runs: [] };
  window.Worker = class extends EventTarget {
    constructor(url, opts) {
      // Dev names the worker after its file; production builds name it turbopack-worker-<hash>.js.
      // The speech worker is the app's only bundled worker (OCR loads /ocr/worker.min.js).
      if (!/speech-worker|turbopack-worker/.test(String(url))) return new Real(url, opts);
      super();
      this.onmessage = null; this.onerror = null;
    }
    postMessage(m) {
      window.__speech.runs.push({ language: m.language, samples: m.audio.length });
      const send = (d) => setTimeout(() => this.onmessage && this.onmessage({ data: d }), 50);
      send({ type: 'progress', phase: 'download', progress: 0.5 });
      if (${hold}) return;
      send({ type: 'progress', phase: 'transcribe', progress: null });
      setTimeout(() => this.onmessage && this.onmessage({ data: { type: 'done', text: ${JSON.stringify(text)} } }), 150);
    }
    terminate() { window.__speech.terminated = true; }
  };
})();`;

test('voice note: heard on this device at 16 kHz, tagged, gated, then analysed', async ({ page }) => {
  await page.addInitScript(STUB('Hi, I need a logo for my bakery. My budget is 8000 rupees.', false));
  const posts: string[] = [];
  page.on('request', (r) => { if (r.method() !== 'GET') posts.push(r.url()); });
  await page.goto('/');
  await page.getByLabel('Spoken in').selectOption('hindi');
  await page.getByLabel('Transcribe a voice note').setInputFiles({ name: 'note.wav', mimeType: 'audio/wav', buffer: wav(0.5) });
  const card = page.getByTestId('transcript');
  await expect(card).toContainText('Voice note');
  await expect(card).toContainText('Transcribed — verify wording');
  await expect(card.getByRole('textbox')).toHaveValue('Hi, I need a logo for my bakery. My budget is 8000 rupees.');
  const runs = await page.evaluate(() => (window as unknown as { __speech: { runs: { language: string; samples: number }[] } }).__speech.runs);
  expect(runs).toEqual([{ language: 'hindi', samples: 8000 }]); // 0.5 s resampled to 16 kHz mono

  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByTestId('analyse-blocked')).toBeVisible();
  await card.getByRole('checkbox', { name: 'I checked the wording' }).check();
  await card.getByRole('button', { name: 'Add to request' }).click();
  await expect(page.getByRole('textbox', { name: 'Client’s request' })).toHaveValue(
    '--- Transcribed — verify wording (voice note) ---\nHi, I need a logo for my bakery. My budget is 8000 rupees.\n--- End of transcription ---',
  );
  await expect(card).toHaveCount(0);
  await page.getByRole('button', { name: 'Analyse' }).click();
  const budget = page.getByRole('article', { name: /Budget/u }).first();
  await expect(budget).toContainText('8000');
  // Provenance survives into Review: the note says it came from a voice note.
  await expect(budget.getByTestId('transcribed-tag')).toHaveText('Transcribed — verify wording · voice note');
  expect(posts.every((u) => u.endsWith('/api/analyze'))).toBe(true);
});

test('voice note: cancel stops the recogniser and adds nothing; non-audio is refused', async ({ page }) => {
  await page.addInitScript(STUB('never', true));
  await page.goto('/');
  await page.getByLabel('Transcribe a voice note').setInputFiles({ name: 'note.wav', mimeType: 'audio/wav', buffer: wav(0.5) });
  await expect(page.getByTestId('transcribe-progress')).toContainText('Downloading the speech model (about 80 MB, once)');
  await page.getByRole('button', { name: /Cancel/u }).click();
  await expect(page.getByTestId('transcribe-progress')).toHaveCount(0);
  await expect(page.getByTestId('transcript')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __speech: { terminated?: boolean } }).__speech.terminated)).toBe(true);

  await page.getByLabel('Transcribe a voice note').setInputFiles({ name: 'notes.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await expect(page.getByRole('alert').filter({ hasText: 'notes.pdf is not a voice note or audio file.' })).toBeVisible();
});

test('the app is cross-origin isolated, so voice transcription can use threads', async ({ page }) => {
  await page.goto('/');
  expect(await page.evaluate(() => self.crossOriginIsolated)).toBe(true);
});
