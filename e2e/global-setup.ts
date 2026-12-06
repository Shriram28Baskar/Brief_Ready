/**
 * Warms the dev server before any test runs. `next dev` compiles each route and its client
 * chunks on first request; with parallel workers, the first analyses could wait on that compile
 * past the 15 s expect timeout and fail at random. One real sample run in a browser compiles the
 * page, the client bundle, /api/analyze (with its replay fixtures) and /evidence up front.
 */
import { chromium, type FullConfig } from '@playwright/test';

export default async function globalSetup(config: FullConfig): Promise<void> {
  const baseURL = config.projects[0]?.use.baseURL;
  if (!baseURL) throw new Error('e2e warm-up: no baseURL configured');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ baseURL });
    page.setDefaultTimeout(180_000);
    await page.goto('/');
    await page.getByRole('button', { name: 'Vague website' }).click();
    await page.getByTestId('counts').waitFor();
    await page.goto('/evidence');
    await page.getByRole('heading', { level: 1 }).waitFor();
  } finally {
    await browser.close();
  }
}
