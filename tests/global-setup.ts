/**
 * Log in once and persist the session as storageState. Without a Docker
 * instance (mockup-only runs) an empty state keeps the config's reference valid.
 */

import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'fs';
import { dirname } from 'path';
import { login, STORAGE_STATE } from '../scripts/lib/civi';
import { errorSummary } from '../scripts/lib/errors';

export default async function globalSetup(): Promise<void> {
  mkdirSync(dirname(STORAGE_STATE), { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await login(page);
    await page.context().storageState({ path: STORAGE_STATE });
    console.log('global-setup: authenticated session saved');
  } catch (e) {
    writeFileSync(STORAGE_STATE, JSON.stringify({ cookies: [], origins: [] }));
    console.warn(
      `global-setup: no authenticated session (${errorSummary(e)}) — empty auth state written`,
    );
  } finally {
    await browser.close();
  }
}
