#!/usr/bin/env tsx

/**
 * Berlin Districts check runner.
 *
 *   npm run check                  run all checks
 *   npm run check -- --only drift  run one check
 *   npm run check -- --json        machine-readable output (CI)
 *   npm run check -- --only drift --update   refresh drift snapshot
 *
 * Exit code 1 if any check reports an error-level finding.
 */

import { count, type CheckResult } from './lib/report';
import * as consistency from './consistency';
import * as contrast from './contrast';
import * as coverage from './coverage';
import * as customCss from './custom-css';
import * as drift from './drift';
import * as references from './references';
import * as stylelintCheck from './stylelint';

const CHECKS: Record<string, (opts: { update?: boolean }) => CheckResult | Promise<CheckResult>> = {
  'consistency': consistency.run,
  'coverage': coverage.run,
  'references': references.run,
  'contrast': contrast.run,
  'custom-css': customCss.run,
  'stylelint': stylelintCheck.run,
  'drift': (opts) => drift.run(opts),
};

const args = process.argv.slice(2);
const json = args.includes('--json');
const update = args.includes('--update');
const onlyIdx = args.indexOf('--only');
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;

if (only && !CHECKS[only]) {
  console.error(`Unknown check "${only}". Available: ${Object.keys(CHECKS).join(', ')}`);
  process.exit(2);
}
if (update && only !== 'drift') {
  // Guard: a full run with --update would silently refresh the snapshot
  // and thereby swallow the very drift it should report.
  console.error('--update is only valid together with "--only drift".');
  process.exit(2);
}

const MARKER = { error: '✖', warn: '⚠', info: 'ℹ' } as const;

const results: CheckResult[] = [];
for (const [name, fn] of Object.entries(CHECKS)) {
  if (only && name !== only) continue;
  results.push(await fn({ update }));
}

const errors = count(results, 'error');
const warns = count(results, 'warn');

if (json) {
  console.log(JSON.stringify({ results, summary: { errors, warns } }, null, 2));
} else {
  for (const result of results) {
    const e = result.findings.filter((f) => f.severity === 'error').length;
    const w = result.findings.filter((f) => f.severity === 'warn').length;
    const status = e > 0 ? '✖' : w > 0 ? '⚠' : '✔';
    console.log(`\n${status} ${result.name} — ${e} errors, ${w} warnings`);
    for (const severity of ['error', 'warn', 'info'] as const) {
      for (const f of result.findings.filter((x) => x.severity === severity)) {
        console.log(`   ${MARKER[f.severity]} [${f.subject}] ${f.message}`);
      }
    }
  }
  console.log(`\n${'='.repeat(60)}`);
  console.log(`TOTAL: ${errors} errors, ${warns} warnings`);
}

process.exit(errors > 0 ? 1 : 0);
