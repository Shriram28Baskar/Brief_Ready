import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

// e2e runs in replay mode so it never spends Gemini quota (spec §10.2).
export default defineConfig({
  testDir: './e2e',
  // Compiles every route once before the tests start (see e2e/global-setup.ts).
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: true,
  // More workers overload `next dev` on a laptop: with the default count, 14 tests timed out
  // waiting for route compiles (2026-12-06); with 2, all passed. Override with --workers.
  workers: 2,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  // Analyses run against a dev server that compiles routes on first hit, with parallel workers; 5 s is too tight.
  expect: { timeout: 15_000 },
  use: { baseURL, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `pnpm dev --port ${PORT}`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        // Every e2e test comes from one IP; judge.spec.ts tests the 429 path with a mocked route.
        env: { AI_MODE: 'replay', E2E_ANALYZE_LIMIT: '1000' },
        timeout: 120_000,
      },
});
