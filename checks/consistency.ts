/**
 * Consistency check: the four places a stream must be wired up agree
 * with each other:
 *
 *   scripts/lib/stream-definitions.ts  (VARIANTS)
 *   streams/<id>/                      (_main.css, _dark.css, fonts)
 *   managed/RiverleaStream_*.mgd.php   (registration)
 *   streams/fontmap.php                (generated map for the fonts hook)
 */

import { existsSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { THEME_BASES, VARIANTS } from '../scripts/lib/stream-definitions';
import { managedClassName } from '../scripts/lib/generate-css';
import { listStreams, readStream } from './lib/css-vars';
import { MANAGED_DIR, REPO_ROOT } from './lib/paths';
import { finding, type CheckResult, type Finding } from './lib/report';

function parseFontMap(): Map<string, string> {
  const map = new Map<string, string>();
  const file = resolve(REPO_ROOT, 'streams/fontmap.php');
  if (!existsSync(file)) {
    return map; // reported below via missing font-map entries
  }
  const php = readFileSync(file, 'utf8');
  const regex = /'([\w-]+)'\s*=>\s*'(streams\/[^']+)'/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(php)) !== null) {
    map.set(m[1], m[2]);
  }
  return map;
}

export function run(): CheckResult {
  const findings: Finding[] = [];
  const streamDirs = new Set(listStreams());
  const variantIds = new Set(Object.keys(VARIANTS));
  const fontMap = parseFontMap();

  // Definitions ↔ stream directories
  for (const id of variantIds) {
    if (!streamDirs.has(id)) {
      findings.push(
        finding(
          'error',
          id,
          'Variant defined in stream-definitions.ts but streams/ directory missing — run npm run generate',
        ),
      );
    }
  }
  for (const id of streamDirs) {
    if (!variantIds.has(id)) {
      findings.push(
        finding(
          'warn',
          id,
          'streams/ directory exists but variant is not in stream-definitions.ts (orphan — generator and checks will not maintain it)',
        ),
      );
    }
  }

  for (const [id, variant] of Object.entries(VARIANTS)) {
    // Managed record exists and registers the right stream name
    const mgdFile = join(MANAGED_DIR, `RiverleaStream_${managedClassName(id)}.mgd.php`);
    if (!existsSync(mgdFile)) {
      findings.push(finding('error', id, `Managed record missing: ${mgdFile}`));
    } else {
      const mgd = readFileSync(mgdFile, 'utf8');
      if (!mgd.includes(`'name' => '${id}'`)) {
        findings.push(
          finding('error', id, 'Managed record does not register the expected stream name'),
        );
      }
    }

    // Fonts: base with fontFaces ⇒ fonts.css + entry in berlinstreams.php $fontMap
    const base = THEME_BASES[variant.base];
    if (!base) {
      findings.push(finding('error', id, `Unknown base "${variant.base}"`));
      continue;
    }
    if (base.fontFaces.length > 0) {
      const stream = readStream(id);
      if (!stream.fonts && !existsSync(join(stream.dir, '..', variant.base, 'fonts.css'))) {
        findings.push(
          finding(
            'error',
            id,
            'Base declares fontFaces but neither the stream nor its base stream has a fonts.css',
          ),
        );
      }
      if (!fontMap.has(id)) {
        findings.push(
          finding(
            'error',
            id,
            'Stream uses custom fonts but has no entry in streams/fontmap.php — rebuild (npm run build), fonts will not load',
          ),
        );
      }
    }
  }

  // Font-map entries must point at existing files and known streams
  for (const [id, path] of fontMap) {
    if (!variantIds.has(id)) {
      findings.push(
        finding(
          'warn',
          id,
          `streams/fontmap.php contains unknown stream "${id}" — rebuild (npm run build)`,
        ),
      );
    }
    if (!existsSync(resolve(REPO_ROOT, path))) {
      findings.push(finding('error', id, `streams/fontmap.php points at missing file: ${path}`));
    }
  }

  return { name: 'consistency', findings };
}
