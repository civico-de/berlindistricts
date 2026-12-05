import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { addFixtureStyles } from './lib/fixture-styles';
import { DARK_MODES, FAMILIES, STREAM_META } from './lib/catalog';
import { THEME_BASES, VARIANTS } from './lib/stream-definitions';

const { values } = parseArgs({
  options: {
    palette: { type: 'string' },
    mode: { type: 'string', default: 'light' },
    fixture: { type: 'string' },
    output: { type: 'string' },
  },
});
const root = fileURLToPath(new URL('../', import.meta.url));
const mode = DARK_MODES.find((name) => name === values.mode);
if (!mode) throw new Error('--mode must be light or dark');
const streams = values.palette
  ? STREAM_META.filter((stream) => stream.id === values.palette)
  : FAMILIES.map((family) => family.streams[0]);
if (!streams.length) {
  throw new Error(
    `Unknown palette. Choose from ${STREAM_META.map((stream) => stream.id).join(', ')}`,
  );
}
const fixture = resolve(values.fixture ?? resolve(root, 'scripts/fixtures/membership-types.html'));
const output = resolve(values.output ?? resolve(root, 'docs/images'));

// The browser reads fixture assets from one offline origin, including relative CSS and fonts.
const origin = 'https://gallery.invalid';
const fixturePath = relative(root, fixture);
const fixtureURL = fixturePath.startsWith('..' + sep)
  ? new URL('/fixture/' + encodeURIComponent(basename(fixture)), origin)
  : new URL('/repo/' + fixturePath.split(sep).map(encodeURIComponent).join('/'), origin);

const browser = await chromium.launch();
const images = new Map<string, Buffer>();
try {
  for (const stream of streams) {
    const context = await browser.newContext({
      viewport: { width: 1120, height: 640 },
      colorScheme: mode,
      locale: 'en-US',
    });
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      const [, scope, ...parts] = url.pathname.split('/').map(decodeURIComponent);
      const base = scope === 'repo' ? root : scope === 'fixture' ? dirname(fixture) : undefined;
      if (!base || parts.some((part) => part === '..' || part.includes('/'))) return route.abort();
      try {
        await route.fulfill({ path: resolve(base, ...parts) });
      } catch {
        await route.abort();
      }
    });
    await context.routeWebSocket(/.*/, (socket) => socket.close());
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('requestfailed', (request) => errors.push(request.url()));
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(fixtureURL.href);
    const family = VARIANTS[stream.id].base;
    await addFixtureStyles(page, stream.id, 'light');
    if (mode === 'dark') await addFixtureStyles(page, stream.id, 'dark');
    const fontPath = THEME_BASES[family].fontFaces.length
      ? `/repo/streams/${family}/fonts.css`
      : '/repo/mockups/assets/fonts/fonts.css';
    await page.addStyleTag({ url: new URL(fontPath, origin).href });
    await page.evaluate(() => document.fonts.ready);
    const audit = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    if (audit.violations.length) {
      const reasons = audit.violations.flatMap((rule) =>
        rule.nodes.map((node) => node.failureSummary),
      );
      throw new Error(`${stream.label} ${mode}: ${reasons.join('\n')}`);
    }
    if (!audit.passes.some((rule) => rule.id === 'color-contrast')) {
      throw new Error(`No text contrast verified in ${fixture}`);
    }
    if (errors.length) throw new Error(errors.join('\n'));
    const stem = values.palette ? stream.id : family;
    const file = `${stem}${mode === 'dark' ? '-dark' : ''}.png`;
    images.set(file, await page.screenshot({ animations: 'disabled', fullPage: true }));
    await context.close();
  }
} finally {
  await browser.close();
}
await mkdir(output, { recursive: true });
for (const [file, image] of images) {
  await writeFile(resolve(output, file), image);
  console.log(resolve(output, file));
}
