import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { FAMILIES, STREAMS } from '../scripts/lib/catalog';
import { generateDarkCSS, generateMainCSS } from '../scripts/lib/generate-css';
import { THEME_BASES, VARIANTS } from '../scripts/lib/stream-definitions';
import { parseColor } from './lib/color';

await describe('district color choices', async () => {
  await test('the catalog and installed selector share the default and district order', () => {
    assert.deepEqual(
      FAMILIES.map(({ label }) => label),
      ['Mitte', 'Prenzlauer Berg', 'Neukölln'],
    );
    assert.equal(FAMILIES[0].streams[0].label, 'Mitte · Sage');
    const paletteOrder = readFileSync(
      new URL('../streams/palette-order.php', import.meta.url),
      'utf8',
    );
    const registered = [...paletteOrder.matchAll(/^  '([\w-]+)',$/gm)].map((match) => match[1]);
    assert.deepEqual(registered, STREAMS);
  });

  for (const [family, { fontFaces }] of Object.entries(THEME_BASES)) {
    if (fontFaces.length) {
      await test(`${family} declares the bundled WOFF2 faces used by its stylesheet`, () => {
        const directory = new URL(`../streams/${family}/`, import.meta.url);
        const css = readFileSync(new URL('fonts.css', directory), 'utf8');
        const urls = [...css.matchAll(/url\('([^']+)'\)/g)].map((match) => match[1]);
        assert.deepEqual(urls.sort(), fontFaces.map(({ file }) => `fonts/${file}`).sort());
        for (const url of urls) {
          assert.equal(readFileSync(new URL(url, directory)).toString('ascii', 0, 4), 'wOF2', url);
        }
      });
    }

    await test(`${family} shares one design across its colors`, () => {
      const choices = Object.values(VARIANTS).filter((choice) => choice.base === family);
      assert.equal(choices.length, 3);
      const reference = choices[0];
      for (const choice of choices) {
        const colors = [choice.light, choice.dark].flatMap((palette) =>
          Object.values<string>({ ...palette }),
        );
        for (const value of colors) {
          assert.ok(parseColor(value), value);
        }
        // Identical palettes and CSS header metadata must produce identical styles.
        const normalized = {
          ...choice,
          label: reference.label,
          description: reference.description,
          light: reference.light,
          dark: reference.dark,
        };
        assert.equal(generateMainCSS(normalized), generateMainCSS(reference));
        assert.equal(generateDarkCSS(normalized), generateDarkCSS(reference));
      }
    });
  }
});
