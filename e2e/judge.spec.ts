import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Workstream J (plans/ROUND3_EXECUTION.md §3): every way a judge might try to break the app,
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
