import type { Page } from '@playwright/test';
import { resolve } from 'node:path';
import { findRiverleaSource, STREAMS_DIR } from '../../checks/lib/paths';

export async function addFixtureStyles(
  page: Page,
  stream: string,
  mode: 'light' | 'dark',
  site?: string,
) {
  const dark = mode === 'dark';
  const file = dark ? '_dark.css' : '_variables.css';
  if (site) {
    const response = await page.request.get(
      new URL('core/ext/riverlea/core/css/' + file, site).href,
    );
    if (!response.ok() || !response.headers()['content-type']?.includes('text/css')) {
      throw new Error(
        `Could not load Riverlea ${file} from the test site (HTTP ${response.status()}).`,
      );
    }
    await page.addStyleTag({ content: await response.text() });
  } else {
    const riverlea = findRiverleaSource();
    if (!riverlea)
      throw new Error('Set RIVERLEA_SRC to a Riverlea checkout or run bun run sync:riverlea.');
    await page.addStyleTag({ path: resolve(riverlea, 'core/css', file) });
  }
  await page.addStyleTag({ path: resolve(STREAMS_DIR, stream, dark ? '_dark.css' : '_main.css') });
}
