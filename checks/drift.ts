/**
 * Drift check: diffs the Riverlea core variable inventory against a
 * committed snapshot (checks/snapshots/riverlea-vars.json).
 *
 * After a CiviCRM upgrade this reports which variables upstream added
 * or removed — and errors if a removed variable is still set or
 * referenced by one of our streams (dead override).
 *
 * Update the snapshot after reviewing: npm run check:drift:update
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';
import { extractVars, extractVarsFromFile, listStreams, readStream } from './lib/css-vars';
import { civicrmVersionFor, findRiverleaSource, SNAPSHOTS_DIR } from './lib/paths';
import { finding, type CheckResult, type Finding } from './lib/report';

const SNAPSHOT_FILE = resolve(SNAPSHOTS_DIR, 'riverlea-vars.json');

interface Snapshot {
  civicrmVersion: string | null;
  capturedAt: string;
  light: string[];
  dark: string[];
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

/** The snapshot is a committed file, but a hand-edited one — validate, do not assert. */
function parseSnapshot(json: string): Snapshot {
  const data: unknown = JSON.parse(json);
  if (
    typeof data !== 'object' ||
    data === null ||
    !('capturedAt' in data) ||
    typeof data.capturedAt !== 'string' ||
    !('light' in data) ||
    !isStringArray(data.light) ||
    !('dark' in data) ||
    !isStringArray(data.dark)
  ) {
    throw new Error(`${SNAPSHOT_FILE} is not a valid drift snapshot — regenerate it.`);
  }
  const version = 'civicrmVersion' in data ? data.civicrmVersion : null;
  return {
    civicrmVersion: typeof version === 'string' ? version : null,
    capturedAt: data.capturedAt,
    light: data.light,
    dark: data.dark,
  };
}

function currentInventory(riverlea: string): { light: string[]; dark: string[] } {
  return {
    light: [...extractVarsFromFile(resolve(riverlea, 'core/css/_variables.css')).keys()].sort(),
    dark: [...extractVarsFromFile(resolve(riverlea, 'core/css/_dark.css')).keys()].sort(),
  };
}

export function run(opts: { update?: boolean } = {}): CheckResult {
  const findings: Finding[] = [];
  const riverlea = findRiverleaSource();

  if (!riverlea) {
    findings.push(
      finding(
        'warn',
        'riverlea',
        'Riverlea source checkout not found (set RIVERLEA_SRC); skipping drift check.',
      ),
    );
    return { name: 'drift', findings };
  }

  const version = civicrmVersionFor(riverlea);
  const current = currentInventory(riverlea);

  if (opts.update) {
    const snapshot: Snapshot = {
      civicrmVersion: version,
      capturedAt: new Date().toISOString(),
      ...current,
    };
    mkdirSync(SNAPSHOTS_DIR, { recursive: true });
    writeFileSync(SNAPSHOT_FILE, JSON.stringify(snapshot, null, 2) + '\n');
    findings.push(
      finding(
        'info',
        'snapshot',
        `Snapshot updated: ${current.light.length} light + ${current.dark.length} dark variables (CiviCRM ${version ?? '?'})`,
      ),
    );
    return { name: 'drift', findings };
  }

  if (!existsSync(SNAPSHOT_FILE)) {
    findings.push(
      finding(
        'warn',
        'snapshot',
        'No snapshot yet — run "npm run check:drift:update" once and commit checks/snapshots/riverlea-vars.json',
      ),
    );
    return { name: 'drift', findings };
  }

  const snapshot = parseSnapshot(readFileSync(SNAPSHOT_FILE, 'utf8'));
  findings.push(
    finding(
      'info',
      'snapshot',
      `Comparing CiviCRM ${version ?? '?'} against snapshot from CiviCRM ${snapshot.civicrmVersion ?? '?'} (${snapshot.capturedAt.slice(0, 10)})`,
    ),
  );

  // Which variables do our streams actually set (declarations) or
  // reference (var() usages)? Deliberately NOT a raw text match, so
  // mentions in comments don't count.
  const usedByStream = new Map<string, string[]>();
  const note = (name: string, id: string) => {
    const list = usedByStream.get(name) ?? [];
    if (!list.includes(id)) list.push(id);
    usedByStream.set(name, list);
  };
  for (const id of listStreams()) {
    const stream = readStream(id);
    for (const css of [stream.main, stream.dark, stream.fonts]) {
      if (!css) continue;
      for (const name of extractVars(css).keys()) {
        note(name, id);
      }
      for (const m of css.matchAll(/var\(\s*(--crm-[a-z0-9-]+)/g)) {
        note(m[1], id);
      }
    }
  }

  for (const [mode, snapVars, curVars] of [
    ['light', snapshot.light, current.light],
    ['dark', snapshot.dark, current.dark],
  ] as const) {
    const snapSet = new Set(snapVars);
    const curSet = new Set(curVars);

    for (const v of curVars) {
      if (!snapSet.has(v)) {
        findings.push(
          finding(
            'info',
            mode,
            `New upstream variable: ${v} — consider covering it in the streams`,
          ),
        );
      }
    }
    for (const v of snapVars) {
      if (!curSet.has(v)) {
        const users = usedByStream.get(v);
        if (users) {
          findings.push(
            finding(
              'error',
              mode,
              `Upstream removed ${v}, but it is still set/referenced by: ${users.join(', ')}`,
            ),
          );
        } else {
          findings.push(finding('warn', mode, `Upstream removed ${v} (not used by our streams)`));
        }
      }
    }
  }

  return { name: 'drift', findings };
}
