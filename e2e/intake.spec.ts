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
