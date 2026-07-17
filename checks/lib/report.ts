/**
 * Shared finding/result model for all checks.
 *
 * Severities:
 *   error — broken or unusable (missing file, dead override, unreadable text)
 *   warn  — should be reviewed (low coverage, redundant CSS, borderline contrast)
 *   info  — informational (new upstream variables, summaries)
 */

export type Severity = 'error' | 'warn' | 'info';

export interface Finding {
  severity: Severity;
  /** What the finding is about: stream id, file, variable name … */
  subject: string;
  message: string;
}

export interface CheckResult {
  name: string;
  findings: Finding[];
}

export function finding(severity: Severity, subject: string, message: string): Finding {
  return { severity, subject, message };
}

export function count(results: CheckResult[], severity: Severity): number {
  return results.reduce(
    (n, r) => n + r.findings.filter((f) => f.severity === severity).length,
    0
  );
}
