import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  // Live specs mutate global instance state (theme/dark mode) — never parallelize.
  // Not describe.configure({ mode: 'serial' }): it skips every later test after one failure.
  workers: 1,
  globalSetup: './tests/global-setup.ts',
  // Without the html reporter there is no playwright-report/ at all, so an
  // upload step would archive a directory that never existed.
  reporter: process.env.CI ? 'html' : 'list',
  use: {
    baseURL: 'http://localhost:8787',
    // Not on-first-retry: that records nothing for the first failure, so a run
    // without retries would produce no trace at all.
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'retain-on-failure',
    // Authenticated CiviCRM session from global-setup (harmless for mockup tests)
    storageState: process.env.BERLIN_CAPTURE_AUTH ?? 'tests/.auth/admin.json',
  },
  webServer: {
    command: 'python3 -m http.server 8787 --directory mockups',
    port: 8787,
    reuseExistingServer: true,
  },
});
