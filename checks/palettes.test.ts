import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { generateDarkCSS, generateMainCSS } from '../scripts/lib/generate-css';
import { THEME_BASES, VARIANTS } from '../scripts/lib/stream-definitions';
import { parseColor } from './lib/color';

describe('district color choices', () => {
  for (const family of Object.keys(THEME_BASES)) {
    test(`${family} shares one design across its colors`, () => {
      const choices = Object.values(VARIANTS).filter((choice) => choice.base === family);
      assert.equal(choices.length, 3);
      const reference = choices[0];
      for (const choice of choices) {
        for (const value of [...Object.values(choice.light), ...Object.values(choice.dark)]) {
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
