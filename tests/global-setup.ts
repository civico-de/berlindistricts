/**
 * Playwright global setup: log in once and persist the session as
 * storageState, so every test context starts authenticated instead of
 * paying an extra login-check navigation per test.
 *
 * Tolerates a missing Docker instance (mockup-only runs): writes an
 * empty state so the config's storageState reference stays valid.
 */

import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'fs';
import { dirname } from 'path';
import { login, STORAGE_STATE } from '../scripts/lib/civi';
import { errorSummary } from '../scripts/lib/errors';

export default async function globalSetup(): Promise<void> {
  mkdirSync(dirname(STORAGE_STATE), { recursive: true });
  try {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await login(page);
    await page.context().storageState({ path: STORAGE_STATE });
    await browser.close();
    console.log('global-setup: authenticated session saved');
  } catch (e) {
    writeFileSync(STORAGE_STATE, JSON.stringify({ cookies: [], origins: [] }));
    console.warn(`global-setup: no live instance (${errorSummary(e)}) — empty auth state written`);
  }
}
