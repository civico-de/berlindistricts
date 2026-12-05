import Axe from '@axe-core/playwright';
import { chromium, expect, type Page } from '@playwright/test';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { DARK_MODES, FAMILIES } from './lib/catalog';
import { BASE_URL, COMPOSE_PROJECT, login, preserveThemeSettings, setTheme } from './lib/civi';
import { VARIANTS } from './lib/stream-definitions';

const surfaces = [
  ['form', 'berlindistricts-demo'],
  ['directory', 'berlindistricts-searchkit'],
  ['searchkit', 'admin/search'],
  ['formbuilder', 'admin/afform'],
] as const;
type Surface = (typeof surfaces)[number][0];
const desktop = { width: 1366, height: 850 };
const mobile = { width: 390, height: 844 };
const loaded = { timeout: 20000 };

async function waitForSurface(page: Page, surface: Surface) {
  const root = page
    .locator(surface === 'form' || surface === 'directory' ? 'afreact-form' : 'afreact-builder')
    .first();
  if (surface === 'form') {
    await expect(root.locator('.afreact-form')).toHaveAttribute('aria-busy', 'false', loaded);
    const fields = [
      'first_name',
      'last_name',
      'email_primary.email',
      'gender_id',
      'birth_date',
      'preferred_communication_method',
      'do_not_email',
    ];
    for (const field of fields) {
      await expect(
        root.locator(`af-field[name="${field}"] :is(select, input:not([type=hidden]))`).first(),
      ).toBeVisible(loaded);
    }
    await expect(root.getByRole('button', { name: 'Create contact' })).toBeInViewport({ ratio: 1 });
  } else if (surface === 'searchkit') {
    await expect(root.locator('.crm-search-admin-search-listing tbody')).toHaveAttribute(
      'aria-busy',
      'false',
      loaded,
    );
  } else {
    const table = root.locator('table:visible').first();
    await expect(table).toHaveAttribute('aria-busy', 'false', loaded);
    await expect(table.locator('tbody td a').first()).toBeVisible(loaded);
    if (surface === 'directory') {
      for (const field of ['sort_name', 'address_primary.city', 'contact_type']) {
        await expect(
          root.locator(`af-field[name="${field}"] :is(select, input:not([type=hidden]))`).first(),
        ).toBeVisible(loaded);
      }
      await expect(table.locator('thead')).toBeInViewport({ ratio: 1 });
      await expect(root.getByRole('link', { name: 'Create a demo contact' })).toBeVisible(loaded);
      await expect(root.locator('.form-inline > span > label')).toHaveText(
        /^\d+ results?$/,
        loaded,
      );
    }
  }
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  return root;
}

function gallery() {
  const sections = [];
  for (const [surface, title] of [
    ['form', 'Contact form'],
    ['directory', 'Contact directory filters'],
  ]) {
    for (const mode of DARK_MODES) {
      const figures = FAMILIES.map(({ streams: [theme] }) => {
        const image = `${theme.id}-${mode}-${surface}.png`;
        return `<figure><figcaption>${theme.label}</figcaption><a href="${image}"><img src="${image}" alt="${title} in ${theme.label}, ${mode} mode. Open full size."></a></figure>`;
      });
      sections.push(
        `<section><h2>${title} · ${mode} mode</h2><div class="row">${figures.join('\n')}</div></section>`,
      );
    }
  }
  return readFileSync(join(import.meta.dirname, 'fixtures/afreact-gallery.html'), 'utf8').replace(
    '<!-- comparisons -->',
    sections.join('\n'),
  );
}

if (
  COMPOSE_PROJECT !== 'berlindistricts-afreact' ||
  new URL(BASE_URL).hostname !== 'berlindistricts-afreact.localhost'
) {
  throw new Error(
    'Run with CK_COMPOSE_PROJECT=berlindistricts-afreact on the local comparison instance.',
  );
}
const output = join(import.meta.dirname, '../design/afreact-comparison');
mkdirSync(output, { recursive: true });
const staging = mkdtempSync(join(output, '.capture-'));
const restore = preserveThemeSettings();
const browser = await chromium.launch();
const results = [];
try {
  const auth = await browser.newContext();
  await login(await auth.newPage());
  const storageState = await auth.storageState();
  await auth.close();
  for (const {
    streams: [theme],
  } of FAMILIES) {
    setTheme(theme.id);
    for (const mode of DARK_MODES) {
      const context = await browser.newContext({
        storageState,
        colorScheme: mode,
        reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      for (const [surface, path] of surfaces) {
        await page.setViewportSize(desktop);
        await page.goto(`${BASE_URL}/civicrm/${path}`);
        const root = await waitForSurface(page, surface);
        expect(
          await root.evaluate((el) =>
            getComputedStyle(el).getPropertyValue('--crm-page-bg-color').trim().toLowerCase(),
          ),
        ).toBe(VARIANTS[theme.id][mode].pageBg.toLowerCase());
        if (surface === 'form' || surface === 'directory') {
          // The directory image ends above the first contact record.
          const firstRow =
            surface === 'directory' ? await root.locator('tbody tr').first().boundingBox() : null;
          if (
            surface === 'directory' &&
            (!firstRow || firstRow.y <= 0 || firstRow.y > desktop.height)
          ) {
            throw new Error(
              'The directory toolbar and column headings must fit above the first record.',
            );
          }
          const clip = firstRow
            ? { x: 0, y: 0, width: desktop.width, height: Math.floor(firstRow.y) }
            : undefined;
          await page.screenshot({
            path: join(staging, `${theme.id}-${mode}-${surface}.png`),
            clip,
            animations: 'disabled',
          });
        }
        for (const viewport of [desktop, mobile]) {
          await page.setViewportSize(viewport);
          if (surface === 'form' || surface === 'directory') {
            const select = root.locator('af-field select:visible').first();
            const unusedWidth = await select.evaluate(
              (el) =>
                el.closest('af-field')!.getBoundingClientRect().width -
                el.getBoundingClientRect().width,
            );
            expect(
              Math.abs(unusedWidth),
              `${theme.label} ${surface} select width`,
            ).toBeLessThanOrEqual(1);
          }
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          const { violations } = await new Axe({ page })
            .include(await root.evaluate((el) => el.localName))
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
            .analyze();
          const issues = violations.map((v) => ({
            id: v.id,
            elements: v.nodes.map((n) => n.target),
          }));
          results.push({ theme: theme.id, mode, surface, width: viewport.width, overflow, issues });
          if (overflow || issues.length)
            console.error(
              theme.id,
              mode,
              surface,
              viewport.width,
              overflow,
              issues.map((v) => v.id),
            );
        }
      }
      await context.close();
    }
  }
  if (results.some((result) => result.overflow || result.issues.length))
    throw new Error('Comparison checks failed.');
  writeFileSync(join(staging, 'index.html'), gallery());
  writeFileSync(join(staging, 'checks.json'), JSON.stringify(results, null, 2));
  for (const file of readdirSync(staging)) renameSync(join(staging, file), join(output, file));
  console.log(
    `Captured 12 screenshots. Verified ${results.length} screen, theme, mode and viewport combinations.`,
  );
} finally {
  try {
    await browser.close();
  } finally {
    rmSync(staging, { recursive: true, force: true });
    restore();
  }
}
