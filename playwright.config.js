import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  // Live specs mutate global instance state (theme/dark mode) — never parallelize.
  workers: 1,
  globalSetup: './tests/global-setup.ts',
  use: {
    baseURL: 'http://localhost:8787',
    screenshot: 'only-on-failure',
    // Authenticated CiviCRM session from global-setup (harmless for mockup tests)
    storageState: 'tests/.auth/admin.json',
  },
  webServer: {
    command: 'python3 -m http.server 8787 --directory mockups',
    port: 8787,
    reuseExistingServer: true,
  },
});
