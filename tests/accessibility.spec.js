// @ts-check
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { VARIANTS } from '../scripts/lib/stream-definitions.ts';
import { readdirSync } from 'node:fs';

/**
 * axe-core WCAG AA contrast checks over the static mockups, light and dark.
 */

const VARIANTS_PAGE = '/variants.html';
const VARIANTS_2_PAGE = '/variants-2.html';

// All variant card IDs in variants.html
const VARIANT_IDS_1 = [
  'nk1',
  'nk2',
  'nk3', // Neukölln
  'pb1',
  'pb2',
  'pb3', // Prenzlauer Berg
  'kb1',
  'kb2',
  'kb3', // Kreuzberg
  'mt1',
  'mt2',
  'mt3', // Mitte
  'ch1',
  'ch2',
  'ch3', // Charlottenburg
];

// All variant card IDs in variants-2.html
const VARIANT_IDS_2 = [
  'fh1',
  'fh2',
  'fh3', // Friedrichshain
  'sb1',
  'sb2',
  'sb3', // Schöneberg
  'wd1',
  'wd2',
  'wd3', // Wedding
  'tf1',
  'tf2',
  'tf3', // Tempelhof
  'tr1',
  'tr2',
  'tr3', // Treptow
];

const VARIANT_NAMES = {
  nk1: VARIANTS['neukoelln'].label,
  nk2: VARIANTS['neukoelln-club'].label,
  nk3: VARIANTS['neukoelln-digital'].label,
  pb1: VARIANTS['prenzlauerberg'].label,
  pb2: VARIANTS['prenzlauerberg-atelier'].label,
  pb3: VARIANTS['prenzlauerberg-nordic'].label,
  kb1: 'Kreuzberg Protest',
  kb2: 'Kreuzberg Graffiti',
  kb3: 'Kreuzberg Zine',
  mt1: VARIANTS['mitte'].label,
  mt2: VARIANTS['mitte-bauhaus'].label,
  mt3: VARIANTS['mitte-galerie'].label,
  ch1: 'Charlottenburg Opera',
  ch2: 'Charlottenburg Kudamm',
  ch3: 'Charlottenburg Villa',
  fh1: 'Friedrichshain Startup',
  fh2: 'Friedrichshain Terminal',
  fh3: 'Friedrichshain Deploy',
  sb1: 'Schöneberg Terracotta',
  sb2: 'Schöneberg Ochre',
  sb3: 'Schöneberg Sage',
  wd1: 'Wedding Concrete',
  wd2: 'Wedding Brick',
  wd3: 'Wedding Steel',
  tf1: 'Tempelhof Runway',
  tf2: 'Tempelhof Radar',
  tf3: 'Tempelhof Tower',
  tr1: 'Treptow Monolith',
  tr2: 'Treptow Ink',
  tr3: 'Treptow Blush',
};

async function setDarkMode(page, enabled) {
  // The page keeps its `isDark` in script scope, so the state is read off the
  // toggle it drives; `window.isDark` is undefined and would flip every call.
  const isDark = await page.evaluate(() =>
    document.getElementById('darkToggle').classList.contains('active'),
  );
  if (isDark !== enabled) {
    await page.evaluate(() => window.toggleDark());
    await page.waitForTimeout(500);
  }
}

async function checkCardContrast(page, cardId) {
  const results = await new AxeBuilder({ page })
    .include(`#${cardId}`)
    .withRules(['color-contrast'])
    .analyze();

  return results.violations;
}

function formatViolations(violations) {
  if (violations.length === 0) return [];

  return violations.flatMap((v) =>
    v.nodes.map((node) => ({
      rule: v.id,
      impact: node.impact,
      html: node.html.substring(0, 120),
      message: node.failureSummary?.split('\n')[1]?.trim() || v.description,
    })),
  );
}

// =====================================================
// TESTS: variants.html (Part 1 — 15 variants)
// =====================================================

test.describe('Part 1: variants.html', () => {
  test.describe('Light mode contrast', () => {
    for (const id of VARIANT_IDS_1) {
      test(`${VARIANT_NAMES[id]} — light mode has sufficient contrast`, async ({ page }) => {
        await page.goto(VARIANTS_PAGE);
        await setDarkMode(page, false);

        const violations = await checkCardContrast(page, id);
        const details = formatViolations(violations);

        if (details.length > 0) {
          console.log(`\n❌ ${VARIANT_NAMES[id]} (light) — ${details.length} contrast issues:`);
          details.forEach((d) => console.log(`   ${d.impact}: ${d.message}\n   HTML: ${d.html}`));
        }

        expect(violations, `${VARIANT_NAMES[id]} light mode has contrast violations`).toHaveLength(
          0,
        );
      });
    }
  });

  test.describe('Dark mode contrast', () => {
    for (const id of VARIANT_IDS_1) {
      test(`${VARIANT_NAMES[id]} — dark mode has sufficient contrast`, async ({ page }) => {
        await page.goto(VARIANTS_PAGE);
        await setDarkMode(page, true);

        const violations = await checkCardContrast(page, id);
        const details = formatViolations(violations);

        if (details.length > 0) {
          console.log(`\n❌ ${VARIANT_NAMES[id]} (dark) — ${details.length} contrast issues:`);
          details.forEach((d) => console.log(`   ${d.impact}: ${d.message}\n   HTML: ${d.html}`));
        }

        expect(violations, `${VARIANT_NAMES[id]} dark mode has contrast violations`).toHaveLength(
          0,
        );
      });
    }
  });
});

// =====================================================
// TESTS: variants-2.html (Part 2 — 15 variants)
// =====================================================

test.describe('Part 2: variants-2.html', () => {
  test.describe('Light mode contrast', () => {
    for (const id of VARIANT_IDS_2) {
      test(`${VARIANT_NAMES[id]} — light mode has sufficient contrast`, async ({ page }) => {
        await page.goto(VARIANTS_2_PAGE);
        await setDarkMode(page, false);

        const violations = await checkCardContrast(page, id);
        const details = formatViolations(violations);

        if (details.length > 0) {
          console.log(`\n❌ ${VARIANT_NAMES[id]} (light) — ${details.length} contrast issues:`);
          details.forEach((d) => console.log(`   ${d.impact}: ${d.message}\n   HTML: ${d.html}`));
        }

        expect(violations, `${VARIANT_NAMES[id]} light mode has contrast violations`).toHaveLength(
          0,
        );
      });
    }
  });

  test.describe('Dark mode contrast', () => {
    for (const id of VARIANT_IDS_2) {
      test(`${VARIANT_NAMES[id]} — dark mode has sufficient contrast`, async ({ page }) => {
        await page.goto(VARIANTS_2_PAGE);
        await setDarkMode(page, true);

        const violations = await checkCardContrast(page, id);
        const details = formatViolations(violations);

        if (details.length > 0) {
          console.log(`\n❌ ${VARIANT_NAMES[id]} (dark) — ${details.length} contrast issues:`);
          details.forEach((d) => console.log(`   ${d.impact}: ${d.message}\n   HTML: ${d.html}`));
        }

        expect(violations, `${VARIANT_NAMES[id]} dark mode has contrast violations`).toHaveLength(
          0,
        );
      });
    }
  });
});

// =====================================================
// FULL PAGE axe scan (catches issues beyond contrast)
// =====================================================

test.describe('Full accessibility audit', () => {
  test('variants.html — light mode full a11y', async ({ page }) => {
    await page.goto(VARIANTS_PAGE);

    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();

    const contrastIssues = results.violations.filter((v) => v.id === 'color-contrast');
    const otherIssues = results.violations.filter((v) => v.id !== 'color-contrast');

    if (contrastIssues.length > 0) {
      const totalNodes = contrastIssues.reduce((sum, v) => sum + v.nodes.length, 0);
      console.log(`\n⚠️  Light mode: ${totalNodes} contrast issues across all variants`);
    }
    if (otherIssues.length > 0) {
      console.log(`\n⚠️  Light mode: ${otherIssues.length} other a11y issues:`);
      otherIssues.forEach((v) =>
        console.log(`   - ${v.id} (${v.nodes.length} instances): ${v.description}`),
      );
    }

    // Only assert on non-contrast issues (contrast is tested per-card above)
    expect(otherIssues).toHaveLength(0);
  });

  test('variants.html — dark mode full a11y', async ({ page }) => {
    await page.goto(VARIANTS_PAGE);
    await setDarkMode(page, true);

    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();

    const contrastIssues = results.violations.filter((v) => v.id === 'color-contrast');
    const otherIssues = results.violations.filter((v) => v.id !== 'color-contrast');

    if (contrastIssues.length > 0) {
      const totalNodes = contrastIssues.reduce((sum, v) => sum + v.nodes.length, 0);
      console.log(`\n⚠️  Dark mode: ${totalNodes} contrast issues across all variants`);
    }
    if (otherIssues.length > 0) {
      console.log(`\n⚠️  Dark mode: ${otherIssues.length} other a11y issues:`);
      otherIssues.forEach((v) =>
        console.log(`   - ${v.id} (${v.nodes.length} instances): ${v.description}`),
      );
    }

    expect(otherIssues).toHaveLength(0);
  });
});

// =====================================================
// Gallery chrome: everything outside the variant cards
// =====================================================

test.describe('Gallery chrome contrast', () => {
  for (const path of [VARIANTS_PAGE, VARIANTS_2_PAGE]) {
    for (const dark of [false, true]) {
      test(`${path} — ${dark ? 'dark' : 'light'} chrome has sufficient contrast`, async ({
        page,
      }) => {
        await page.goto(path);
        await setDarkMode(page, dark);
        // Variant cards carry two-letter-plus-digit ids and are checked per card above.
        const cardIds = await page.evaluate(() =>
          [...document.querySelectorAll('[id]')]
            .map((el) => el.id)
            .filter((id) => /^[a-z]{2}\d$/.test(id)),
        );
        let axe = new AxeBuilder({ page }).withRules(['color-contrast']);
        for (const id of cardIds) axe = axe.exclude(`#${id}`);
        const { violations } = await axe.analyze();
        const details = formatViolations(violations);
        details.forEach((d) => console.log(`   ${d.message}\n   HTML: ${d.html}`));
        expect(details, `${path} gallery chrome contrast`).toHaveLength(0);
      });
    }
  }
});

// =====================================================
// District and concept pages: full WCAG A/AA audit
// =====================================================

const mockupPages = (dir) =>
  readdirSync(new URL(`../mockups/${dir}`, import.meta.url))
    .filter((f) => f.endsWith('.html'))
    .map((f) => `/${dir}/${f}`);

test.describe('District and concept pages', () => {
  for (const path of [...mockupPages('districts'), ...mockupPages('concepts')]) {
    test(`${path} passes axe in every mode it offers`, async ({ page }) => {
      await page.goto(path);
      // Pages without a dark toggle only have a light mode.
      const modes = (await page.locator('#darkToggle').count()) > 0 ? [false, true] : [false];
      for (const dark of modes) {
        if (dark) await setDarkMode(page, true);
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa'])
          .analyze();
        const details = formatViolations(violations);
        details.forEach((d) => console.log(`   ${d.rule}: ${d.message}\n   HTML: ${d.html}`));
        expect(details, `${path} ${dark ? 'dark' : 'light'}`).toHaveLength(0);
      }
    });
  }
});

test('color choices preserve the district layout', async ({ page }) => {
  for (const [family, district] of [
    ['nk', '01-neukoelln'],
    ['pb', '02-prenzlauer-berg'],
    ['mt', '04-mitte'],
  ]) {
    for (const path of [VARIANTS_PAGE, `/districts/${district}.html`]) {
      await page.goto(path);
      for (const dark of [false, true]) {
        await setDarkMode(page, dark);
        const layouts = await page.locator(`.variant-card.${family}`).evaluateAll((cards) =>
          cards.map((card) =>
            [card, ...card.querySelectorAll('*')].map((element) => {
              const style = getComputedStyle(element);
              return [
                element.tagName,
                style.fontFamily,
                style.fontSize,
                style.fontWeight,
                style.borderRadius,
                style.borderWidth,
                style.padding,
                style.margin,
                style.display,
                style.boxShadow.replace(/rgba?\([^)]+\)/g, 'color'),
              ];
            }),
          ),
        );
        expect(layouts).toHaveLength(3);
        expect(layouts[1], `${path} / ${family} / ${dark}`).toEqual(layouts[0]);
        expect(layouts[2], `${path} / ${family} / ${dark}`).toEqual(layouts[0]);
      }
    }
  }
});
