// @ts-check
import { test, expect } from '@playwright/test';
import { execSync } from 'child_process';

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
 *
 * Run: npx playwright test tests/visual-regression.spec.js
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';

// All stream variant IDs
const STREAMS = [
  'neukoelln', 'neukoelln-club', 'neukoelln-digital',
  'prenzlauerberg', 'prenzlauerberg-atelier', 'prenzlauerberg-nordic',
  'mitte', 'mitte-bauhaus', 'mitte-galerie',
];

// CiviCRM pages to screenshot — chosen to exercise the most CSS variables
const PAGES = [
  { name: 'dashboard', path: '/civicrm/dashboard?reset=1', desc: 'Dashboard with dashlets' },
  { name: 'contact', path: '/civicrm/contact/view?reset=1&cid=1', desc: 'Contact summary page' },
  { name: 'search', path: '/civicrm/contact/search?reset=1', desc: 'Contact search (SearchKit)' },
  { name: 'contributions', path: '/civicrm/contribute/search?reset=1', desc: 'Contribution search' },
  { name: 'admin', path: '/civicrm/admin?reset=1', desc: 'Admin panel with accordions' },
  { name: 'settings', path: '/civicrm/admin/setting/preferences/display?reset=1', desc: 'Display settings (theme selector)' },
  { name: 'new-contact', path: '/civicrm/contact/add?reset=1&ct=Individual', desc: 'New contact form' },
];

const DARK_MODES = ['light', 'dark'];

// ===== HELPERS =====

function execDocker(cmd, timeout = 30000) {
  try {
    return execSync(
      `docker compose -f /Users/user/code/civi/civikitchen/docker-compose.yml exec -T civicrm bash -c "${cmd}"`,
      { encoding: 'utf-8', timeout }
    );
  } catch (e) {
    console.error(`Docker command failed: ${cmd}`, e.message);
    throw e;
  }
}

function cvCommand(cmd) {
  return execDocker(`cd /home/buildkit/buildkit/build/site/web && cv ${cmd}`);
}

async function login(page) {
  await page.goto(`${BASE_URL}/user/login`);
  // Get admin password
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

async function setTheme(streamName) {
  // Use CiviCRM API to set the active theme — use ev to avoid JSON quoting issues
  cvCommand(`ev 'Civi::settings()->set("theme_backend", "${streamName}"); Civi::settings()->set("theme_frontend", "${streamName}"); echo "theme set to ${streamName}\\n";'`);
}

async function setDarkMode(mode) {
  // mode: 'light', 'dark', or 'inherit'
  cvCommand(`ev 'Civi::settings()->set("riverlea_dark_mode_backend", "${mode}"); Civi::settings()->set("riverlea_dark_mode_frontend", "${mode}"); echo "dark mode set to ${mode}\\n";'`);
}

async function waitForCiviCRM(page) {
  try {
    await page.waitForSelector('.crm-container, #crm-container, .crm-search-results, .af-form', { timeout: 15000 });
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

  // Check Docker is running
  try {
    execDocker('echo ok', 5000);
  } catch {
    throw new Error('civikitchen Docker is not running. Start with: cd civikitchen && docker compose up -d');
  }

  // Check if berlinstreams is installed
  try {
    const extList = cvCommand('ext:list --local 2>&1');
    if (!extList.includes('berlinstreams')) {
      console.log('Installing berlinstreams extension...');
      cvCommand('ext:enable berlinstreams');
    }
  } catch (e) {
    console.log('Warning: Could not check extension status:', e.message);
  }

  // Check if riverlea is active
  try {
    const streams = cvCommand('api4 RiverleaStream.get +s name 2>&1');
    console.log('Available streams:', streams.trim());
  } catch (e) {
    console.log('Warning: Could not list streams:', e.message);
  }
});

// ===== SCREENSHOT TESTS =====

for (const stream of STREAMS) {
  for (const darkMode of DARK_MODES) {
    test.describe(`${stream} — ${darkMode} mode`, () => {

      test.beforeAll(async () => {
        console.log(`\nSetting theme: ${stream}, dark mode: ${darkMode}`);
        try {
          await setTheme(stream);
          await setDarkMode(darkMode);
          // Flush cache after theme change
          cvCommand('flush');
        } catch (e) {
          console.log(`Warning: Could not set theme/mode: ${e.message}`);
        }
      });

      for (const page_def of PAGES) {
        test(`${page_def.name}`, async ({ page }) => {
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

          // Navigate to page
          await page.goto(`${BASE_URL}${page_def.path}`);
          await page.waitForLoadState('networkidle');
          await waitForCiviCRM(page);

          // Screenshot
          const filename = `screenshots/${stream}/${darkMode}/${page_def.name}.png`;
          await page.screenshot({
            path: filename,
            fullPage: true,
            type: 'png',
          });

          // Basic checks
          // 1. Page loaded (no error page)
          const title = await page.title();
          expect(title).not.toContain('Error');
          expect(title).not.toContain('404');

          // 2. CiviCRM content is present
          const hasCrm = await page.locator('.crm-container, #crm-container, body.page-civicrm').count();
          expect(hasCrm).toBeGreaterThan(0);
        });
      }
    });
  }
}

// ===== INDEX PAGE GENERATOR =====

test('Generate screenshot index', async () => {
  const fs = require('fs');
  const path = require('path');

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
