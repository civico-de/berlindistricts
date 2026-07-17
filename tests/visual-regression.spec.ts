// @ts-check
import { expect, test, type Page } from '@playwright/test';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

/**
 * Visual Regression Tests for Berlin Streams
 *
 * Screenshots every stream variant across multiple CiviCRM page types
 * in both light and dark mode. Produces a visual catalog for review.
 *
 * Prerequisites:
 *   - civikitchen Docker running (docker compose up -d)
 *   - berlinstreams extension symlinked into the container
 *   - Riverlea extension enabled
 *   - optional: npm run fixtures (Afform demo), DressCode extension
 *
 * Run: npm run test:visual
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// All stream variant IDs
const STREAMS = [
  'neukoelln', 'neukoelln-club', 'neukoelln-digital',
  'prenzlauerberg', 'prenzlauerberg-atelier', 'prenzlauerberg-nordic',
  'mitte', 'mitte-bauhaus', 'mitte-galerie',
];

interface PageDef {
  name: string;
  path: string;
  desc: string;
  /** Skip (instead of fail) when the route/fixture is missing. */
  optional?: boolean;
}

// CiviCRM pages to screenshot — chosen to exercise the most CSS variables
const PAGES: PageDef[] = [
  { name: 'dashboard', path: '/civicrm/dashboard?reset=1', desc: 'Dashboard with dashlets' },
  { name: 'contact', path: '/civicrm/contact/view?reset=1&cid=1', desc: 'Contact summary page' },
  { name: 'search', path: '/civicrm/contact/search?reset=1', desc: 'Contact search (SearchKit)' },
  { name: 'contributions', path: '/civicrm/contribute/search?reset=1', desc: 'Contribution search' },
  { name: 'admin', path: '/civicrm/admin?reset=1', desc: 'Admin panel with accordions' },
  { name: 'settings', path: '/civicrm/admin/setting/preferences/display?reset=1', desc: 'Display settings (theme selector)' },
  { name: 'new-contact', path: '/civicrm/contact/add?reset=1&ct=Individual', desc: 'New contact form' },
  // SearchKit / FormBuilder / Afform
  { name: 'searchkit-admin', path: '/civicrm/admin/search', desc: 'SearchKit admin listing (Angular)' },
  { name: 'searchkit-create', path: '/civicrm/admin/search#/create/Contact', desc: 'SearchKit builder (Angular)' },
  { name: 'formbuilder', path: '/civicrm/admin/afform', desc: 'FormBuilder listing (Angular)' },
  { name: 'afform-demo', path: '/civicrm/berlinstreams-demo', desc: 'Afform fixture with common field types', optional: true },
  // Component gallery
  { name: 'dresscode', path: '/civicrm/dresscode', desc: 'DressCode component gallery', optional: true },
  // Public-facing pages (theme_frontend applies)
  { name: 'public-contribution', path: '/civicrm/contribute/transact?reset=1&id=1', desc: 'Public contribution page', optional: true },
  { name: 'public-event-info', path: '/civicrm/event/info?reset=1&id=1', desc: 'Public event info', optional: true },
  { name: 'public-event-register', path: '/civicrm/event/register?reset=1&id=1', desc: 'Public event registration', optional: true },
];

const DARK_MODES = ['light', 'dark'] as const;

// ===== HELPERS =====

function execDocker(cmd: string, timeout = 30000): string {
  try {
    return execSync(
      `docker compose -f /Users/user/code/civi/civikitchen/docker-compose.yml exec -T civicrm bash -c "${cmd}"`,
      { encoding: 'utf-8', timeout }
    );
  } catch (e) {
    console.error(`Docker command failed: ${cmd}`, (e as Error).message);
    throw e;
  }
}

function cvCommand(cmd: string): string {
  return execDocker(`cd /home/buildkit/buildkit/build/site/web && cv ${cmd}`);
}

async function login(page: Page): Promise<void> {
  await page.goto(`${BASE_URL}/user/login`);
  // Get admin password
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

function setTheme(streamName: string): void {
  // Backend AND frontend, so public pages are covered too
  cvCommand(`ev 'Civi::settings()->set("theme_backend", "${streamName}"); Civi::settings()->set("theme_frontend", "${streamName}"); echo "theme set to ${streamName}\\n";'`);
}

function setDarkMode(mode: string): void {
  cvCommand(`ev 'Civi::settings()->set("riverlea_dark_mode_backend", "${mode}"); Civi::settings()->set("riverlea_dark_mode_frontend", "${mode}"); echo "dark mode set to ${mode}\\n";'`);
}

async function waitForCiviCRM(page: Page): Promise<void> {
  try {
    await page.waitForSelector('.crm-container, #crm-container, .crm-search-results, af-form, .af-form, #bootstrap-theme', { timeout: 15000 });
  } catch {
    // Some pages may not have standard container
  }
  // Extra wait for dynamic content (SearchKit, Angular)
  await page.waitForTimeout(2000);
}

// ===== SETUP =====

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  console.log('Setting up Berlin Streams visual regression tests...');

  try {
    execDocker('echo ok', 5000);
  } catch {
    throw new Error('civikitchen Docker is not running. Start with: cd civikitchen && docker compose up -d');
  }

  try {
    const extList = cvCommand('ext:list --local 2>&1');
    if (!extList.includes('berlinstreams')) {
      console.log('Installing berlinstreams extension...');
      cvCommand('ext:enable berlinstreams');
    }
  } catch (e) {
    console.log('Warning: Could not check extension status:', (e as Error).message);
  }

  try {
    const streams = cvCommand('api4 RiverleaStream.get +s name 2>&1');
    console.log('Available streams:', streams.trim());
  } catch (e) {
    console.log('Warning: Could not list streams:', (e as Error).message);
  }
});

// ===== SCREENSHOT TESTS =====

for (const stream of STREAMS) {
  for (const darkMode of DARK_MODES) {
    test.describe(`${stream} — ${darkMode} mode`, () => {

      test.beforeAll(async () => {
        console.log(`\nSetting theme: ${stream}, dark mode: ${darkMode}`);
        try {
          setTheme(stream);
          setDarkMode(darkMode);
          cvCommand('flush');
        } catch (e) {
          console.log(`Warning: Could not set theme/mode: ${(e as Error).message}`);
        }
      });

      for (const pageDef of PAGES) {
        test(`${pageDef.name}`, async ({ page }) => {
          // Login if needed
          const isLoggedIn = await page.goto(`${BASE_URL}/civicrm`).then(
            async () => {
              await page.waitForLoadState('networkidle');
              return await page.locator('text=/log out|sign out/i').isVisible().catch(() => false);
            }
          ).catch(() => false);

          if (!isLoggedIn) {
            await login(page);
          }

          await page.goto(`${BASE_URL}${pageDef.path}`);
          await page.waitForLoadState('networkidle');
          await waitForCiviCRM(page);

          const hasCrm = await page
            .locator('.crm-container, #crm-container, body.page-civicrm, af-form, .af-form, #bootstrap-theme')
            .count();
          if (hasCrm === 0 && pageDef.optional) {
            test.skip(true, `${pageDef.name}: route/fixture missing (run "npm run fixtures" or install the extension)`);
            return;
          }

          const filename = `screenshots/${stream}/${darkMode}/${pageDef.name}.png`;
          await page.screenshot({ path: filename, fullPage: true, type: 'png' });

          // Basic checks
          const title = await page.title();
          expect(title).not.toContain('Error');
          expect(title).not.toContain('404');
          expect(hasCrm).toBeGreaterThan(0);
        });
      }
    });
  }
}

// ===== INDEX PAGE GENERATOR =====

test('Generate screenshot index', async () => {
  const screenshotsDir = path.resolve(__dirname, '../screenshots');
  if (!fs.existsSync(screenshotsDir)) {
    console.log('No screenshots directory found, skipping index generation');
    return;
  }

  let html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><title>Berlin Streams — Visual Catalog</title>
<style>
  body { font-family: system-ui; margin: 0; padding: 20px; background: #f5f5f5; }
  h1 { margin: 0 0 10px; }
  .controls { position: sticky; top: 0; background: white; padding: 10px 20px; border-bottom: 1px solid #ddd; z-index: 10; display: flex; gap: 10px; flex-wrap: wrap; }
  .controls button { padding: 6px 14px; border: 1px solid #ccc; border-radius: 4px; cursor: pointer; font-size: 13px; }
  .controls button.active { background: #1a237e; color: white; border-color: #1a237e; }
  .stream-section { margin: 20px 0; }
  .stream-section h2 { margin: 0 0 10px; font-size: 18px; }
  .mode-row { display: flex; gap: 10px; margin-bottom: 10px; }
  .mode-row h3 { width: 80px; margin: 0; font-size: 14px; padding-top: 5px; }
  .screenshots { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 10px; }
  .screenshot { flex-shrink: 0; }
  .screenshot img { width: 280px; border: 1px solid #ddd; border-radius: 4px; cursor: pointer; transition: transform 0.2s; }
  .screenshot img:hover { transform: scale(1.02); }
  .screenshot p { margin: 4px 0 0; font-size: 11px; color: #666; }
  .fullscreen { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.9); z-index: 100; display: none; align-items: center; justify-content: center; }
  .fullscreen img { max-width: 95vw; max-height: 95vh; }
  .fullscreen.active { display: flex; }
</style></head><body>
<h1>Berlin Streams — Visual Regression Catalog</h1>
<p>Generated: ${new Date().toISOString()}</p>
<div class="fullscreen" onclick="this.classList.remove('active')"><img id="fullImg"></div>\n`;

  for (const stream of STREAMS) {
    html += `<div class="stream-section"><h2>${stream}</h2>\n`;
    for (const mode of DARK_MODES) {
      html += `<div class="mode-row"><h3>${mode}</h3><div class="screenshots">\n`;
      for (const p of PAGES) {
        const imgPath = `${stream}/${mode}/${p.name}.png`;
        const fullPath = path.join(screenshotsDir, imgPath);
        if (fs.existsSync(fullPath)) {
          html += `<div class="screenshot"><img src="${imgPath}" onclick="document.getElementById('fullImg').src=this.src;document.querySelector('.fullscreen').classList.add('active')" /><p>${p.name}</p></div>\n`;
        }
      }
      html += `</div></div>\n`;
    }
    html += `</div>\n`;
  }

  html += `</body></html>`;
  fs.writeFileSync(path.join(screenshotsDir, 'index.html'), html);
  console.log(`Screenshot index generated: screenshots/index.html`);
});
