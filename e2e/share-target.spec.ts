import { expect, test } from '@playwright/test';

// I3.c (plans/ROUND3_EXECUTION.md §2): Android "Share to BriefReady". Android shows the share sheet
// entry only for the installed app, which Playwright cannot do; this checks the parts it can: the
// manifest, and that public/sw.js answers the share POST on the device so the text never reaches
// the server. Chromium only (the e2e projects are both Chromium).
const MARKER = 'Need a landing page, budget 12k — shared-marker-7Q';

test('the manifest makes the app installable and declares a POST share target', async ({ request }) => {
  const m = await (await request.get('/manifest.webmanifest')).json();
  expect(m).toMatchObject({ name: 'BriefReady', start_url: '/', display: 'standalone' });
  expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(['192x192', '512x512']);
  for (const i of m.icons) expect((await request.get(i.src)).status()).toBe(200);
  expect(m.share_target).toMatchObject({ action: '/share-target', method: 'POST', enctype: 'multipart/form-data' });
});

test('a share is answered on the device: the text opens in the paste box and is never sent', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);

  const leaks: string[] = [];
  page.on('request', (r) => {
    if ((r.postData() ?? '').includes('shared-marker-7Q') || r.url().includes('shared-marker')) leaks.push(r.url());
  });
  const shareResponse = page.waitForResponse((r) => r.url().endsWith('/share-target'));
  // What Android does on a share: a multipart POST navigation to the share_target action.
  await page.evaluate((text) => {
    const form = Object.assign(document.createElement('form'), { method: 'POST', action: '/share-target', enctype: 'multipart/form-data' });
    form.append(Object.assign(document.createElement('input'), { name: 'text', value: text }));
    document.body.append(form);
    form.submit();
  }, MARKER);
  const res = await shareResponse;
  expect(res.fromServiceWorker()).toBe(true);
  await expect(page.getByTestId('chat-notice')).toHaveText('Opened what you shared. Nothing has been sent yet — check it, then press Analyse.');
  await expect(page.getByRole('textbox', { name: 'Client’s request' })).toHaveValue(MARKER);
  await expect(page).toHaveURL(/\/$/u);
  // Only the page's own POST (answered by the worker) carried the text; nothing went to the network.
  expect(leaks.filter((u) => !u.endsWith('/share-target'))).toEqual([]);
  expect(await page.evaluate(async () => (await caches.open('briefready-share')).keys().then((k) => k.length))).toBe(0);
});

test('without the worker, the server answers the share without reading it and asks to paste', async ({ page, request }) => {
  const res = await request.post('/share-target', { multipart: { text: MARKER }, maxRedirects: 0 });
  expect(res.status()).toBe(303);
  expect(res.headers().location).toBe('/?shared=unavailable');
  await page.goto('/?shared=unavailable');
  await expect(page.getByTestId('chat-notice')).toHaveText('Sharing to BriefReady isn’t ready on this phone yet. Copy the text and paste it here instead.');
  await expect(page.getByRole('textbox', { name: 'Client’s request' })).toHaveValue('');
});

test('a form on another site posting to /share-target does not fill the paste box', async ({ page, baseURL }) => {
  test.skip(!baseURL?.includes('localhost'), 'needs a second local origin');
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  // 127.0.0.1 is another origin than localhost: the attacker's page.
  await page.goto(baseURL!.replace('localhost', '127.0.0.1') + '/evidence');
  await page.evaluate(({ target, text }) => {
    const form = Object.assign(document.createElement('form'), { method: 'POST', action: target, enctype: 'multipart/form-data' });
    form.append(Object.assign(document.createElement('input'), { name: 'text', value: text }));
    document.body.append(form);
    form.submit();
  }, { target: `${baseURL}/share-target`, text: MARKER });
  await expect(page.getByTestId('chat-notice')).toHaveText('The shared text could not be opened. Copy it and paste it here instead.');
  await expect(page.getByRole('textbox', { name: 'Client’s request' })).toHaveValue('');
});
