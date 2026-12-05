import AxeBuilder from '@axe-core/playwright';
import {
  DARK_MODES,
  MEMBERSHIP_TYPES,
  MEMBERSHIP_TYPES_TABLE,
  STREAMS,
} from '../scripts/lib/catalog';
import { expect, test } from '@playwright/test';
import {
  assertInstanceUp,
  CRM_CONTENT_SELECTOR,
  flush,
  gotoAuthed,
  setFrontendDarkMode,
  resolveFixturePath,
  setTheme,
  waitForCiviCRM,
} from '../scripts/lib/civi';
import { compositeOver, contrastRatio, parseColor } from '../checks/lib/color';

/**
 * axe-core against the live instance, per stream × light/dark. Fails on
 * serious/critical violations; lesser impacts are logged.
 *
 * Run: playwright test tests/accessibility-live.spec.ts (dev stack must be up)
 */

const ICON_PAGES = [
  '/civicrm/dashboard?reset=1',
  '/civicrm/berlindistricts-searchkit',
  '/civicrm/contribute/search?reset=1&force=1',
  '/civicrm/contact/add?reset=1&ct=Individual',
];

// Slim page set — representative surfaces, not the full screenshot matrix
const PAGES = [
  MEMBERSHIP_TYPES,
  { name: 'dashboard', path: '/civicrm/dashboard?reset=1' },
  { name: 'new-contact', path: '/civicrm/contact/add?reset=1&ct=Individual' },
  { name: 'contact-view', path: '/civicrm/contact/view?reset=1&cid=2' },
  { name: 'contribution-search', path: '/civicrm/contribute/search?reset=1&force=1' },
  { name: 'afform-demo', path: '/civicrm/berlindistricts-demo', optional: true },
  {
    name: 'public-contribution',
    path: '/civicrm/contribute/transact?reset=1&id={demoContribution}',
    optional: true,
  },
];

function color(value: string) {
  const parsed = parseColor(value);
  if (!parsed) throw new Error(`unparseable computed colour: ${value}`);
  return parsed;
}

// Contrast of an ink over the ground stack collected from the element outwards
// up to the first opaque background, composited onto white.
function ratioOver(ink: string, grounds: string[], opacity = 1) {
  let ground = color('#fff');
  for (const g of [...grounds].reverse()) ground = compositeOver(color(g), ground);
  const fg = color(ink);
  return contrastRatio(compositeOver({ ...fg, a: fg.a * opacity }, ground), ground);
}

test.beforeAll(() => {
  assertInstanceUp();
});

for (const stream of STREAMS) {
  for (const darkMode of DARK_MODES) {
    test.describe(`${stream} — ${darkMode}`, () => {
      test.use({ colorScheme: darkMode });

      test.beforeAll(() => {
        setTheme(stream);
        setFrontendDarkMode(darkMode);
        flush();
      });

      test('personal account menu accessibility', async ({ page }) => {
        await gotoAuthed(page, MEMBERSHIP_TYPES.path);
        const selector = '#civicrm-menu > [data-name="berlinnavAccount"]';
        await page.locator(selector + ' > a').click();
        await expect(page.locator('#berlinnav-color-mode')).toBeVisible();
        const results = await new AxeBuilder({ page })
          .include(selector)
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze();
        expect(
          results.violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)]),
        ).toEqual([]);
      });

      test('sidebar flyouts align and mobile search remains readable', async ({ page }) => {
        await gotoAuthed(page, MEMBERSHIP_TYPES.path);
        await page.locator('#berlinnav-dark').evaluate((link: HTMLLinkElement, mode) => {
          link.media = mode === 'dark' ? 'all' : 'not all';
        }, darkMode);
        const menu = page.locator('#civicrm-menu');
        const account = menu.locator(':scope > [data-name="berlinnavAccount"]');
        const trigger = account.locator(':scope > a');
        for (const collapsed of [false, true]) {
          if (collapsed) {
            await page.locator('#berlinnav-toggle a').click();
            const overflow = await page
              .locator('#civicrm-menu-nav')
              .evaluate((el) => el.scrollWidth - el.clientWidth);
            expect(overflow).toBe(0);
          }
          await trigger.press('Enter');
          const flyout = account.locator(':scope > ul');
          await expect(flyout).toBeVisible();
          const edge = await menu.evaluate((el) => el.getBoundingClientRect().right);
          expect(Math.abs((await flyout.boundingBox())!.x - edge)).toBeLessThanOrEqual(1);
          await trigger.press('Escape');
        }
        await page.setViewportSize({ width: 390, height: 844 });
        await page.locator('label[for="crm-menubar-state"]').click();
        const search = menu.locator(':scope > [data-name="Search"] > a');
        await search.click();
        const finder = menu.locator('#crm-menubar-drilldown');
        await finder.click();
        await expect(finder).toBeFocused();
        await search.hover();
        const result = await new AxeBuilder({ page })
          .include('#civicrm-menu-nav')
          .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
          .analyze();
        expect(result.violations.map((v) => [v.id, v.nodes.map((node) => node.target)])).toEqual(
          [],
        );
        await menu.locator(':scope > [data-name="Home"] > a').press('Enter');
        await expect(page.locator('#civicrm-dashboard')).toBeVisible();
      });

      for (const pageDef of PAGES) {
        test(`axe: ${pageDef.name}`, async ({ page }) => {
          const path = resolveFixturePath(pageDef.path);
          if (!path) {
            test.skip(true, 'Demo fixture is missing');
            return;
          }
          await gotoAuthed(page, path);
          await waitForCiviCRM(page);

          const hasCrm = await page.locator(CRM_CONTENT_SELECTOR).count();
          if (hasCrm === 0 && pageDef.optional) {
            test.skip(true, `${pageDef.name}: route/fixture missing`);
            return;
          }

          if (pageDef === MEMBERSHIP_TYPES) {
            await expect(
              page.locator(MEMBERSHIP_TYPES_TABLE).getByRole('columnheader').last(),
            ).toBeVisible();
          }

          const scan = new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
            // Theme testing: scan the CiviCRM area, not CMS chrome
            .include('.crm-container');
          if (pageDef === MEMBERSHIP_TYPES) {
            scan.include('#civicrm-menu-nav');
          }
          const results = await scan.analyze();

          // Only CSS-influenced rules block; markup semantics are upstream's
          // (logged here, tracked in docs/upstream-issues.md).
          const themeRules = new Set([
            'color-contrast',
            'color-contrast-enhanced',
            'link-in-text-block',
            'link-in-text-block-style',
          ]);
          const serious = results.violations.filter(
            (v) => v.impact === 'serious' || v.impact === 'critical',
          );
          const blocking = serious.filter((v) => themeRules.has(v.id));
          const upstreamMarkup = serious.filter((v) => !themeRules.has(v.id));
          const minor = results.violations.filter((v) => !serious.includes(v));

          for (const v of upstreamMarkup) {
            console.log(
              `  (upstream-markup) ${stream}/${darkMode}/${pageDef.name}: ${v.id} — ${v.nodes.length} nodes — ${v.help}`,
            );
          }
          for (const v of minor) {
            console.log(
              `  (minor) ${stream}/${darkMode}/${pageDef.name}: ${v.id} — ${v.nodes.length} nodes`,
            );
          }
          if (blocking.length > 0) {
            console.log(
              JSON.stringify(
                blocking.map((v) => ({
                  id: v.id,
                  impact: v.impact,
                  help: v.help,
                  nodes: v.nodes.slice(0, 5).map((n) => ({
                    target: n.target.join(' '),
                    summary: n.failureSummary,
                  })),
                })),
                null,
                2,
              ),
            );
          }
          expect(blocking, `serious/critical axe violations on ${pageDef.name}`).toEqual([]);
        });
      }

      // axe cannot see focus indicators: tab to the first links and buttons in
      // the CiviCRM area; each must look different focused than unfocused.
      test('keyboard focus is visible', async ({ page }) => {
        await gotoAuthed(page, '/civicrm/contact/add?reset=1&ct=Individual');
        await waitForCiviCRM(page);
        await page.addStyleTag({ content: '* { transition: none !important; }' });
        const invisible: string[] = [];
        let checked = 0;
        for (let i = 0; i < 40 && checked < 12; i++) {
          await page.keyboard.press('Tab');
          const focus = await page.evaluate(() => {
            const el = document.activeElement;
            if (!(el instanceof HTMLElement) || !el.closest('.crm-container')) return null;
            if (!el.matches('a, button, [type="submit"]')) return null;
            const look = () => {
              const cs = getComputedStyle(el);
              const outline =
                cs.outlineStyle !== 'none' &&
                parseFloat(cs.outlineWidth) > 0 &&
                !/rgba\(.*, 0\)$|transparent/.test(cs.outlineColor)
                  ? `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`
                  : 'none';
              return [outline, cs.boxShadow, cs.borderColor, cs.backgroundColor].join(' | ');
            };
            const focused = look();
            el.blur();
            const unfocused = look();
            el.focus();
            return {
              el: `${el.tagName.toLowerCase()} "${el.textContent?.trim().slice(0, 30)}"`,
              visible: focused !== unfocused,
            };
          });
          if (!focus) continue;
          checked++;
          if (!focus.visible) invisible.push(focus.el);
        }
        expect(checked, 'no focusable link or button reached').toBeGreaterThan(0);
        expect(invisible, 'focus changes neither outline, shadow, border nor background').toEqual(
          [],
        );
      });

      // Below core's 768px breakpoint the menubar is a fixed overlay on top of the
      // page; any paint on it hides the page title.
      test('phone width: menubar overlay stays unpainted', async ({ page }) => {
        await page.setViewportSize({ width: 767, height: 844 });
        await gotoAuthed(page, '/civicrm/dashboard?reset=1');
        await waitForCiviCRM(page);
        const nav = page.locator('#civicrm-menu-nav');
        const box = await nav.boundingBox();
        expect(box?.height, 'menubar nav rendered').toBeGreaterThan(0);
        const paint = await nav.evaluate((el) => {
          const cs = getComputedStyle(el);
          const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;
          return {
            color: cs.backgroundColor,
            image: cs.backgroundImage,
            position: cs.position,
            shadow: cs.boxShadow,
            borders: sides
              .filter(
                (k) => cs[`border${k}Style`] !== 'none' && parseFloat(cs[`border${k}Width`]) > 0,
              )
              .map((k) => cs[`border${k}Color`]),
          };
        });
        expect(paint.position).toBe('fixed');
        expect({
          alpha: color(paint.color).a,
          image: paint.image,
          shadow: paint.shadow,
          visibleBorders: paint.borders.filter((c) => color(c).a > 0),
        }).toEqual({ alpha: 0, image: 'none', shadow: 'none', visibleBorders: [] });
      });

      // Forced-colors mode drops backgrounds and shadows; a button with text then
      // needs a border to read as a button.
      test('forced colors: text buttons keep a border', async ({ page }) => {
        await page.emulateMedia({ forcedColors: 'active' });
        const borderless: string[] = [];
        let checked = 0;
        for (const path of [
          '/civicrm/contact/add?reset=1&ct=Individual',
          '/civicrm/berlindistricts-searchkit',
        ]) {
          await gotoAuthed(page, path);
          await waitForCiviCRM(page);
          const buttons = await page.evaluate(() =>
            [
              ...document.querySelectorAll(
                '.crm-container :is(button, .btn, a.button, [type="submit"])',
              ),
            ]
              .map((el) => {
                const label = el.querySelector('.sr-only')?.textContent ?? '';
                const text =
                  el instanceof HTMLInputElement
                    ? el.value
                    : (el.textContent ?? '').replace(label, '');
                return { el, text: text.trim() };
              })
              .filter(({ el, text }) => {
                const r = el.getBoundingClientRect();
                return text !== '' && r.width > 0 && getComputedStyle(el).visibility === 'visible';
              })
              .map(({ el, text }) => {
                const cs = getComputedStyle(el);
                const sides = ['Top', 'Right', 'Bottom', 'Left'] as const;
                return {
                  el: `${el.tagName.toLowerCase()} "${text.slice(0, 30)}"`,
                  border: sides.every(
                    (k) =>
                      cs[`border${k}Style`] !== 'none' && parseFloat(cs[`border${k}Width`]) > 0,
                  ),
                  colors: sides.map((k) => cs[`border${k}Color`]),
                };
              }),
          );
          checked += buttons.length;
          borderless.push(
            ...buttons
              .filter((b) => !b.border || b.colors.some((c) => color(c).a === 0))
              .map((b) => `${path} ${b.el}`),
          );
        }
        expect(checked, 'no text button found').toBeGreaterThan(0);
        expect(borderless, 'text buttons without a border in forced-colors mode').toEqual([]);
      });

      // The datepicker renders outside .crm-container; disabled days are inactive
      // controls and exempt from contrast requirements.
      test('axe: open datepicker', async ({ page }) => {
        await gotoAuthed(page, '/civicrm/contact/add?reset=1&ct=Individual');
        await waitForCiviCRM(page);
        await page.getByText('Demographics', { exact: true }).click();
        await page.locator('input.crm-form-date').first().click();
        await page.locator('#ui-datepicker-div td.ui-datepicker-today').waitFor();
        await page.mouse.move(0, 0);
        const results = await new AxeBuilder({ page })
          .withRules(['color-contrast'])
          .include('#ui-datepicker-div')
          .exclude('#ui-datepicker-div .ui-datepicker-unselectable')
          .analyze();
        const nodes = results.violations.flatMap((v) =>
          v.nodes.map((n) => `${n.target.join(' ')}: ${n.any[0]?.message ?? v.help}`),
        );
        expect(nodes, 'contrast violations in the open datepicker').toEqual([]);
      });

      test('contact activity results scroll inside the panel and keep the filters and pager in view', async ({
        page,
      }) => {
        await gotoAuthed(page, '/civicrm/contact/view?reset=1&cid=3');
        await page.locator('#tab_activity > a').click();
        const activity = page.locator('#mainTabContainer .crm-activity-selector-activity');
        const table = activity.locator('table.dataTable');
        await expect(table.locator('tbody tr').first()).toBeVisible();
        const results = activity.locator('.dataTables_wrapper');
        await activity.locator('#activity_date_time_relative').selectOption('0', { force: true });
        for (const width of [1440, 1024, 768, 390, 320]) {
          await page.setViewportSize({ width, height: 900 });
          const fits = await activity.evaluate((el) => {
            const panel = el.closest('.ui-tabs-panel')!;
            const filters = el.querySelector('.activity-search-options')!;
            return [document.documentElement, panel, filters].every(
              (n) => n.scrollWidth <= n.clientWidth + 1,
            );
          });
          expect(fits).toBe(true);
        }
        const scrolled = await results.evaluate((el) => {
          el.scrollLeft = el.scrollWidth;
          const area = el.getBoundingClientRect();
          const last = el.querySelector('thead th:last-child')!.getBoundingClientRect();
          const pagers = [
            ...el.querySelectorAll('.crm-datatable-pager-top, .crm-datatable-pager-bottom'),
          ];
          return {
            moved: el.scrollLeft > 0,
            lastColumnVisible: last.left >= area.left - 1 && last.right <= area.right + 2,
            pagersFit:
              pagers.length === 2 &&
              pagers.every((n) => {
                const box = n.getBoundingClientRect();
                return (
                  box.left >= area.left - 1 &&
                  box.right <= area.right + 1 &&
                  n.scrollWidth <= n.clientWidth + 1
                );
              }),
          };
        });
        expect(scrolled).toEqual({ moved: true, lastColumnVisible: true, pagersFit: true });
      });

      test('tab bars size to their labels, wrap and preserve contact keyboard navigation', async ({
        page,
      }) => {
        for (const [path, selector] of [
          ['/civicrm/contact/view?reset=1&cid=2', '#mainTabContainer > .crm-contact-tabs-list'],
          ['/civicrm/admin/afform', '.nav.nav-tabs.crm-tab-list'],
        ]) {
          await gotoAuthed(page, path);
          await page.locator('#berlinnav-dark').evaluate((link: HTMLLinkElement, mode) => {
            link.media = mode === 'dark' ? 'all' : 'not all';
          }, darkMode);
          const list = page.locator(selector).first();
          await expect(list).toHaveCSS('display', 'flex');
          const firstTab = list.locator(':scope > li').first();
          const label = firstTab.locator('a').first();
          const changeLabel = (text: string) =>
            label.evaluate((link, value) => {
              const parent = link.querySelector('span:not(.badge)') ?? link;
              const node = [...parent.childNodes].find(
                (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
              );
              if (!node) throw new Error('Missing tab label');
              const original = node.textContent!;
              node.textContent = value;
              return original;
            }, text);
          await page.setViewportSize({ width: 1440, height: 900 });
          const original = await changeLabel('Kurz');
          const tabWidth = () => firstTab.evaluate((tab) => tab.getBoundingClientRect().width);
          const shortWidth = await tabWidth();
          await changeLabel('Kurze Liste');
          const mediumWidth = await tabWidth();
          expect(mediumWidth).toBeGreaterThan(shortWidth);
          expect(mediumWidth).toBeLessThan(2 * shortWidth);
          await changeLabel('Veranstaltungsteilnahmen und Mitgliedschaftsanträge im Überblick');
          expect(await tabWidth()).toBeGreaterThan(2 * shortWidth);

          for (const width of [320, 390, 1440]) {
            await page.setViewportSize({ width, height: 900 });
            await expect
              .poll(() =>
                list.evaluate((el) => {
                  const items = [...el.querySelectorAll(':scope > li')].filter(
                    (tab) => tab.getClientRects().length,
                  );
                  const style = getComputedStyle(el);
                  const gap = parseFloat(style.columnGap) || 0;
                  const boxes = items.map((tab) => tab.getBoundingClientRect());
                  return {
                    aligned: boxes.every(
                      (box, i) =>
                        !i ||
                        box.top !== boxes[i - 1].top ||
                        Math.abs(box.left - boxes[i - 1].right - gap) < 1,
                    ),
                    inOrder: boxes.every(
                      (box, i) =>
                        !i ||
                        box.top > boxes[i - 1].top ||
                        (box.top === boxes[i - 1].top && box.left > boxes[i - 1].left),
                    ),
                    wraps: innerWidth !== 320 || boxes.at(-1)!.top > boxes[0].top,
                    fits:
                      el.scrollWidth <= el.clientWidth + 1 &&
                      boxes.every((box) => box.right <= innerWidth + 1) &&
                      items.every((tab) => tab.scrollWidth <= tab.clientWidth + 1),
                  };
                }),
              )
              .toEqual({ aligned: true, inOrder: true, wraps: true, fits: true });
          }
          await changeLabel('Kurz');
          await expect.poll(tabWidth).toBeCloseTo(shortWidth, 0);
          await changeLabel(original);
          await page.setViewportSize({ width: 390, height: 900 });
          if (path.includes('/contact/')) {
            const tabs = list.getByRole('tab');
            for (const tab of await tabs.all()) await expect(tab.locator('a > span')).toBeVisible();
            await tabs.first().press('ArrowRight');
            await expect(tabs.nth(1)).toBeFocused();
            await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
          }
          const results = await new AxeBuilder({ page })
            .include(selector)
            .withRules(['color-contrast'])
            .analyze();
          expect(results.violations.map((v) => v.nodes.map((n) => n.target))).toEqual([]);
        }
      });

      // axe skips tab counts as too short to judge; measure the badge on the
      // active tab, whose ground is the tab's own paint.
      test('active tab count reaches 4.5:1', async ({ page }) => {
        await gotoAuthed(page, '/civicrm/contact/view?reset=1&cid=2');
        await waitForCiviCRM(page);
        const tab = page
          .locator('#mainTabContainer li.crm-tab-button:not(.crm-count-0)')
          .filter({ has: page.locator('a em') })
          .first();
        await tab.locator('a').click();
        await expect(tab).toHaveClass(/ui-tabs-active/);
        await page.mouse.move(0, 0);
        const badge = await tab.locator('a em').evaluate((el) => {
          const grounds: string[] = [];
          for (let h: Element | null = el; h; h = h.parentElement) {
            const bg = getComputedStyle(h).backgroundColor;
            grounds.push(bg);
            if (/^rgb\(/.test(bg)) break;
          }
          return { ink: getComputedStyle(el).color, grounds };
        });
        expect(
          ratioOver(badge.ink, badge.grounds),
          `${badge.ink} on ${badge.grounds.join(' > ')}`,
        ).toBeGreaterThanOrEqual(4.5);
      });

      // axe does not check ::placeholder; placeholder text is text and needs 4.5:1.
      test('placeholders reach 4.5:1', async ({ page }) => {
        await gotoAuthed(page, '/civicrm/contact/add?reset=1&ct=Individual');
        await waitForCiviCRM(page);
        const fields = await page.evaluate(() =>
          [...document.querySelectorAll('.crm-container input[placeholder]:not([placeholder=""])')]
            .filter((el) => el.getBoundingClientRect().width > 0)
            .map((el) => {
              const grounds: string[] = [];
              for (let h: Element | null = el; h; h = h.parentElement) {
                const bg = getComputedStyle(h).backgroundColor;
                grounds.push(bg);
                if (/^rgb\(/.test(bg)) break;
              }
              const placeholder = getComputedStyle(el, '::placeholder');
              return {
                el: `input[name="${el.getAttribute('name')}"]`,
                ink: placeholder.color,
                opacity: parseFloat(placeholder.opacity),
                grounds,
              };
            }),
        );
        const low: string[] = [];
        for (const f of fields) {
          const ratio = ratioOver(f.ink, f.grounds, f.opacity);
          if (ratio < 4.5) low.push(`${f.el}: ${f.ink} = ${ratio.toFixed(2)}:1`);
        }
        expect(fields.length, 'no field with a placeholder found').toBeGreaterThan(0);
        expect(low, 'placeholders below 4.5:1').toEqual([]);
      });

      // A checked checkbox is filled with its accent-color; WCAG 1.4.11 asks 3:1
      // against the ground, including select-all boxes in table headers.
      test('checked checkboxes reach 3:1', async ({ page }) => {
        await gotoAuthed(page, '/civicrm/contact/search?reset=1&force=1');
        await waitForCiviCRM(page);
        // Select-all checks the header box and every row.
        await page.locator('.crm-container th input[type="checkbox"]:visible').first().check();
        const boxes = await page.evaluate(() =>
          [...document.querySelectorAll('.crm-container input[type="checkbox"]:checked')]
            .filter((el) => el.getBoundingClientRect().width > 0)
            .map((el) => {
              const grounds: string[] = [];
              for (let h = el.parentElement; h; h = h.parentElement) {
                const bg = getComputedStyle(h).backgroundColor;
                grounds.push(bg);
                if (/^rgb\(/.test(bg)) break;
              }
              return {
                el: `${el.closest('th') ? 'th' : 'td'} #${el.id || el.getAttribute('name')}`,
                fill: getComputedStyle(el).accentColor,
                grounds,
              };
            }),
        );
        const low: string[] = [];
        for (const b of boxes) {
          const ratio = ratioOver(b.fill, b.grounds);
          if (ratio < 3) low.push(`${b.el}: ${b.fill} = ${ratio.toFixed(2)}:1`);
        }
        expect(
          boxes.some((b) => b.el.startsWith('th')),
          'header checkbox not checked',
        ).toBe(true);
        expect(
          boxes.some((b) => b.el.startsWith('td')),
          'no row checkbox checked',
        ).toBe(true);
        expect(low, 'checked checkboxes below 3:1').toEqual([]);
      });

      // axe skips icon-only controls; WCAG 1.4.11 asks 3:1 for the icon against
      // its ground, composited through translucent ancestors. Disabled ones are exempt.
      test('icon-only controls reach 3:1', async ({ page }) => {
        const low: string[] = [];
        let checked = 0;
        for (const path of ICON_PAGES) {
          await gotoAuthed(page, path);
          await waitForCiviCRM(page);
          const controls = await page.evaluate(() =>
            [...document.querySelectorAll('.crm-container a, .crm-container button')]
              .filter((el) => {
                const r = el.getBoundingClientRect();
                const label = el.querySelector('.sr-only')?.textContent?.trim() ?? '';
                const visibleText = el.textContent?.replace(label, '').replace(/\s/g, '') ?? '';
                return (
                  (el.querySelector('i.crm-i') !== null || el.matches('a.helpicon')) &&
                  visibleText === '' &&
                  r.width > 0 &&
                  r.height > 0 &&
                  getComputedStyle(el).visibility === 'visible' &&
                  !el.matches(':disabled, [aria-disabled="true"], .disabled')
                );
              })
              .map((el) => {
                const grounds: string[] = [];
                for (let h: Element | null = el; h; h = h.parentElement) {
                  const bg = getComputedStyle(h).backgroundColor;
                  grounds.push(bg);
                  if (/^rgb\(/.test(bg)) break;
                }
                const icon = el.querySelector('i.crm-i');
                const name = el.getAttribute('title') ?? el.getAttribute('aria-label') ?? '';
                return {
                  el: `${el.tagName.toLowerCase()}.${el.className.split(' ')[0]} "${name}"`,
                  ink: icon ? getComputedStyle(icon).color : getComputedStyle(el, '::before').color,
                  grounds,
                };
              }),
          );
          for (const c of controls) {
            const ratio = ratioOver(c.ink, c.grounds);
            checked++;
            if (ratio < 3) low.push(`${path} ${c.el}: ${c.ink} = ${ratio.toFixed(2)}:1`);
          }
        }
        expect(checked, 'no icon-only control found').toBeGreaterThan(0);
        expect(low, 'icon-only controls below 3:1').toEqual([]);
      });
    });
  }
}
