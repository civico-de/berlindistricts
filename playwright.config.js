import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  // Live specs mutate global instance state (theme/dark mode) — never parallelize.
  workers: 1,
  globalSetup: './tests/global-setup.ts',
  // Without the html reporter there is no playwright-report/ at all, so an
  // upload step would archive a directory that never existed.
  reporter: process.env.CI ? 'html' : 'list',
  use: {
    baseURL: 'http://localhost:8787',
    // retain-on-failure, not on-first-retry: the latter records nothing for the
    // FIRST failure, so a run without retries produces no trace at all — and a
    // flaky test that passes on retry leaves a trace nobody reads. What is
    // wanted is a trace for every attempt that actually failed.
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    // Authenticated CiviCRM session from global-setup (harmless for mockup tests)
    storageState: 'tests/.auth/admin.json',
  },
  webServer: {
    command: 'python3 -m http.server 8787 --directory mockups',
    port: 8787,
    reuseExistingServer: true,
  },
});
