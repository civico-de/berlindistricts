import { existsSync, readFileSync } from 'fs';
import { homedir } from 'os';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

export const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const STREAMS_DIR = resolve(REPO_ROOT, 'streams');
export const MANAGED_DIR = resolve(REPO_ROOT, 'managed');
export const SNAPSHOTS_DIR = resolve(REPO_ROOT, 'checks/snapshots');

/**
 * Locate a Riverlea source checkout. Override with RIVERLEA_SRC env var.
 * Riverlea lives inside civicrm-core at ext/riverlea.
 */
export function findRiverleaSource(): string | null {
  const candidates = [
    process.env.RIVERLEA_SRC,
    resolve(REPO_ROOT, '../civicrm-core/ext/riverlea'),
    resolve(homedir(), 'code/civi/civicrm-core/ext/riverlea'),
  ].filter((c): c is string => !!c);
  for (const c of candidates) {
    if (existsSync(resolve(c, 'core/css/_variables.css'))) {
      return c;
    }
  }
  return null;
}

/** CiviCRM version of the checkout the Riverlea source belongs to. */
export function civicrmVersionFor(riverleaPath: string): string | null {
  const versionXml = resolve(riverleaPath, '../../xml/version.xml');
  if (!existsSync(versionXml)) {
    return null;
  }
  const match = readFileSync(versionXml, 'utf8').match(/<version_no>([^<]+)/);
  return match ? match[1] : null;
}
