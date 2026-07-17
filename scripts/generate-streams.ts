#!/usr/bin/env tsx

/**
 * Berlin Streams Generator
 *
 * Generates complete _main.css and _dark.css for all stream variants
 * from shared theme bases + color palettes (scripts/lib/stream-definitions.ts).
 *
 * Usage: npm run generate
 */

import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { THEME_BASES, VARIANTS } from './lib/stream-definitions';
import {
  generateDarkCSS,
  generateMainCSS,
  generateManagedEntity,
  managedClassName,
} from './lib/generate-css';

const __dirname = dirname(fileURLToPath(import.meta.url));
const STREAMS_DIR = resolve(__dirname, '../streams');
const MANAGED_DIR = resolve(__dirname, '../managed');

let generated = 0;

for (const [variantId, variant] of Object.entries(VARIANTS)) {
  const streamDir = join(STREAMS_DIR, variantId);
  const fontsDir = join(streamDir, 'fonts');

  mkdirSync(streamDir, { recursive: true });

  // If variant uses fonts, create fonts dir and copy from base stream
  const base = THEME_BASES[variant.base];
  if (base.fontFaces.length > 0) {
    mkdirSync(fontsDir, { recursive: true });
    const baseStreamDir = join(STREAMS_DIR, variant.base, 'fonts');
    if (existsSync(baseStreamDir)) {
      for (const ff of base.fontFaces) {
        const src = join(baseStreamDir, ff.file);
        const dst = join(fontsDir, ff.file);
        if (existsSync(src) && !existsSync(dst)) {
          copyFileSync(src, dst);
        }
      }
    }
  }

  const mainCSS = generateMainCSS(variant);
  const darkCSS = generateDarkCSS(variant);

  if (variant.handcraftedMain) {
    console.log(`⏭  ${variantId}: _main.css is hand-maintained, not overwritten`);
  } else {
    writeFileSync(join(streamDir, '_main.css'), mainCSS);
  }
  writeFileSync(join(streamDir, '_dark.css'), darkCSS);

  const mgd = generateManagedEntity(variantId, variant);
  writeFileSync(join(MANAGED_DIR, `RiverleaStream_${managedClassName(variantId)}.mgd.php`), mgd);

  generated++;
  const mainVarCount = (mainCSS.match(/--crm-/g) || []).length;
  const darkVarCount = (darkCSS.match(/--crm-/g) || []).length;
  console.log(`✅ ${variantId}: ${mainVarCount} light vars, ${darkVarCount} dark vars`);
}

console.log(`\nGenerated ${generated} streams`);
