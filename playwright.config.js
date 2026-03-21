import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  use: {
    baseURL: 'http://localhost:8787',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'python3 -m http.server 8787 --directory mockups',
    port: 8787,
    reuseExistingServer: true,
  },
});
