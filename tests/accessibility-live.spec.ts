import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { assertInstanceUp, CRM_CONTENT_SELECTOR, BASE_URL, ensureLoggedIn, flush, setDarkMode, setTheme } from '../scripts/lib/civi';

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

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  assertInstanceUp();
});

for (const stream of STREAMS) {
  for (const darkMode of DARK_MODES) {
    test.describe(`${stream} — ${darkMode}`, () => {
      test.beforeAll(async () => {
        setTheme(stream);
        setDarkMode(darkMode);
        flush();
      });

      for (const pageDef of PAGES) {
        test(`axe: ${pageDef.name}`, async ({ page }) => {
          await ensureLoggedIn(page);

          await page.goto(`${BASE_URL}${pageDef.path}`);
          await page.waitForLoadState('networkidle');
          await page.waitForTimeout(2000);

          const hasCrm = await page.locator(CRM_CONTENT_SELECTOR).count();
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
