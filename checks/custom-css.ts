/**
 * Custom-CSS check: audits the hand-written CSS after the :root block
 * of each stream's _main.css. Flags declarations that could be replaced
 * by setting a Riverlea variable, and !important usage without a known
 * upstream justification.
 */

import { listStreams, readStream } from './lib/css-vars';
import { finding, type CheckResult, type Finding } from './lib/report';

/** CSS properties that map to known Riverlea variables. */
const PROPERTY_TO_VARIABLE: Record<string, string[]> = {
  'background-color': [
    '--crm-page-bg-color',
    '--crm-container-bg-color',
    '--crm-primary-color',
    '--crm-secondary-color',
    '--crm-dashlet-header-bg-color',
    '--crm-accordion-header-bg-color',
    '--crm-contact-header-bg-color',
    '--crm-dialog-header-bg-color',
    '--crm-input-bg-color',
    '--crm-table-row-bg-color',
    '--crm-tab-bg-active',
  ],
  'background': ['--crm-page-bg-color', '--crm-container-bg-color', '--crm-primary-color'],
  'color': [
    '--crm-text-color',
    '--crm-link-color',
    '--crm-heading-color',
    '--crm-primary-text-color',
  ],
  'border-radius': [
    '--crm-l-radius',
    '--crm-btn-radius',
    '--crm-accordion-radius',
    '--crm-tab-radius',
    '--crm-contact-radius',
    '--crm-dialog-radius',
    '--crm-notify-radius',
    '--crm-input-border-radius',
    '--crm-contact-image-radius',
  ],
  'border': [
    '--crm-border',
    '--crm-btn-border',
    '--crm-accordion-border',
    '--crm-tabs-border',
    '--crm-table-outside-border',
  ],
  'border-color': ['--crm-border-color', '--crm-input-border-color'],
  'font-family': ['--crm-font'],
  'font-weight': ['--crm-btn-weight', '--crm-tab-weight', '--crm-input-label-weight'],
  'text-transform': ['--crm-btn-txt-transform'],
  'box-shadow': ['--crm-shadow-block', '--crm-shadow-popup', '--crm-btn-box-shadow'],
  'padding': [
    '--crm-btn-padding-block',
    '--crm-btn-padding-inline',
    '--crm-accordion-header-padding',
    '--crm-tab-padding',
  ],
  'outline': ['--crm-focus-color'],
};

/** Properties with no Riverlea variable — legitimate custom CSS. */
const STRUCTURAL_PROPERTIES = new Set([
  'font-variant-numeric',
  'backdrop-filter',
  '-webkit-backdrop-filter',
  'accent-color',
  'scrollbar-width',
  'scrollbar-color',
]);

/** Find the line index where the :root variable block ends. */
function findCustomStart(lines: string[]): number {
  let braceDepth = 0;
  let inRoot = false;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes(':root')) inRoot = true;
    if (inRoot) {
      braceDepth += (lines[i].match(/{/g) || []).length;
      braceDepth -= (lines[i].match(/}/g) || []).length;
      if (braceDepth === 0 && i > 0) {
        return i + 1;
      }
    }
  }
  return lines.length;
}

export function run(): CheckResult {
  const findings: Finding[] = [];

  for (const id of listStreams()) {
    const stream = readStream(id);
    if (!stream.main) continue;

    const lines = stream.main.split('\n');
    const customStart = findCustomStart(lines);

    let totalImportant = 0;
    let redundant = 0;
    let structural = 0;

    const importantRegex = /^\s*([\w-]+)\s*:\s*(.+?)!important/;
    const propertyRegex = /^\s*([\w-]+)\s*:\s*(.+);/;

    for (let i = customStart; i < lines.length; i++) {
      const line = lines[i];
      const impMatch = line.match(importantRegex);
      const propMatch = line.match(propertyRegex);
      if (!impMatch && !propMatch) continue;

      const isImportant = !!impMatch;
      const match = (impMatch || propMatch) as RegExpMatchArray;
      const property = match[1];
      const value = match[2]
        .trim()
        .replace(/!important\s*;?\s*$/, '')
        .trim();
      if (isImportant) totalImportant++;

      const mappedVars = PROPERTY_TO_VARIABLE[property];
      if (mappedVars && mappedVars.length > 0) {
        redundant++;
        findings.push(
          finding(
            'warn',
            id,
            `_main.css L${i + 1}: "${property}: ${value}${isImportant ? ' !important' : ''}" may be replaceable by a variable (${mappedVars.slice(0, 3).join(', ')})`,
          ),
        );
      } else if (STRUCTURAL_PROPERTIES.has(property)) {
        structural++;
      } else if (isImportant) {
        findings.push(
          finding(
            'warn',
            id,
            `_main.css L${i + 1}: "${property}: ${value} !important" — no variable mapping known, review manually`,
          ),
        );
      }
    }

    if (customStart < lines.length) {
      findings.push(
        finding(
          'info',
          id,
          `Custom CSS after :root: ${lines.length - customStart} lines, ${totalImportant}× !important, ${redundant} possibly redundant, ${structural} structural (no variable exists)`,
        ),
      );
    }
  }

  return { name: 'custom-css', findings };
}
