import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { execSync } from 'child_process';

/**
 * Live accessibility tests: axe-core against the real CiviCRM instance,
 * per stream × light/dark. Complements tests/accessibility.spec.js
 * (which scans the static mockups) and the build-time contrast check
 * (checks/contrast.ts, which covers token pairs without a browser).
 *
 * Fails on serious/critical violations; lesser impacts are logged.
 *
 * Prerequisites: civikitchen Docker running, berlinstreams installed.
 * Run: playwright test tests/accessibility-live.spec.ts
 */

const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';

const STREAMS = [
  'neukoelln', 'neukoelln-club', 'neukoelln-digital',
  'prenzlauerberg', 'prenzlauerberg-atelier', 'prenzlauerberg-nordic',
  'mitte', 'mitte-bauhaus', 'mitte-galerie',
];

// Slim page set — representative surfaces, not the full screenshot matrix
const PAGES = [
  { name: 'dashboard', path: '/civicrm/dashboard?reset=1' },
  { name: 'new-contact', path: '/civicrm/contact/add?reset=1&ct=Individual' },
  { name: 'afform-demo', path: '/civicrm/berlinstreams-demo', optional: true },
  { name: 'public-contribution', path: '/civicrm/contribute/transact?reset=1&id=1', optional: true },
];

const DARK_MODES = ['light', 'dark'] as const;

function execDocker(cmd: string, timeout = 30000): string {
  return execSync(
    `docker compose -f /Users/user/code/civi/civikitchen/docker-compose.yml exec -T civicrm bash -c "${cmd}"`,
    { encoding: 'utf-8', timeout }
  );
}

function cvCommand(cmd: string): string {
  return execDocker(`cd /home/buildkit/buildkit/build/site/web && cv ${cmd}`);
}

async function login(page: Page): Promise<void> {
  await page.goto(`${BASE_URL}/user/login`);
  let password: string;
  try {
    const match = execDocker('civibuild show site').match(/ADMIN_PASS:\s*(.+)/);
    password = match ? match[1].trim() : 'admin';
  } catch {
    password = 'admin';
  }
  await page.fill('input[name="name"]', 'admin');
  await page.fill('input[name="pass"]', password);
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.waitForLoadState('networkidle');
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  try {
    execDocker('echo ok', 5000);
  } catch {
    throw new Error('civikitchen Docker is not running. Start with: cd civikitchen && docker compose up -d');
  }
});

for (const stream of STREAMS) {
  for (const darkMode of DARK_MODES) {
    test.describe(`${stream} — ${darkMode}`, () => {
      test.beforeAll(async () => {
        cvCommand(`ev 'Civi::settings()->set("theme_backend", "${stream}"); Civi::settings()->set("theme_frontend", "${stream}");'`);
        cvCommand(`ev 'Civi::settings()->set("riverlea_dark_mode_backend", "${darkMode}"); Civi::settings()->set("riverlea_dark_mode_frontend", "${darkMode}");'`);
        cvCommand('flush');
      });

      for (const pageDef of PAGES) {
        test(`axe: ${pageDef.name}`, async ({ page }) => {
          await page.goto(`${BASE_URL}/civicrm`);
          const loggedIn = await page.locator('text=/log out|sign out/i').isVisible().catch(() => false);
          if (!loggedIn) {
            await login(page);
          }

          await page.goto(`${BASE_URL}${pageDef.path}`);
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(2000);

          const hasCrm = await page
            .locator('.crm-container, #crm-container, af-form, .af-form, #bootstrap-theme')
            .count();
          if (hasCrm === 0 && pageDef.optional) {
            test.skip(true, `${pageDef.name}: route/fixture missing`);
            return;
          }

          const results = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
            // Theme testing: scan the CiviCRM area, not CMS chrome
            .include('.crm-container')
            .analyze();

          const blocking = results.violations.filter((v) =>
            v.impact === 'serious' || v.impact === 'critical'
          );
          const minor = results.violations.filter((v) => !blocking.includes(v));

          for (const v of minor) {
            console.log(`  (minor) ${stream}/${darkMode}/${pageDef.name}: ${v.id} — ${v.nodes.length} nodes`);
          }
          if (blocking.length > 0) {
            console.log(JSON.stringify(
              blocking.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length })),
              null, 2
            ));
          }
          expect(blocking, `serious/critical axe violations on ${pageDef.name}`).toEqual([]);
        });
      }
    });
  }
}
