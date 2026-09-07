/**
 * Standard CSS validation of the stream files via stylelint's Node API;
 * rules live in .stylelintrc.json.
 */

import stylelint from 'stylelint';
import { REPO_ROOT } from './lib/paths';
import { finding, type CheckResult, type Finding } from './lib/report';

export async function run(): Promise<CheckResult> {
  const findings: Finding[] = [];

  const result = await stylelint.lint({
    files: 'streams/*/*.css',
    cwd: REPO_ROOT,
  });

  for (const fileResult of result.results) {
    const file = fileResult.source?.replace(`${REPO_ROOT}/`, '') ?? '?';
    for (const w of fileResult.warnings) {
      findings.push(
        finding(
          w.severity === 'error' ? 'error' : 'warn',
          file,
          `L${w.line}:${w.column} ${w.text}`,
        ),
      );
    }
    for (const e of fileResult.invalidOptionWarnings) {
      findings.push(finding('error', file, e.text));
    }
  }

  return { name: 'stylelint', findings };
}
