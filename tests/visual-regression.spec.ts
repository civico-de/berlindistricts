import { expect, test } from '@playwright/test';
import { generateIndex } from '../scripts/generate-screenshot-index';
import { DARK_MODES, PAGES, STREAMS } from '../scripts/lib/catalog';
import {
  assertInstanceUp,
  CRM_CONTENT_SELECTOR,
  cv,
  flush,
  gotoAuthed,
  setDarkMode,
  setTheme,
  waitForCiviCRM,
} from '../scripts/lib/civi';
import { errorMessage } from '../scripts/lib/errors';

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

/**
 * Resolve the seeded demo contact (external_identifier "berlinstreams-demo",
 * created by npm run fixtures) for the contact-summary page. Falls back to
 * cid=1 when the fixture is missing.
 */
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
  console.log('Setting up Berlin Streams visual regression tests...');

  assertInstanceUp();

  try {
    const extList = cv('ext:list --local 2>&1');
    if (!extList.includes('berlinstreams')) {
      console.log('Installing berlinstreams extension...');
      cv('ext:enable berlinstreams');
    }
  } catch (e) {
    console.log('Warning: Could not check extension status:', errorMessage(e));
  }

  try {
    const streams = cv('api4 RiverleaStream.get +s name 2>&1');
    console.log('Available streams:', streams.trim());
  } catch (e) {
    console.log('Warning: Could not list streams:', errorMessage(e));
  }
});

// ===== SCREENSHOT TESTS =====

for (const stream of STREAMS) {
  for (const darkMode of DARK_MODES) {
    test.describe(`${stream} — ${darkMode} mode`, () => {
      test.beforeAll(() => {
        console.log(`\nSetting theme: ${stream}, dark mode: ${darkMode}`);
        try {
          setTheme(stream);
          setDarkMode(darkMode);
          flush();
        } catch (e) {
          console.log(`Warning: Could not set theme/mode: ${errorMessage(e)}`);
        }
      });

      for (const pageDef of PAGES) {
        test(pageDef.name, async ({ page }) => {
          await gotoAuthed(page, pageDef.path.replace('{demoContact}', demoContactId()));
          await waitForCiviCRM(page);

          const hasCrm = await page.locator(CRM_CONTENT_SELECTOR).count();
          const title = await page.title();
          const isErrorPage = /Error|Sorry|404/.test(title);
          if ((hasCrm === 0 || isErrorPage) && pageDef.optional) {
            test.skip(
              true,
              `${pageDef.name}: route/fixture/component missing (run "npm run fixtures")`,
            );
            return;
          }

          const filename = `screenshots/${stream}/${darkMode}/${pageDef.name}.png`;
          await page.screenshot({ path: filename, fullPage: true, type: 'png' });

          // Basic checks
          expect(isErrorPage, `error page title: ${title}`).toBe(false);
          expect(hasCrm).toBeGreaterThan(0);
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
