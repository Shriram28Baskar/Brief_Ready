import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const isMobile = (name: string) => name === 'mobile';

async function openOriginal(page: Page, mobile: boolean) {
  if (mobile) await page.getByRole('tab', { name: 'Original' }).click();
}

test.describe('flow 1 — sample → review → click-to-source both ways', () => {
  test('sample A gives 1 Confirmed · 2 Unclear · 8 Missing and links text and items', async ({ page }, info) => {
    const mobile = isMobile(info.project.name);
    await page.goto('/');
    await page.getByRole('button', { name: 'Vague website' }).click();

    await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
    await expect(page.getByRole('status')).toHaveText('Analysis complete: 1 confirmed, 2 unclear, 8 missing.');
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();

    // text → item
    await openOriginal(page, mobile);
    await page.locator('mark').getByRole('button', { name: 'modern' }).click();
    const styleCard = page.getByRole('article', { name: 'Style: modern' });
    await expect(styleCard).toBeVisible();
    await expect(styleCard).toBeFocused();
    await expect(styleCard).toContainText('Unclear');

    // item → text
    await page.getByRole('article', { name: 'Deadline: quickly' }).getByRole('button', { name: /Show in text/u }).click();
    const quickly = page.locator('mark').getByRole('button', { name: 'quickly' });
    await expect(quickly).toBeVisible();
    await expect(quickly).toBeFocused();
  });

  test('chat sample: only the client confirms; the freelancer price is not used', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'WhatsApp chat' }).click();
    await expect(page.getByRole('article', { name: 'Budget: 20k' })).toContainText('Unclear');
    await expect(page.getByRole('article', { name: /15k/u })).toHaveCount(0);
  });
});

test('flow 4 — Simulate AI down gives a rules-only result from the browser', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('switch', { name: 'Simulate AI down' }).check();
  await page.getByLabel('Client’s request').fill('Need a website with 5 pages by 20 Dec 2026, budget ₹30,000.');
  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByTestId('engine-badge')).toContainText('Rules only · in your browser');
  await expect(page.getByText('Simulate AI down', { exact: false }).first()).toBeVisible();
  await expect(page.getByRole('list', { name: 'Notices' })).toContainText('rules-only results from your browser');
  await expect(page.getByRole('article', { name: 'Pages: 5 pages' })).toContainText('Confirmed');
});

test('?engine=rules switches AI off from the URL', async ({ page }) => {
  await page.goto('/?engine=rules');
  await expect(page.getByRole('switch', { name: 'Simulate AI down' })).toBeChecked();
});

test.describe('flow 5 — empty and too-long input', () => {
  test('empty input shows an inline message and makes no request', async ({ page }) => {
    let calls = 0;
    await page.route('**/api/analyze', (r) => {
      calls++;
      return r.continue();
    });
    await page.goto('/');
    await page.getByRole('button', { name: 'Analyse' }).click();
    await expect(page.getByText('Paste the client’s request first.')).toBeVisible();
    await expect(page.getByLabel('Client’s request')).toBeFocused();
    expect(calls).toBe(0);
  });

  test('over-long input offers a trim button', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Client’s request').fill('Need a website. '.repeat(400));
    await page.getByRole('button', { name: 'Analyse' }).click();
    await page.getByRole('button', { name: 'Trim to 6,000 characters' }).click();
    await expect(page.getByText('6,000 / 6,000 characters')).toBeVisible();
    // The button goes away once the text fits; focus must not fall back to <body>.
    await expect(page.getByLabel('Client’s request')).toBeFocused();
  });
});

test('masking: the server only ever receives masked text', async ({ page }) => {
  let sent = '';
  await page.route('**/api/analyze', (r) => {
    sent = r.request().postData() ?? '';
    return r.continue();
  });
  await page.goto('/');
  await page.getByLabel('Client’s request').fill('Call me on 9876543210 or priya@example.com. Need 5 pages.');
  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByTestId('counts')).toBeVisible();
  expect(sent).toContain('[PHONE_1]');
  expect(sent).toContain('[EMAIL_1]');
  expect(sent).not.toContain('9876543210');
  expect(sent).not.toContain('priya@example.com');
  // ...while the user still sees their original text.
  await expect(page.getByText('9876543210', { exact: false }).first()).toBeAttached();
});

test('server failure falls back to rules-only in the browser (never a blank screen)', async ({ page }) => {
  await page.route('**/api/analyze', (r) => r.fulfill({ status: 500, body: 'boom' }));
  await page.goto('/');
  await page.getByRole('button', { name: 'Vague website' }).click();
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
  await expect(page.getByRole('list', { name: 'Notices' })).toContainText('could not be reached');
});

test('flow 6 — keyboard only: sample, review, highlight → item', async ({ page }, info) => {
  test.skip(isMobile(info.project.name), 'keyboard flow is checked on desktop');
  await page.goto('/');
  // Tab to the first sample and press Enter.
  const sample = page.getByRole('button', { name: 'Vague website' });
  for (let i = 0; i < 20 && !(await sample.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(sample).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  const modern = page.locator('mark').getByRole('button', { name: 'modern' });
  for (let i = 0; i < 10 && !(await modern.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
  await expect(modern).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('article', { name: 'Style: modern' })).toBeFocused();
});

test('flow 7 — axe on Review has no violations', async ({ page }, info) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'WhatsApp chat' }).click();
  await expect(page.getByTestId('counts')).toBeVisible();
  await openOriginal(page, isMobile(info.project.name));
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
});

test('flow 8 — mobile tabs switch with arrow keys', async ({ page }, info) => {
  test.skip(!isMobile(info.project.name), 'mobile only');
  await page.goto('/');
  await page.getByRole('button', { name: 'Vague website' }).click();
  const review = page.getByRole('tab', { name: 'Review' });
  await expect(review).toHaveAttribute('aria-selected', 'true');
  await review.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('tab', { name: 'Original' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Client’s request' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Deliverable: Website' })).toBeHidden();
});

test('a pasted WhatsApp chat switches chat mode on: the freelancer price and the timestamps confirm nothing', async ({ page }, info) => {
  const mobile = isMobile(info.project.name);
  await page.goto('/');
  await page.getByLabel('Client’s request').fill(
    [
      '[05/12/26, 11:02:10] Nisha: Hi, need a website for my boutique, 4 pages',
      '[05/12/26, 11:03:45] Karan: Sure, I can do it for ₹30,000 in 2 weeks',
      '[05/12/26, 11:05:02] Nisha: ok, photos I will send',
    ].join('\n'),
  );
  await expect(page.getByRole('checkbox', { name: /This is a chat log/ })).toBeChecked();
  await expect(page.getByText(/only Nisha’s lines can confirm anything/)).toBeVisible();
  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByTestId('counts')).toBeVisible();
  if (mobile) await page.getByRole('tab', { name: 'Review' }).click();
  await expect(page.getByRole('article', { name: 'Pages: 4 pages' })).toBeVisible();
  await expect(page.getByRole('article', { name: /Budget: ₹30,000/ })).toHaveCount(0);
  await expect(page.getByRole('article', { name: /Deadline: 05\/12\/26/ })).toHaveCount(0);
});

test('mobile: all five tabs fit at 390 px, so Reply is visible without scrolling the bar', async ({ page }, info) => {
  test.skip(!isMobile(info.project.name), 'mobile only');
  await page.goto('/');
  await page.getByRole('button', { name: 'Vague website' }).click();
  const tablist = page.getByRole('tablist', { name: 'Review sections' });
  await expect(page.getByRole('tab', { name: 'Reply' })).toBeVisible();
  const overflow = await tablist.evaluate((el) => {
    const reply = [...el.querySelectorAll('[role=tab]')].find((t) => t.textContent === 'Reply');
    return { scroll: el.scrollWidth - el.clientWidth, replyRight: reply!.getBoundingClientRect().right, barRight: el.getBoundingClientRect().right };
  });
  expect(overflow.scroll).toBeLessThanOrEqual(0);
  expect(overflow.replyRight).toBeLessThanOrEqual(overflow.barRight);
});

test('axe on Review in dark mode (colour tokens keep AA contrast)', async ({ page }, info) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await page.getByRole('button', { name: 'Vague website' }).click();
  await expect(page.getByTestId('counts')).toBeVisible();
  await openOriginal(page, isMobile(info.project.name));
  await page.locator('mark').getByRole('button', { name: 'modern' }).click();
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
});

test('How checked opens a per-note trace of the checks (spec S6)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Vague website' }).click();
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
  const card = page.getByRole('article', { name: 'Style: modern' });
  const toggle = card.getByRole('button', { name: 'How checked' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  const trace = card.getByRole('list');
  await expect(trace).toContainText('Speaker: client — set by code from the text, never by the AI');
  await expect(trace).toContainText('Context check: Vague word: “modern”');
  await expect(trace).toContainText('Status: Unclear');
  const results = await new AxeBuilder({ page }).include('#' + (await card.getAttribute('id'))).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
  await toggle.click();
  await expect(trace).toBeHidden();
});

test('text typed before the page finishes loading is kept (slow hydration)', async ({ page }) => {
  // Hold the app's scripts back, and put text in the box with no input event React could see —
  // what WebKit does when the user types or pastes before hydration.
  let release!: () => void;
  const held = new Promise<void>((res) => (release = res));
  await page.route('**/_next/static/**', async (r) => {
    await held;
    await r.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  await page.locator('textarea').waitFor(); // server-rendered, before any script runs
  const text = 'Need a website with 5 pages by 20 Dec.';
  await page.locator('textarea').evaluate((el, t) => ((el as HTMLTextAreaElement).value = t), text);
  release();
  await expect(page.getByText(`${text.length} / 6,000 characters`)).toBeVisible();
  await page.getByRole('button', { name: 'Analyse' }).click();
  await expect(page.getByTestId('counts')).toHaveText('3 Confirmed · 0 Unclear · 8 Missing');
});

test('Review headline says how many points are confirmed, and "Next" leads to the questions', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Vague website' }).click();
  await expect(page.getByTestId('progress')).toHaveText('1 of 11 points confirmed in the client’s words');
  await page.getByRole('button', { name: /Next: choose questions/ }).click();
  const tab = page.getByRole('tab', { name: 'Questions' });
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  await expect(tab).toBeFocused();
});

test('sample cards carry a kind tag', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: /Hinglish.*Mixed language/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Injection attempt.*Trust test/ })).toBeVisible();
});

test('status filters show only the chosen status, and clicking a highlight clears the filter', async ({ page }, info) => {
  const mobile = isMobile(info.project.name);
  await page.goto('/');
  await page.getByRole('button', { name: 'Vague website' }).click();
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');

  const filters = page.getByRole('group', { name: 'Filter notes by status' });
  await filters.getByRole('button', { name: 'Confirmed (1)' }).click();
  await expect(page.getByRole('article', { name: 'Deliverable: Website' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Style: modern' })).toHaveCount(0);
  await expect(page.getByRole('article', { name: 'Budget: To be confirmed' })).toHaveCount(0);

  await filters.getByRole('button', { name: 'Unclear (2)' }).click();
  await expect(page.getByRole('article', { name: 'Style: modern' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Deliverable: Website' })).toHaveCount(0);

  await filters.getByRole('button', { name: 'Missing (8)' }).click();
  await expect(page.getByRole('article', { name: 'Budget: To be confirmed' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Style: modern' })).toHaveCount(0);

  // Jumping from a highlight in the request clears the filter so the target note is visible and focused.
  await openOriginal(page, mobile);
  await page.locator('mark').getByRole('button', { name: 'modern' }).click();
  await expect(filters.getByRole('button', { name: 'All (11)' })).toHaveAttribute('aria-pressed', 'true');
  const styleCard = page.getByRole('article', { name: 'Style: modern' });
  await expect(styleCard).toBeVisible();
  await expect(styleCard).toBeFocused();
});
