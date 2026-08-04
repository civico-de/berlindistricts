/**
 * Coverage check: does each stream override enough Riverlea variables
 * to look like a complete, distinct theme?
 *
 * Reference points: Riverlea core _variables.css (what exists) and the
 * Walbrook stream (the most complete upstream reference for what a
 * full stream typically overrides).
 */

import { existsSync, readdirSync } from 'fs';
import { join, resolve } from 'path';
import {
  extractVarsFromFile,
  listStreams,
  readStream,
  extractVars,
  countFontFaces,
} from './lib/css-vars';
import { findRiverleaSource } from './lib/paths';
import { finding, type CheckResult, type Finding } from './lib/report';

const REQUIRED_CATEGORIES: Record<string, (v: string) => boolean> = {
  'Color names': (v) => v.startsWith('--crm-c-'),
  'Text/link colors': (v) => /--crm-(text|link|focus)-/.test(v),
  'Background colors': (v) =>
    /--crm-(page|container|layer|paper)-?.*bg/.test(v) || v === '--crm-paper',
  'Primary/secondary': (v) => /--crm-(primary|secondary)-/.test(v),
  'Status colors': (v) => /--crm-(success|warning|danger|info)-/.test(v),
  'Shadows': (v) => v.includes('--crm-shadow-'),
  'Border radius': (v) => /radius/i.test(v),
  'Typography': (v) => v.includes('--crm-font'),
  'Border': (v) => v === '--crm-border' || v === '--crm-border-color',
  'Buttons': (v) => v.startsWith('--crm-btn-'),
  'Tables': (v) => v.startsWith('--crm-table-'),
  'Accordions': (v) => v.startsWith('--crm-accordion'),
  'Tabs': (v) => v.startsWith('--crm-tab') || v.startsWith('--crm-tabs'),
  'Contact layout': (v) => v.startsWith('--crm-contact-'),
  'Dialog': (v) => v.startsWith('--crm-dialog-'),
  'Forms/inputs': (v) => /--crm-(form|input|fieldset|checkbox)/.test(v),
  'Alerts': (v) => v.startsWith('--crm-alert'),
  'Dashlets': (v) => v.startsWith('--crm-dashlet'),
  'Dropdowns': (v) => v.startsWith('--crm-dropdown'),
  'Notifications': (v) => v.startsWith('--crm-notify'),
  'Wizard': (v) => v.startsWith('--crm-wizard'),
  'Frontend': (v) => v.startsWith('--crm-f-'),
};

const CRITICAL_VARS = [
  '--crm-font',
  '--crm-l-radius',
  '--crm-border',
  '--crm-border-color',
  '--crm-primary-color',
  '--crm-primary-text-color',
  '--crm-page-bg-color',
  '--crm-container-bg-color',
  '--crm-text-color',
  '--crm-link-color',
  '--crm-shadow-block',
  '--crm-shadow-popup',
  '--crm-btn-radius',
  '--crm-btn-border',
  '--crm-contact-image-radius',
  '--crm-contact-radius',
  '--crm-dialog-radius',
  '--crm-tab-radius',
  '--crm-accordion-radius',
  '--crm-notify-radius',
];

const DARK_CRITICAL = [
  '--crm-text-color',
  '--crm-page-bg-color',
  '--crm-container-bg-color',
  '--crm-paper',
  '--crm-link-color',
  '--crm-border-color',
  '--crm-primary-color',
  '--crm-success-color',
  '--crm-warning-color',
  '--crm-danger-color',
  '--crm-info-color',
  '--crm-heading-bg-color',
  '--crm-form-block-bg-color',
  '--crm-input-border-color',
  '--crm-table-row-hover-color',
  '--crm-accordion-header-bg-color',
  '--crm-dialog-body-bg-color',
  '--crm-dropdown-bg-color',
  '--crm-notify-bg-color',
];

export function run(): CheckResult {
  const findings: Finding[] = [];
  const riverlea = findRiverleaSource();

  if (!riverlea) {
    findings.push(
      finding(
        'warn',
        'riverlea',
        'Riverlea source checkout not found (set RIVERLEA_SRC); skipping coverage check.',
      ),
    );
    return { name: 'coverage', findings };
  }

  const coreVars = extractVarsFromFile(resolve(riverlea, 'core/css/_variables.css'));
  const walbrookMain = extractVarsFromFile(resolve(riverlea, 'streams/walbrook/_main.css'));

  for (const id of listStreams()) {
    const stream = readStream(id);

    if (!stream.main) {
      findings.push(finding('error', id, 'Missing _main.css'));
      continue;
    }
    if (!stream.dark) {
      findings.push(finding('error', id, 'Missing _dark.css'));
      continue;
    }

    const mainVars = extractVars(stream.main);
    const darkVars = extractVars(stream.dark);

    // 1. Coverage per category, benchmarked against Walbrook
    for (const [category, matcher] of Object.entries(REQUIRED_CATEGORIES)) {
      const coreCount = [...coreVars.keys()].filter(matcher).length;
      const walbrookCount = [...walbrookMain.keys()].filter(matcher).length;
      const streamCount = [...mainVars.keys()].filter(matcher).length;

      if (streamCount === 0 && walbrookCount > 0) {
        findings.push(
          finding(
            'error',
            id,
            `${category}: 0/${coreCount} variables overridden (Walbrook overrides ${walbrookCount})`,
          ),
        );
      } else if (streamCount < walbrookCount * 0.5) {
        findings.push(
          finding(
            'warn',
            id,
            `${category}: ${streamCount}/${coreCount} variables overridden (Walbrook overrides ${walbrookCount})`,
          ),
        );
      }
    }

    // 2. Critical variables must be set
    for (const v of CRITICAL_VARS) {
      if (!mainVars.has(v)) {
        findings.push(
          finding(
            'error',
            id,
            `Critical variable missing: ${v} (core default: ${coreVars.get(v) ?? '?'})`,
          ),
        );
      }
    }

    // 3. Dark mode coverage
    const darkMissing = DARK_CRITICAL.filter((v) => !darkVars.has(v));
    if (darkMissing.length > 0) {
      findings.push(
        finding(
          'warn',
          id,
          `Dark mode: ${darkMissing.length}/${DARK_CRITICAL.length} critical variables not overridden: ${darkMissing.join(', ')}`,
        ),
      );
    }

    // 4. Fonts: every @font-face src must have a matching file on disk
    if (stream.fonts) {
      const fontFiles = existsSync(join(stream.dir, 'fonts'))
        ? readdirSync(join(stream.dir, 'fonts')).filter((f) => f.endsWith('.woff2'))
        : [];
      const srcRegex = /url\(['"]?fonts\/([^'")]+)['"]?\)/g;
      let m: RegExpExecArray | null;
      while ((m = srcRegex.exec(stream.fonts)) !== null) {
        if (!fontFiles.includes(m[1])) {
          findings.push(
            finding('error', id, `Font file referenced in fonts.css but missing: fonts/${m[1]}`),
          );
        }
      }
      if (countFontFaces(stream.fonts) === 0) {
        findings.push(
          finding('warn', id, 'fonts.css exists but contains no @font-face declarations'),
        );
      }
    }

    findings.push(
      finding(
        'info',
        id,
        `${mainVars.size} light vars, ${darkVars.size} dark vars (core: ${coreVars.size}, Walbrook: ${walbrookMain.size})`,
      ),
    );
  }

  return { name: 'coverage', findings };
}
