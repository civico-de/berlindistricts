#!/usr/bin/env bun
/**
 * Extract HTML from key CiviCRM pages for local preview.
 *
 * Uses Playwright to navigate to a live CiviCRM instance (Docker),
 * captures the full page HTML, sanitizes dynamic content, and saves
 * structural snapshots that can be used for offline CSS development.
 *
 * Backend pages are captured logged in as admin; public pages
 * (frontend: true) are captured in a second, anonymous browser context
 * so the markup matches what visitors actually see.
 *
 * Prerequisites:
 *   - civikitchen Docker running (docker compose up -d)
 *   - berlinstreams extension installed
 *   - Riverlea extension enabled
 *   - optional fixtures installed: npm run fixtures
 *
 * Usage: npm run extract
 * Output: extracted/html/
 */

import { execSync } from 'child_process';
import { mkdirSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { chromium, type Page } from 'playwright';

const __dirname = dirname(fileURLToPath(import.meta.url));

const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';
const OUT_DIR = resolve(__dirname, '../extracted/html');
const CONTAINER = process.env.CONTAINER || 'civicrm-buildkit';

interface PageDef {
  name: string;
  path: string;
  /** Capture anonymously (public-facing page). */
  frontend?: boolean;
  /** Skip with a warning instead of failing when the page is missing. */
  optional?: boolean;
}

const PAGES: PageDef[] = [
  // Core pages
  { name: 'dashboard', path: '/civicrm/dashboard?reset=1' },
  { name: 'contact', path: '/civicrm/contact/view?reset=1&cid=1' },
  { name: 'search', path: '/civicrm/contact/search?reset=1' },
  { name: 'contributions', path: '/civicrm/contribute/search?reset=1' },
  { name: 'admin', path: '/civicrm/admin?reset=1' },
  { name: 'settings', path: '/civicrm/admin/setting/preferences/display?reset=1' },
  { name: 'new-contact', path: '/civicrm/contact/add?reset=1&ct=Individual' },
  // Additional pages for full component coverage
  { name: 'event-search', path: '/civicrm/event/search?reset=1' },
  { name: 'event-manage', path: '/civicrm/event/manage?reset=1' },
  { name: 'membership', path: '/civicrm/member/search?reset=1' },
  { name: 'cases', path: '/civicrm/case/search?reset=1' },
  { name: 'mailing', path: '/civicrm/mailing/browse?reset=1&scheduled=true' },
  { name: 'reports', path: '/civicrm/report/list?reset=1' },
  { name: 'api-explorer', path: '/civicrm/api4#/explorer/Contact/get' },
  { name: 'profiles', path: '/civicrm/admin/ufgroup?reset=1' },
  // SearchKit / FormBuilder (Angular SPAs — extracted after client render)
  { name: 'searchkit-admin', path: '/civicrm/admin/search' },
  { name: 'searchkit-create', path: '/civicrm/admin/search#/create/Contact' },
  { name: 'formbuilder', path: '/civicrm/admin/afform' },
  { name: 'afform-demo', path: '/civicrm/berlinstreams-demo', optional: true },
  // Component gallery (DressCode extension, if installed)
  { name: 'dresscode', path: '/civicrm/dresscode', optional: true },
  // Public-facing pages — captured anonymously
  { name: 'public-contribution', path: '/civicrm/contribute/transact?reset=1&id=1', frontend: true, optional: true },
  { name: 'public-event-info', path: '/civicrm/event/info?reset=1&id=1', frontend: true, optional: true },
  { name: 'public-event-register', path: '/civicrm/event/register?reset=1&id=1', frontend: true, optional: true },
  { name: 'public-profile', path: '/civicrm/profile/create?gid=1&reset=1', frontend: true, optional: true },
  { name: 'public-afform-demo', path: '/civicrm/berlinstreams-demo', frontend: true, optional: true },
];

function execDocker(cmd: string, timeout = 30000): string {
  try {
    return execSync(`docker exec ${CONTAINER} bash -c "${cmd}"`, { encoding: 'utf-8', timeout });
  } catch (e) {
    console.error(`Docker command failed: ${cmd}`, (e as Error).message);
    throw e;
  }
}

async function login(page: Page): Promise<void> {
  await page.goto(`${BASE_URL}/user/login`);
  let password: string;
  try {
    const output = execDocker('civibuild show site');
    const match = output.match(/ADMIN_PASS:\s*(.+)/);
    password = match ? match[1].trim() : 'admin';
  } catch {
    password = 'admin';
  }
  await page.fill('input[name="name"]', 'admin');
  await page.fill('input[name="pass"]', password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForLoadState('networkidle');
}

async function waitForCiviCRM(page: Page): Promise<void> {
  try {
    await page.waitForSelector('.crm-container, #crm-container, .crm-search-results, af-form, .af-form, #bootstrap-theme', { timeout: 15000 });
  } catch {
    // Some pages may not have standard container
  }
  await page.waitForTimeout(2000);
}

async function extractPage(page: Page, p: PageDef): Promise<boolean> {
  await page.goto(`${BASE_URL}${p.path}`);
  await waitForCiviCRM(page);

  const hasCrm = await page
    .locator('.crm-container, #crm-container, af-form, .af-form, #bootstrap-theme')
    .count();
  if (hasCrm === 0 && p.optional) {
    console.warn(`  ⏭  ${p.name}: no CiviCRM content found (fixture/extension missing?) — skipped`);
    return false;
  }

  // Extract full page HTML, rewriting URLs to be absolute
  const html = await page.evaluate((baseUrl: string) => {
    const clone = document.documentElement.cloneNode(true) as HTMLElement;

    // Remove scripts (not needed for design)
    clone.querySelectorAll('script').forEach((s) => s.remove());

    // Remove Drupal toolbar (admin UI noise)
    clone
      .querySelectorAll('#toolbar-administration, [data-drupal-selector="toolbar-administration"]')
      .forEach((el) => el.remove());

    // Remove CSRF tokens
    clone
      .querySelectorAll('input[name*="token"], input[name*="qf"], input[name="crm_csrf_token"]')
      .forEach((el) => el.setAttribute('value', 'REDACTED'));

    // Rewrite all relative URLs to absolute (so CSS/fonts/images load)
    clone.querySelectorAll('link[href]').forEach((el) => {
      const href = el.getAttribute('href');
      if (href && !href.startsWith('http') && !href.startsWith('data:')) {
        el.setAttribute('href', baseUrl + href);
      }
    });
    clone.querySelectorAll('img[src]').forEach((el) => {
      const src = el.getAttribute('src');
      if (src && !src.startsWith('http') && !src.startsWith('data:')) {
        el.setAttribute('src', baseUrl + src);
      }
    });

    return '<!DOCTYPE html>\n' + clone.outerHTML;
  }, BASE_URL);

  const stylesheets = await page.evaluate(() =>
    Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .map((l) => l.getAttribute('href'))
      .filter(Boolean)
  );

  writeFileSync(resolve(OUT_DIR, `${p.name}.html`), html);
  writeFileSync(resolve(OUT_DIR, `${p.name}.stylesheets.json`), JSON.stringify(stylesheets, null, 2));
  console.log(`  Saved ${p.name}.html (${(html.length / 1024).toFixed(0)}KB, ${stylesheets.length} stylesheets)`);
  return true;
}

async function main(): Promise<void> {
  console.log('Checking Docker...');
  try {
    execDocker('echo ok', 5000);
  } catch {
    console.error(`Docker container "${CONTAINER}" is not running.`);
    process.exit(1);
  }

  // Set theme to default (no stream) to get bare Riverlea HTML
  console.log('Setting theme to default Riverlea...');
  try {
    execDocker(
      'cd /home/buildkit/buildkit/build/site/web && cv ev \'Civi::settings()->set("theme_backend", "greenwich"); echo "theme reset\\n";\''
    );
  } catch (e) {
    console.warn('Could not reset theme:', (e as Error).message);
  }

  mkdirSync(OUT_DIR, { recursive: true });

  const browser = await chromium.launch();
  const viewport = { width: 1440, height: 900 };

  const adminContext = await browser.newContext({ viewport });
  const adminPage = await adminContext.newPage();
  console.log('Logging in...');
  await login(adminPage);

  const anonContext = await browser.newContext({ viewport });
  const anonPage = await anonContext.newPage();

  let extracted = 0;
  for (const p of PAGES) {
    console.log(`Extracting: ${p.name} (${p.path})${p.frontend ? ' [anonymous]' : ''}`);
    if (await extractPage(p.frontend ? anonPage : adminPage, p)) {
      extracted++;
    }
  }

  await browser.close();
  console.log(`\nDone. ${extracted}/${PAGES.length} pages extracted to ${OUT_DIR}`);
}

main().catch((e) => {
  console.error('Fatal error:', e);
  process.exit(1);
});
