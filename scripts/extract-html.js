#!/usr/bin/env node
/**
 * Extract HTML from key CiviCRM pages for local preview.
 *
 * Uses Playwright to navigate to a live CiviCRM instance (Docker),
 * captures the full page HTML, sanitizes dynamic content, and saves
 * structural snapshots that can be used for offline CSS development.
 *
 * Prerequisites:
 *   - civikitchen Docker running (docker compose up -d)
 *   - berlinstreams extension installed
 *   - Riverlea extension enabled
 *
 * Usage: node scripts/extract-html.js
 * Output: extracted/html/
 */

import { chromium } from 'playwright';
import { execSync } from 'child_process';
import { writeFileSync, mkdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';
const OUT_DIR = resolve(__dirname, '../extracted/html');

const PAGES = [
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
];

const CONTAINER = process.env.CONTAINER || 'civicrm-buildkit';

function execDocker(cmd, timeout = 30000) {
  try {
    return execSync(
      `docker exec ${CONTAINER} bash -c "${cmd}"`,
      { encoding: 'utf-8', timeout }
    );
  } catch (e) {
    console.error(`Docker command failed: ${cmd}`, e.message);
    throw e;
  }
}

async function login(page) {
  await page.goto(`${BASE_URL}/user/login`);
  let password;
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

async function waitForCiviCRM(page) {
  try {
    await page.waitForSelector('.crm-container, #crm-container, .crm-search-results, .af-form', { timeout: 15000 });
  } catch {
    // Some pages may not have standard container
  }
  await page.waitForTimeout(2000);
}

async function main() {
  // Check Docker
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
    execDocker('cd /home/buildkit/buildkit/build/site/web && cv ev \'Civi::settings()->set("theme_backend", "greenwich"); echo "theme reset\\n";\'');
  } catch (e) {
    console.warn('Could not reset theme:', e.message);
  }

  mkdirSync(OUT_DIR, { recursive: true });

  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  console.log('Logging in...');
  await login(page);

  for (const p of PAGES) {
    console.log(`Extracting: ${p.name} (${p.path})`);
    await page.goto(`${BASE_URL}${p.path}`);
    await waitForCiviCRM(page);

    // Extract full page HTML, rewriting URLs to be absolute
    const html = await page.evaluate((baseUrl) => {
      const clone = document.documentElement.cloneNode(true);

      // Remove scripts (not needed for design)
      clone.querySelectorAll('script').forEach(s => s.remove());

      // Remove Drupal toolbar (admin UI noise)
      clone.querySelectorAll(
        '#toolbar-administration, [data-drupal-selector="toolbar-administration"]'
      ).forEach(el => el.remove());

      // Remove CSRF tokens
      clone.querySelectorAll('input[name*="token"], input[name*="qf"], input[name="crm_csrf_token"]').forEach(el => {
        el.setAttribute('value', 'REDACTED');
      });

      // Rewrite all relative URLs to absolute (so CSS/fonts/images load)
      clone.querySelectorAll('link[href]').forEach(el => {
        const href = el.getAttribute('href');
        if (href && !href.startsWith('http') && !href.startsWith('data:')) {
          el.setAttribute('href', baseUrl + href);
        }
      });
      clone.querySelectorAll('img[src]').forEach(el => {
        const src = el.getAttribute('src');
        if (src && !src.startsWith('http') && !src.startsWith('data:')) {
          el.setAttribute('src', baseUrl + src);
        }
      });

      return '<!DOCTYPE html>\n' + clone.outerHTML;
    }, BASE_URL);

    // Also extract list of loaded stylesheets
    const stylesheets = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
        .map(l => l.getAttribute('href'))
        .filter(Boolean);
    });

    writeFileSync(resolve(OUT_DIR, `${p.name}.html`), html);
    writeFileSync(resolve(OUT_DIR, `${p.name}.stylesheets.json`), JSON.stringify(stylesheets, null, 2));

    console.log(`  Saved ${p.name}.html (${(html.length / 1024).toFixed(0)}KB, ${stylesheets.length} stylesheets)`);
  }

  await browser.close();
  console.log(`\nDone. ${PAGES.length} pages extracted to ${OUT_DIR}`);
}

main().catch(e => {
  console.error('Fatal error:', e);
  process.exit(1);
});
