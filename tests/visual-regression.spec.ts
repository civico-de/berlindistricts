import { expect, test } from '@playwright/test';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { generateIndex } from '../scripts/generate-screenshot-index';
import {
  ACCOUNT_MENU,
  CAPTURE_VIEWPORT,
  DARK_MODES,
  MEMBERSHIP_TYPES,
  MEMBERSHIP_TYPES_TABLE,
  PAGES,
  STREAMS,
} from '../scripts/lib/catalog';
import {
  BASE_URL,
  CRM_CONTENT_SELECTOR,
  STORAGE_STATE,
  cv,
  gotoAuthed,
  setFrontendDarkMode,
  preserveThemeSettings,
  resolveFixturePath,
  setTheme,
  waitForCiviCRM,
} from '../scripts/lib/civi';
import { VARIANTS } from '../scripts/lib/stream-definitions';

/**
 * Screenshots every stream variant across CiviCRM page types, light and dark,
 * into a browsable catalog.
 *
 * Run: bun run fixtures, then bun run test:visual on the local demo stack.
 */

const captureDir = process.env.BERLIN_CAPTURE_DIR ?? 'screenshots';
const captureHandbook = Boolean(process.env.BERLIN_CAPTURE_DIR);
const verifyEnglish = captureHandbook || process.env.BERLIN_SCREENSHOTS_ENGLISH === '1';
const englishLabels: Record<string, string> = {
  'dashboard': 'Edit dashboard',
  'afform-demo': 'Create contact',
  'searchkit-table': 'Demo contacts',
  'public-contribution': 'Berlin Districts Demo Donation',
};
test.use({ viewport: CAPTURE_VIEWPORT, ...(verifyEnglish ? { locale: 'en-US' } : {}) });
const anonymousTest = test.extend({ storageState: { cookies: [], origins: [] } });

// ===== SETUP =====

let restoreTheme: (() => void) | undefined;
let changedTheme = false;
let restoreAccountMode: (() => void) | undefined;

test.beforeAll(async ({ browser }) => {
  console.log('Setting up Berlin Districts visual regression tests...');

  const required = ['civicrm_admin_ui', 'berlindistricts'];
  const enabled: unknown = JSON.parse(
    cv(
      `ev 'echo json_encode(array_map([CRM_Extension_System::singleton()->getManager(), "isEnabled"], ${JSON.stringify(required)}));'`,
    ),
  );
  if (
    !Array.isArray(enabled) ||
    enabled.length !== required.length ||
    !enabled.every((value) => typeof value === 'boolean')
  )
    throw new Error('Cannot read the demo extension status.');
  const pending = required.filter((_, index) => !enabled[index]);
  if (pending.length) cv(`ext:enable ${pending.join(' ')}`);
  restoreTheme = preserveThemeSettings();

  // Real browser color schemes apply when the demo account follows the system.
  const page = await browser.newPage({ storageState: STORAGE_STATE });
  try {
    await gotoAuthed(page, MEMBERSHIP_TYPES.path);
    const contactId = await page.evaluate(() => Number(window.CRM?.config?.cid));
    if (!Number.isSafeInteger(contactId) || contactId <= 0) throw new Error('Demo login required.');
    await page.context().storageState({ path: STORAGE_STATE });
    const bag = `Civi::contactSettings(${contactId})`;
    const mode: unknown = JSON.parse(
      cv(`ev 'echo json_encode(${bag}->getExplicit("berlinnav_color_mode"));'`),
    );
    if (mode === 'light' || mode === 'dark') {
      restoreAccountMode = () => {
        cv(`ev '${bag}->set("berlinnav_color_mode", "${mode}");'`);
      };
      cv(`ev '${bag}->set("berlinnav_color_mode", "auto");'`);
    }
  } finally {
    await page.close();
  }
});

test.afterAll(() => {
  try {
    restoreAccountMode?.();
  } finally {
    if (changedTheme) restoreTheme?.();
  }
});

// ===== SCREENSHOT TESTS =====

for (const stream of STREAMS) {
  for (const darkMode of DARK_MODES) {
    test.describe(`${stream} — ${darkMode} mode`, () => {
      test.use({ colorScheme: darkMode });

      test.beforeAll(() => {
        console.log(`\nSetting theme: ${stream}, dark mode: ${darkMode}`);
        changedTheme = true;
        setTheme(stream);
        setFrontendDarkMode(darkMode);
      });

      for (const pageDef of PAGES) {
        const audienceTest = pageDef.publicSelector ? anonymousTest : test;
        audienceTest(pageDef.name, async ({ page }) => {
          const filename = join(captureDir, stream, darkMode, pageDef.name + '.png');
          rmSync(filename, { force: true });
          const path = resolveFixturePath(pageDef.path);
          if (!path) {
            if (captureHandbook) throw new Error(`Missing fixture for ${pageDef.name}`);
            test.skip(true, 'Demo fixture is missing');
            return;
          }
          let status: number | undefined;
          page.on('response', (response) => {
            if (response.request().isNavigationRequest() && response.frame() === page.mainFrame()) {
              status = response.status();
            }
          });
          if (captureHandbook) {
            await page
              .context()
              .route(/^https?:/, (route) =>
                new URL(route.request().url()).origin === new URL(BASE_URL).origin
                  ? route.continue()
                  : route.abort(),
              );
          }
          if (pageDef.publicSelector) {
            await page.goto(`${BASE_URL}${path}`);
            await page.waitForLoadState('networkidle');
          } else {
            await gotoAuthed(page, path);
          }
          await waitForCiviCRM(page);

          const hasCrm = await page.locator(CRM_CONTENT_SELECTOR).count();
          const pageTitle = await page.title();
          // Standalone can return the dashboard with HTTP 200 for an unknown route.
          const wrongDashboard =
            pageDef.name !== 'dashboard' && (await page.locator('#civicrm-dashboard').count()) > 0;
          if (status === undefined) throw new Error('Missing response for the requested page.');
          const isErrorPage =
            status >= 400 || /Error|Sorry|404|Not Found/i.test(pageTitle) || wrongDashboard;
          if (
            (hasCrm === 0 || isErrorPage) &&
            pageDef.optional &&
            (!captureHandbook || pageDef.name === 'dresscode')
          ) {
            test.skip(
              true,
              `${pageDef.name}: route/fixture/component missing (run "npm run fixtures")`,
            );
            return;
          }

          expect(isErrorPage, `error page title: ${pageTitle}`).toBe(false);
          expect(hasCrm).toBeGreaterThan(0);
          if (verifyEnglish) {
            const language = await page.evaluate(() => ({
              ui: window.CRM?.config?.locale,
              document: document.documentElement.lang,
            }));
            expect(language.ui, 'CiviCRM screenshot locale').toBe('en_US');
            expect(language.document, 'Document language').toMatch(/^en(?:-|$)/i);
          }
          if (pageDef.publicSelector) {
            await expect(page.locator(pageDef.publicSelector).first()).toBeVisible();
            await expect(page.locator('#civicrm-menu')).toHaveCount(0);
          }
          if (pageDef === MEMBERSHIP_TYPES) {
            await expect(
              page.locator(MEMBERSHIP_TYPES_TABLE).getByRole('columnheader').last(),
            ).toBeVisible();
            if (VARIANTS[stream].base === 'prenzlauerberg') {
              const title = page.locator('#crm-container h1:visible').first();
              await expect(title).toHaveCSS('font-family', /Source Serif 4/);
              await expect(title).toHaveCSS('border-inline-start-width', '0px');
              const table = page.locator(MEMBERSHIP_TYPES_TABLE);
              await expect(table).toHaveCSS('box-shadow', 'none');
              await expect(table).toHaveCSS('border-top-left-radius', '4px');
              const heading = table.getByRole('columnheader').last();
              await expect(heading).toHaveCSS('border-bottom-width', '2px');
              await expect(heading).toHaveCSS('box-shadow', 'none');
            }
            const menu = page.locator('#civicrm-menu');
            await expect(menu).toHaveClass(/\bsm-vertical\b/);
            await expect(menu).toHaveCSS('flex-direction', 'column');
            const sidebar = await page.locator('#civicrm-menu-nav').evaluate((nav) => {
              const { left, right, width } = nav.getBoundingClientRect();
              return { left, right, width };
            });
            expect(sidebar.left).toBe(0);
            expect(sidebar.width).toBeGreaterThan(0);
            const tableLeft = await page
              .locator(MEMBERSHIP_TYPES_TABLE)
              .evaluate((table) => table.getBoundingClientRect().left);
            expect(tableLeft).toBeGreaterThanOrEqual(sidebar.right);
            const sidebarColor = await page
              .locator('#civicrm-menu-nav')
              .evaluate((nav) => getComputedStyle(nav).backgroundColor);
            await expect(menu).toHaveCSS('background-color', sidebarColor);
            await expect(menu.locator('li[data-name="Search"] > a').first()).toHaveCSS(
              'background-color',
              sidebarColor,
            );
            const palette = VARIANTS[stream][darkMode];
            const colors = await page.locator(MEMBERSHIP_TYPES_TABLE).evaluate((table) => {
              const style = getComputedStyle(table);
              return ['--crm-primary-color', '--crm-page-bg-color'].map((property) =>
                style.getPropertyValue(property).trim().toLowerCase(),
              );
            });
            expect(colors).toEqual([palette.accent.toLowerCase(), palette.pageBg.toLowerCase()]);
          }

          if (pageDef.name === 'afform-demo' && VARIANTS[stream].base === 'prenzlauerberg') {
            const submit = page.locator('.af-button.btn-primary').first();
            await expect(submit).toBeVisible();
            await expect(submit).toHaveCSS('border-radius', '6px');
          }

          if (pageDef === ACCOUNT_MENU) {
            const account = page.locator('#civicrm-menu > [data-name="berlinnavAccount"]');
            await account.locator(':scope > a').click();
            await expect(account.locator('[data-name="My Account"] > a')).toBeVisible();
            await expect(account.locator('[data-name="Log out"] > a')).toBeInViewport();
          }

          if (pageDef.readySelector) {
            await page.locator(pageDef.readySelector).filter({ visible: true }).first().waitFor();
          }
          if (verifyEnglish) {
            const label = englishLabels[pageDef.name];
            if (label)
              await expect(
                page.getByText(label, { exact: true }).filter({ visible: true }).first(),
              ).toBeVisible();
            if (pageDef.name === 'dashboard') {
              await expect(page.getByRole('group', { name: 'Filter activities' })).toBeVisible();
            }
          }
          const loading = page
            .locator(
              '#crm-container :is(.crm-search-loading-placeholder, .fa-spin, [aria-busy="true"], .dataTables_processing)',
            )
            .filter({ visible: true });
          await expect(loading, `${pageDef.name} still shows a loading indicator`).toHaveCount(0, {
            timeout: 15000,
          });
          if (pageDef.name === 'formbuilder') {
            const icons = page.locator(
              'af-admin-form-list th .crm-search-table-column-sort-icon:visible',
            );
            const gaps = await icons.evaluateAll((elements) =>
              elements.map((icon) => {
                const cell = icon.closest('th')!.getBoundingClientRect();
                const arrow = icon.getBoundingClientRect();
                const label = icon.nextElementSibling!.getBoundingClientRect();
                return Math.min(
                  arrow.left - cell.left,
                  cell.right - arrow.right,
                  label.left - arrow.right,
                );
              }),
            );
            expect(gaps.length).toBeGreaterThan(0);
            expect(
              Math.min(...gaps),
              'sort arrows fit inside their headers with space before the label',
            ).toBeGreaterThan(0);
          }
          if (pageDef.name === 'dashboard') {
            await expect(page.locator('#civicrm-news-feed .messages.status:visible')).toHaveCount(
              0,
            );
          }

          const layout = await page.evaluate(() => ({
            viewport: document.documentElement.clientWidth,
            page: document.documentElement.scrollWidth,
          }));
          expect(layout.page, `${pageDef.name} overflows horizontally`).toBeLessThanOrEqual(
            layout.viewport,
          );

          await page.screenshot({
            path: filename,
            fullPage: Boolean(pageDef.publicSelector),
            type: 'png',
          });
          if (pageDef.name === 'formbuilder') {
            const sortedHeader = page
              .locator('af-admin-form-list th:visible')
              .filter({
                has: page.locator('.fa-sort-asc'),
              })
              .first();
            await sortedHeader.click();
            await expect(
              page.locator(
                'af-admin-form-list .crm-search-table-column-sort-icon.fa-sort-desc:visible',
              ),
            ).toHaveCount(1);
          }
          if (pageDef === MEMBERSHIP_TYPES) {
            await page.setViewportSize({ width: 390, height: 844 });
            await expect(page.locator('html')).not.toHaveClass(/\bberlinnav-vertical\b/);
            const drawer = page.locator('label[for="crm-menubar-state"]');
            await drawer.click();
            await expect(page.locator('#crm-menubar-state')).toBeChecked();
            await expect(page.locator('#civicrm-menu')).toBeVisible();
            await drawer.click();
            await expect(page.locator('#crm-menubar-state')).not.toBeChecked();
          }
        });
      }
    });
  }
}

// ===== INDEX PAGE GENERATOR =====

test('Generate screenshot index', () => {
  console.log(`Screenshot index generated: ${generateIndex(captureDir)}`);
});
