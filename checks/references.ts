/**
 * References check: every var(--crm-…) referenced in a stream file must
 * be defined somewhere — in the stream itself or in Riverlea core
 * (_variables.css / _dark.css). Catches typos and references to
 * variables that upstream removed.
 */

import { resolve } from 'path';
import { extractVars, extractVarsFromFile, listStreams, readStream } from './lib/css-vars';
import { findRiverleaSource } from './lib/paths';
import { finding, type CheckResult, type Finding } from './lib/report';

/** Variables Riverlea defines outside _variables.css (browser/runtime). */
const KNOWN_EXTERNAL = new Set(['--crm-version']);

function collectReferences(css: string): Map<string, number> {
  const refs = new Map<string, number>();
  const regex = /var\(\s*(--crm-[a-z0-9-]+)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(css)) !== null) {
    refs.set(m[1], (refs.get(m[1]) ?? 0) + 1);
  }
  return refs;
}

export function run(): CheckResult {
  const findings: Finding[] = [];
  const riverlea = findRiverleaSource();

  if (!riverlea) {
    findings.push(
      finding(
        'warn',
        'riverlea',
        'Riverlea source checkout not found (set RIVERLEA_SRC); skipping references check.',
      ),
    );
    return { name: 'references', findings };
  }

  const upstream = new Set([
    ...extractVarsFromFile(resolve(riverlea, 'core/css/_variables.css')).keys(),
    ...extractVarsFromFile(resolve(riverlea, 'core/css/_dark.css')).keys(),
  ]);

  for (const id of listStreams()) {
    const stream = readStream(id);
    for (const [file, css] of [
      ['_main.css', stream.main],
      ['_dark.css', stream.dark],
      ['fonts.css', stream.fonts],
    ] as const) {
      if (!css) continue;
      const defined = new Set(extractVars(css).keys());
      for (const [ref, uses] of collectReferences(css)) {
        if (!defined.has(ref) && !upstream.has(ref) && !KNOWN_EXTERNAL.has(ref)) {
          findings.push(
            finding(
              'error',
              id,
              `${file}: var(${ref}) referenced (${uses}×) but defined neither in the stream nor in Riverlea core`,
            ),
          );
        }
      }
    }
  }

  return { name: 'references', findings };
}
