import { existsSync, readdirSync } from 'fs';
import { join, resolve } from 'path';
import {
  extractRootVarsFromFile,
  listStreams,
  readStream,
  extractRootVars,
  countOverrides,
  countFontFaces,
} from './lib/css-vars';
import { findRiverleaSource } from './lib/paths';
import { finding, type CheckResult, type Finding } from './lib/report';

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

export function variableCoverage(
  id: string,
  coreVars: Map<string, string>,
  coreDark: Map<string, string>,
  mainVars: Map<string, string>,
  darkVars: Map<string, string>,
): Finding[] {
  const findings: Finding[] = [];
  const darkInventory = new Map([...coreVars, ...coreDark]);
  const lightValues = new Map([...coreVars, ...mainVars]);
  const darkValues = new Map([...lightValues, ...coreDark, ...darkVars]);

  for (const name of CRITICAL_VARS) {
    if (!lightValues.has(name)) {
      findings.push(finding('error', id, `Missing light variable: ${name}`));
    }
  }
  for (const name of DARK_CRITICAL) {
    if (!darkValues.has(name)) {
      findings.push(finding('error', id, `Missing dark variable: ${name}`));
    }
  }

  const lightCount = countOverrides(coreVars, mainVars);
  const darkCount = countOverrides(darkInventory, darkVars);
  findings.push(
    finding(
      'info',
      id,
      `Light: ${lightCount}/${coreVars.size} core variables set on :root, ${coreVars.size - lightCount} inherited. ` +
        `Dark stylesheet: ${darkCount}/${darkInventory.size} set, ${darkInventory.size - darkCount} supplied by the cascade.`,
    ),
  );
  return findings;
}

export function run(): CheckResult {
  const findings: Finding[] = [];
  const riverlea = findRiverleaSource();

  if (!riverlea) {
    findings.push(
      finding(
        'error',
        'riverlea',
        'Riverlea source checkout not found (set RIVERLEA_SRC); cannot check coverage.',
      ),
    );
    return { name: 'coverage', findings };
  }

  const coreVars = extractRootVarsFromFile(resolve(riverlea, 'core/css/_variables.css'));
  const coreDark = extractRootVarsFromFile(resolve(riverlea, 'core/css/_dark.css'));
  if (!coreVars.size) throw new Error('Empty Riverlea :root variable inventory.');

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

    const mainVars = extractRootVars(stream.main);
    const darkVars = extractRootVars(stream.dark);
    findings.push(...variableCoverage(id, coreVars, coreDark, mainVars, darkVars));

    // Every @font-face src must have a matching file on disk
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
  }

  return { name: 'coverage', findings };
}
