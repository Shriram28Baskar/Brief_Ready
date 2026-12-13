import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Workstream J (Round 3 execution plan §3; docs/plans/ROUND3_EXECUTION.md at the tag round3-working-docs): every way a judge might try to break the app,
// kept as a permanent test. Replay mode: no Gemini quota is spent.
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];
const KEY = 'briefready:last-session';
const REPLY_D = '5 pages, I will send the content, need it by 20 Dec, budget ₹25,000';
test.describe.configure({ timeout: 90_000 });

async function sampleA(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Vague website' }).click();
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
}

const savedKeys = (page: Page) => page.evaluate((k) => localStorage.getItem(k), KEY);

test.describe('refresh: work saved on this device (I3.d)', () => {
  test('reload after an edit and a reply → Resume brings back the same ledger, edit and reply', async ({ page }) => {
    await sampleA(page);
    await page.getByRole('article', { name: 'Style: modern' }).getByRole('button', { name: 'Dismiss' }).click();
    await page.getByRole('tab', { name: 'Reply' }).click();
    await page.getByRole('textbox', { name: /Client’s reply/ }).fill(REPLY_D);
    await page.getByRole('button', { name: 'Update' }).click();
    const counts = page.getByTestId('counts');
    await expect(counts).toHaveText('5 Confirmed · 0 Unclear · 5 Missing');
    await expect.poll(() => savedKeys(page)).toContain('reply-1');

    await page.reload();
    const card = page.getByTestId('resume-card');
    await expect(card.getByRole('heading', { name: 'Resume your last request' })).toBeVisible();
    await expect(card).toContainText('Saved on this device just now.');
    const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(axe.violations).toEqual([]);

    await card.getByRole('button', { name: 'Resume' }).click();
    await expect(counts).toHaveText('5 Confirmed · 0 Unclear · 5 Missing');
    await expect(page.getByTestId('announcer')).toHaveText('Resumed the request saved on this device.');
    await page.getByRole('tab', { name: 'Reply' }).click();
    await expect(page.getByTestId('changes-reply-1')).toBeVisible();
  });

  test('a reload within the save delay still keeps the latest change (saved when the page is hidden)', async ({ page }) => {
    await sampleA(page);
    await page.getByRole('article', { name: 'Style: modern' }).getByRole('button', { name: 'Dismiss' }).click();
    await page.reload();
    await page.getByTestId('resume-card').getByRole('button', { name: 'Resume' }).click();
    await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 1 Unclear · 8 Missing');
  });

  test('Delete saved work removes it; switching saving off stores nothing', async ({ page }) => {
    await sampleA(page);
    await expect.poll(() => savedKeys(page)).not.toBeNull();
    await page.reload();
    await page.getByTestId('resume-card').getByRole('button', { name: 'Delete saved work' }).click();
    await expect(page.getByTestId('resume-card')).toHaveCount(0);
    expect(await savedKeys(page)).toBeNull();

    await page.getByText('About your data').click();
    await page.getByRole('checkbox', { name: 'Save my work on this device' }).uncheck();
    await page.getByRole('button', { name: 'Vague website' }).click();
    await expect(page.getByTestId('counts')).toBeVisible();
    await page.waitForTimeout(800);
    expect(await savedKeys(page)).toBeNull();
    await page.reload();
    await expect(page.getByTestId('resume-card')).toHaveCount(0);
    await page.getByText('About your data').click();
    await expect(page.getByRole('checkbox', { name: 'Save my work on this device' })).not.toBeChecked();
  });

  test('corrupt saved data → a one-line notice, and the paste screen still works', async ({ page }) => {
    await page.addInitScript((k) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem(k, '{broken'); sessionStorage.setItem('seeded', '1'); } }, KEY);
    await page.goto('/');
    await expect(page.getByTestId('save-notice')).toHaveText('Saved work on this device could not be read, so it was deleted.');
    await page.getByRole('button', { name: 'Vague website' }).click();
    await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
  });

  test('storage blocked (private mode) → a one-line notice, and analysis still works', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError'); } });
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Vague website' }).click();
    await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
    await expect(page.getByTestId('save-notice')).toContainText('won’t let BriefReady save');
  });

  test('two tabs: the tab that falls behind says so', async ({ page, context }) => {
    await sampleA(page);
    const other = await context.newPage();
    await other.goto('/');
    await other.getByRole('button', { name: 'Vague website' }).click();
    await expect(other.getByTestId('counts')).toBeVisible();
    await other.getByRole('article', { name: 'Style: modern' }).getByRole('button', { name: 'Dismiss' }).click();
    await expect(page.getByTestId('save-notice')).toHaveText('Another tab saved newer work on this device. Changes you make here will replace it.');
  });
});

test.describe('network and AI: honest retry, no late answers (I3.f, J)', () => {
  test('our rate limit → rules-only result with "Retry with AI" that waits out retry-after, then the AI result', async ({ page }) => {
    let calls = 0;
    await page.route('**/api/analyze', async (route) => {
      calls += 1;
      if (calls === 1) {
        await route.fulfill({ status: 429, headers: { 'retry-after': '2', 'content-type': 'application/json' }, body: JSON.stringify({ error: 'rate_limited', message: 'x' }) });
      } else await route.continue();
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Vague website' }).click();
    await expect(page.getByTestId('counts')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Notices' })).toContainText('Too many analyses just now');
    const retry = page.getByRole('button', { name: 'Retry with AI' });
    await expect(retry).toBeDisabled();
    await expect(page.getByText(/Available in \d s/u)).toBeVisible();
    await expect(page.getByTestId('engine-badge')).toContainText('in your browser');
    const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(axe.violations).toEqual([]);

    await expect(retry).toBeEnabled({ timeout: 5_000 });
    await retry.click();
    await expect(page.getByTestId('engine-badge')).toHaveText(/Sample · recorded AI$/u);
    await expect(page.getByRole('button', { name: 'Retry with AI' })).toHaveCount(0);
    expect(calls).toBe(2);
  });

  test('a free-tier "busy" answer from the server offers Retry with AI', async ({ page }) => {
    let calls = 0;
    await page.route('**/api/analyze', async (route) => {
      calls += 1;
      const res = await route.fetch();
      const body = await res.json();
      if (calls === 1) {
        body.engine = 'rules-only';
        body.aiFallback = { reason: 'busy', retryAfterS: 1 };
        body.notices = ['The AI is busy right now (free tier). This result used rules only.', ...body.notices];
      }
      await route.fulfill({ response: res, json: body });
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Vague website' }).click();
    await expect(page.getByRole('list', { name: 'Notices' })).toContainText('The AI is busy right now (free tier). This result used rules only.');
    await page.getByRole('button', { name: 'Retry with AI' }).click({ timeout: 5_000 });
    await expect(page.getByRole('list', { name: 'Notices' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Retry with AI' })).toHaveCount(0);
  });

  test('Start over while a retry is in flight: the late answer is ignored', async ({ page }) => {
    let calls = 0;
    await page.route('**/api/analyze', async (route) => {
      calls += 1;
      if (calls === 1) await route.fulfill({ status: 500, body: 'oops' });
      else {
        await new Promise((r) => setTimeout(r, 2_500));
        await route.continue().catch(() => undefined); // the browser may have cancelled it
      }
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Vague website' }).click();
    await page.getByRole('button', { name: 'Retry with AI' }).click();
    await page.getByRole('button', { name: 'Start over' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mark up a client’s request before you quote.');
    await page.waitForTimeout(3_500);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mark up a client’s request before you quote.');
    await expect(page.getByTestId('counts')).toHaveCount(0);
  });

  test('a second request while the first is still loading: only the second is shown', async ({ page }) => {
    let calls = 0;
    await page.route('**/api/analyze', async (route) => {
      calls += 1;
      if (calls === 1) await new Promise((r) => setTimeout(r, 2_500));
      await route.continue().catch(() => undefined);
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Vague website' }).click();
    // The sample list is disabled while busy; a new paste + Enter on Analyse is the other way in.
    await page.getByLabel('Client’s request').fill('ek simple site chahiye, jaldi');
    await page.evaluate(() => (document.querySelector('form') as HTMLFormElement).requestSubmit());
    await expect(page.getByRole('heading', { level: 1 })).toContainText('request');
    await page.waitForTimeout(3_000);
    const original = page.locator('#panel-original');
    await expect(original).toContainText('chahiye, jaldi');
    await expect(original).not.toContainText('Build a modern website');
  });
});

test.describe('same action twice (J)', () => {
  test('the same reply twice: one request, nothing changes, and it says so', async ({ page }) => {
    const posts: string[] = [];
    page.on('request', (r) => { if (r.url().endsWith('/api/analyze') && r.method() === 'POST') posts.push(r.postData() ?? ''); });
    await sampleA(page);
    await page.getByRole('tab', { name: 'Reply' }).click();
    const box = page.getByRole('textbox', { name: /Client’s reply/ });
    await box.fill(REPLY_D);
    await page.getByRole('button', { name: 'Update' }).dblclick();
    await expect(page.getByTestId('changes-reply-1')).toBeVisible();
    await expect(page.getByTestId('counts')).toHaveText('5 Confirmed · 1 Unclear · 5 Missing');
    await box.fill(`  ${REPLY_D}\n`);
    await page.getByRole('button', { name: 'Update' }).click();
    await expect(page.locator('#panel-reply').getByText('No new information in this reply — it is the same as Reply 1.')).toBeVisible();
    await expect(page.getByTestId('announcer')).toHaveText('No new information in this reply — it is the same as Reply 1.');
    await expect(page.getByTestId('changes-reply-2')).toHaveCount(0);
    await expect(page.getByTestId('counts')).toHaveText('5 Confirmed · 1 Unclear · 5 Missing');
    expect(posts).toHaveLength(2);
  });
});
