import { expect, test } from '@playwright/test';
import { rmSync } from 'node:fs';
import { generateIndex } from '../scripts/generate-screenshot-index';
import {
  ACCOUNT_MENU,
  DARK_MODES,
  MEMBERSHIP_TYPES,
  MEMBERSHIP_TYPES_TABLE,
  PAGES,
  STREAMS,
} from '../scripts/lib/catalog';
import {
  assertInstanceUp,
  BASE_URL,
  CRM_CONTENT_SELECTOR,
  cv,
  flush,
  gotoAuthed,
  setFrontendDarkMode,
  resolveFixturePath,
  setTheme,
  waitForCiviCRM,
} from '../scripts/lib/civi';
import { VARIANTS } from '../scripts/lib/stream-definitions';

/**
 * Screenshots every stream variant across CiviCRM page types, light and dark,
 * into a browsable catalog.
 *
 * Run: npm run test:visual (dev stack up; optionally npm run fixtures)
 */

/**
 * Resolve the seeded demo contact (external_identifier "berlinstreams-demo",
 * created by npm run fixtures) for the contact-summary page. Falls back to
 * cid=1 when the fixture is missing.
 */
const anonymousTest = test.extend({ storageState: { cookies: [], origins: [] } });

let demoCid: string | undefined;
function demoContactId(): string {
  if (demoCid === undefined) {
    try {
      const rows: unknown = JSON.parse(
        cv('api4 Contact.get --in=json', {
          input: JSON.stringify({
            select: ['id'],
            where: [['external_identifier', '=', 'berlinstreams-demo']],
            limit: 1,
          }),
        }),
      );
      const first: unknown = Array.isArray(rows) ? rows[0] : undefined;
      const id =
        typeof first === 'object' && first !== null && 'id' in first ? first.id : undefined;
      demoCid = typeof id === 'number' ? String(id) : '1';
    } catch {
      demoCid = '1';
    }
  }
  return demoCid;
}

// ===== SETUP =====

test.beforeAll(() => {
  console.log('Setting up Berlin Districts visual regression tests...');

  assertInstanceUp();
  cv('ext:enable civicrm_admin_ui berlinnav berlinstreams');
});

// ===== SCREENSHOT TESTS =====

for (const stream of STREAMS) {
  for (const darkMode of DARK_MODES) {
    test.describe(`${stream} — ${darkMode} mode`, () => {
      test.use({ colorScheme: darkMode });

      test.beforeAll(() => {
        console.log(`\nSetting theme: ${stream}, dark mode: ${darkMode}`);
        setTheme(stream);
        setFrontendDarkMode(darkMode);
        flush();
      });

      for (const pageDef of PAGES) {
        const audienceTest = pageDef.publicSelector ? anonymousTest : test;
        audienceTest(pageDef.name, async ({ page }) => {
          const path = pageDef.path.includes('{demoContact}')
            ? pageDef.path.replace('{demoContact}', demoContactId())
            : resolveFixturePath(pageDef.path);
          const filename = `screenshots/${stream}/${darkMode}/${pageDef.name}.png`;
          if (!path) {
            rmSync(filename, { force: true });
            test.skip(true, 'Demo fixture is missing');
            return;
          }
          if (pageDef.publicSelector) {
            await page.goto(`${BASE_URL}${path}`);
            await page.waitForLoadState('networkidle');
          } else {
            await gotoAuthed(page, path);
          }
          await waitForCiviCRM(page);

          const hasCrm = await page.locator(CRM_CONTENT_SELECTOR).count();
          const title = await page.title();
          // Standalone can return the dashboard with HTTP 200 for an unknown route.
          const wrongDashboard =
            pageDef.name !== 'dashboard' && (await page.locator('#civicrm-dashboard').count()) > 0;
          const isErrorPage = /Error|Sorry|404|Not Found/i.test(title) || wrongDashboard;
          if ((hasCrm === 0 || isErrorPage) && pageDef.optional) {
            rmSync(filename, { force: true });
            test.skip(
              true,
              `${pageDef.name}: route/fixture/component missing (run "npm run fixtures")`,
            );
            return;
          }

          expect(isErrorPage, `error page title: ${title}`).toBe(false);
          expect(hasCrm).toBeGreaterThan(0);
          if (pageDef.publicSelector) {
            await expect(page.locator(pageDef.publicSelector).first()).toBeVisible();
            await expect(page.locator('#civicrm-menu')).toHaveCount(0);
          }
          if (pageDef === MEMBERSHIP_TYPES) {
            await expect(
              page.locator(MEMBERSHIP_TYPES_TABLE).getByRole('columnheader').last(),
            ).toBeVisible();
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
            const sidebarColor = await page.locator('#civicrm-menu-nav').evaluate(
              (nav) => getComputedStyle(nav).backgroundColor,
            );
            await expect(menu).toHaveCSS('background-color', sidebarColor);
            await expect(menu.locator('li[data-name="Search"] > a').first()).toHaveCSS(
              'background-color', sidebarColor,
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

          if (pageDef === ACCOUNT_MENU) {
            const account = page.locator('#civicrm-menu > [data-name="berlinnavAccount"]');
            await account.locator(':scope > a').click();
            await expect(account.locator('[data-name="My Account"] > a')).toBeVisible();
            await expect(account.locator('[data-name="Log out"] > a')).toBeInViewport();
          }

          const layout = await page.evaluate(() => ({
            viewport: document.documentElement.clientWidth,
            page: document.documentElement.scrollWidth,
          }));
          expect(layout.page, `${pageDef.name} overflows horizontally`).toBeLessThanOrEqual(layout.viewport);

          await page.screenshot({ path: filename, fullPage: true, type: 'png' });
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
  const out = generateIndex();
  console.log(
    out
      ? `Screenshot index generated: ${out}`
      : 'No screenshots directory found, skipping index generation',
  );
});
