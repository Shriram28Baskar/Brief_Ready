import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('paste screen loads with no axe violations', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('before you quote');
  await expect(page.getByLabel('Client’s request')).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
});
