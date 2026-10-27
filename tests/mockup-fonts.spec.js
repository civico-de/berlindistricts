// @ts-check
import { test, expect } from '@playwright/test';

/**
 * The mockups must render from vendored fonts alone: no external request, and
 * every declared family actually loaded (a fallback would skew the contrast specs).
 */

const PAGES = [
  {
    path: '/variants.html',
    families: ['Inter', 'IBM Plex Sans', 'IBM Plex Mono', 'Geist', 'Playfair Display'],
  },
  {
    path: '/concepts/03-neukoelln.html',
    families: ['Manrope', 'IBM Plex Mono', 'Bricolage Grotesque', 'DM Sans'],
  },
  { path: '/districts/10-treptow.html', families: ['Source Serif 4', 'Source Sans 3'] },
];

for (const { path, families } of PAGES) {
  test(`${path} loads only local resources`, async ({ page }) => {
    const external = [];
    page.on('request', (request) => {
      const url = request.url();
      if (!/^(http:\/\/localhost:8787\/|data:|blob:)/.test(url)) external.push(url);
    });

    const response = await page.goto(path, { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);
    expect(external).toEqual([]);
  });

  test(`${path} renders with its vendored families`, async ({ page }) => {
    await page.goto(path);
    // Faces are lazy: nothing downloads until the family is asked for.
    const loaded = await page.evaluate(async (wanted) => {
      await Promise.all(wanted.map((family) => document.fonts.load(`400 16px "${family}"`)));
      await document.fonts.ready;
      return wanted.filter((family) => document.fonts.check(`400 16px "${family}"`));
    }, families);

    expect(loaded).toEqual(families);
  });
}
