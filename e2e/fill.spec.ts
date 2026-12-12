import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Round 3 improvement 2 (Round 2 PDF §12): the stateless client clarification link. The questions
// travel after the # (never sent to a server); the client's answers come back as text the freelancer
// pastes in the Reply tab. Target: 0 bytes stored server-side.
const WCAG = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];
test.use({ permissions: ['clipboard-read', 'clipboard-write'] });
test.describe.configure({ timeout: 90_000 });

const clipboard = async (page: Page) => (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/gu, '\n');

test('client link: open on another device, answer, paste the reply back → fields confirmed, nothing sent to a server', async ({ page, context }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /^Vague website/ }).click();
  await expect(page.getByTestId('counts')).toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
  await page.getByRole('tab', { name: 'Questions' }).click();
  await page.getByTestId('client-link').getByRole('button', { name: 'Copy client link' }).click();
  const url = await clipboard(page);
  expect(url).toMatch(/\/fill#1[zj][A-Za-z0-9_-]+$/u);

  // The client's phone: a separate page. Record every request it makes.
  const client = await context.newPage();
  const seen: { url: string; method: string; body: string }[] = [];
  client.on('request', (r) => seen.push({ url: r.url(), method: r.method(), body: r.postData() ?? '' }));
  await client.goto(url);
  await expect(client.getByRole('heading', { name: 'A few questions about your project' })).toBeVisible();
  await expect(client.getByTestId('fill-confirmed')).toContainText('Deliverable: Website');
  expect((await new AxeBuilder({ page: client }).withTags(WCAG).analyze()).violations).toEqual([]);

  const answer = async (name: RegExp, text: string) => {
    const box = client.getByRole('textbox', { name });
    if (await box.count()) await box.fill(text);
  };
  await answer(/budget/iu, 'I can pay ₹25,000');
  await answer(/pages/iu, '5 pages');
  await answer(/(by when|deadline|live)/iu, 'by 20/12/2026');
  await client.getByRole('button', { name: 'Copy reply' }).click();
  const reply = await clipboard(client);
  const [, answered, asked] = reply.split('\n')[0].match(/^BriefReady reply · ref [A-Z0-9]{6} · answered (\d) of (\d)$/u) ?? [];
  expect(Number(answered)).toBeGreaterThan(0);
  expect(reply).toContain('A');

  // Nothing the client typed, and nothing from the fragment, ever left the page.
  const fragment = url.split('#')[1];
  expect(seen.filter((r) => r.method !== 'GET')).toEqual([]);
  for (const r of seen) {
    expect(r.url).not.toContain(fragment.slice(2, 40));
    expect(r.url + r.body).not.toContain('25,000');
    expect(r.url + r.body).not.toContain('25%2C000');
  }

  // Back in the freelancer's app: paste it in Reply.
  await page.bringToFront();
  await page.getByRole('tab', { name: 'Reply' }).click();
  await page.getByRole('textbox', { name: /Client’s reply/ }).fill(reply);
  await page.getByRole('button', { name: 'Update' }).click();
  const changes = page.getByTestId('changes-reply-1');
  await expect(changes).toBeVisible();
  await expect(changes).toContainText(new RegExp(`your client answered ${answered} of ${asked} questions; \\d+ (is|are) now Confirmed`, 'u'));
  await expect(changes).toContainText('₹25,000');
  await expect(page.getByTestId('counts')).not.toHaveText('1 Confirmed · 2 Unclear · 8 Missing');
  // Our question text never became the client's words.
  await expect(page.getByRole('article', { name: /budget do you|How many|By when/iu })).toHaveCount(0);
});

test('a damaged link says so and shows no form', async ({ page }) => {
  await page.goto('/fill#1zNOT-A-REAL-LINK');
  await expect(page.getByTestId('fill-error')).toContainText('This link is incomplete or damaged');
  await expect(page.getByRole('textbox')).toHaveCount(0);
  await page.goto('/fill');
  await expect(page.getByTestId('fill-error')).toBeVisible();
});
