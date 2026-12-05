#!/usr/bin/env bun
/**
 * Build: generate streams/ + managed/ from the definitions, then
 * validate every stream CSS file with Lightning CSS against the
 * browser targets (parse errors and target warnings fail the build).
 *
 * Usage: npm run build   (alias: npm run generate)
 */

import browserslist from 'browserslist';
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { browserslistToTargets, transform } from 'lightningcss';
import { STREAMS_DIR } from '../checks/lib/paths';
import { writeStreams } from './lib/build-streams';
import { errorMessage } from './lib/errors';
import { checkFeedBuild } from './lib/check-feed-build';

checkFeedBuild();
writeStreams();

console.log('\nValidating CSS with Lightning CSS…');
const targets = browserslistToTargets(browserslist('defaults'));

let errors = 0;
let warnings = 0;
let files = 0;

for (const dir of readdirSync(STREAMS_DIR)) {
  const streamDir = join(STREAMS_DIR, dir);
  if (!statSync(streamDir).isDirectory()) continue;
  for (const file of readdirSync(streamDir).filter((f) => f.endsWith('.css'))) {
    const path = join(streamDir, file);
    files++;
    try {
      const result = transform({
        filename: `${dir}/${file}`,
        code: readFileSync(path),
        targets,
        errorRecovery: false,
        minify: false,
      });
      for (const w of result.warnings) {
        warnings++;
        console.warn(`  ⚠ ${dir}/${file} L${w.loc.line}: ${w.message}`);
      }
    } catch (e) {
      errors++;
      console.error(`  ✖ ${dir}/${file}: ${errorMessage(e)}`);
    }
  }
}

console.log(`\n${files} CSS files validated — ${errors} errors, ${warnings} warnings`);
process.exit(errors > 0 || warnings > 0 ? 1 : 0);
