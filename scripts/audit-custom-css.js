#!/usr/bin/env node
/**
 * Audit a stream's custom CSS for redundant !important overrides.
 *
 * Reads a stream _main.css, compares each custom CSS rule against
 * Riverlea's variable map, and reports which overrides can be
 * replaced by setting the right CSS variable.
 *
 * Usage: node scripts/audit-custom-css.js [path-to-_main.css]
 *   Default: streams/neukoelln/_main.css
 */

import { readFileSync, existsSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const cssPath = process.argv[2] || resolve(__dirname, '../streams/neukoelln/_main.css');
const varMapPath = resolve(__dirname, '../extracted/css/riverlea-variable-map.json');

// CSS properties that map to known Riverlea variables
const PROPERTY_TO_VARIABLE = {
  'background-color': ['--crm-page-bg-color', '--crm-container-bg-color', '--crm-primary-color', '--crm-secondary-color', '--crm-dashlet-header-bg-color', '--crm-accordion-header-bg-color', '--crm-contact-header-bg-color', '--crm-dialog-header-bg-color', '--crm-input-bg-color', '--crm-table-row-bg-color', '--crm-tab-bg-active'],
  'background': ['--crm-page-bg-color', '--crm-container-bg-color', '--crm-primary-color'],
  'color': ['--crm-text-color', '--crm-link-color', '--crm-heading-color', '--crm-primary-text-color'],
  'border-radius': ['--crm-l-radius', '--crm-btn-radius', '--crm-accordion-radius', '--crm-tab-radius', '--crm-contact-radius', '--crm-dialog-radius', '--crm-notify-radius', '--crm-input-border-radius', '--crm-contact-image-radius'],
  'border': ['--crm-border', '--crm-btn-border', '--crm-accordion-border', '--crm-tabs-border', '--crm-table-outside-border'],
  'border-color': ['--crm-border-color', '--crm-input-border-color'],
  'font-family': ['--crm-font'],
  'font-weight': ['--crm-btn-weight', '--crm-tab-weight', '--crm-input-label-weight'],
  'text-transform': ['--crm-btn-txt-transform'],
  'box-shadow': ['--crm-shadow-block', '--crm-shadow-popup', '--crm-btn-box-shadow'],
  'padding': ['--crm-btn-padding-block', '--crm-btn-padding-inline', '--crm-accordion-header-padding', '--crm-tab-padding'],
  'outline': ['--crm-focus-color'],
  'letter-spacing': [],
};

function main() {
  if (!existsSync(cssPath)) {
    console.error(`CSS file not found: ${cssPath}`);
    process.exit(1);
  }

  const css = readFileSync(cssPath, 'utf-8');
  const lines = css.split('\n');

  // Find where custom CSS starts (after :root block)
  let customStart = 0;
  let braceDepth = 0;
  let inRoot = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes(':root')) inRoot = true;
    if (inRoot) {
      braceDepth += (line.match(/{/g) || []).length;
      braceDepth -= (line.match(/}/g) || []).length;
      if (inRoot && braceDepth === 0 && i > 0) {
        customStart = i + 1;
        break;
      }
    }
  }

  console.log(`\nAuditing: ${cssPath}`);
  console.log(`Total lines: ${lines.length}`);
  console.log(`Variable section: lines 1-${customStart}`);
  console.log(`Custom CSS section: lines ${customStart + 1}-${lines.length}`);
  console.log('');

  // Parse custom CSS for !important declarations
  const importantRegex = /^\s*([\w-]+)\s*:\s*(.+?)!important/;
  const propertyRegex = /^\s*([\w-]+)\s*:\s*(.+);/;

  const redundant = [];
  const structural = [];
  const hardcoded = [];
  let totalImportant = 0;
  let totalDeclarations = 0;

  for (let i = customStart; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;

    const impMatch = line.match(importantRegex);
    const propMatch = line.match(propertyRegex);

    if (!impMatch && !propMatch) continue;

    const isImportant = !!impMatch;
    const property = (impMatch || propMatch)[1];
    const value = (impMatch || propMatch)[2].trim().replace(/!important\s*;?\s*$/, '').trim();

    if (isImportant) totalImportant++;
    totalDeclarations++;

    const mappedVars = PROPERTY_TO_VARIABLE[property];

    if (mappedVars && mappedVars.length > 0) {
      redundant.push({ lineNum, property, value, isImportant, suggestedVars: mappedVars });
    } else if (property === 'font-variant-numeric' || property === 'backdrop-filter' || property === '-webkit-backdrop-filter' || property === 'accent-color' || property === 'scrollbar-width' || property === 'scrollbar-color') {
      structural.push({ lineNum, property, value, isImportant, reason: 'No variable available — legitimate custom CSS' });
    } else if (isImportant) {
      hardcoded.push({ lineNum, property, value, reason: 'Uses !important but no clear variable mapping' });
    }
  }

  // Report
  console.log('='.repeat(60));
  console.log('REDUNDANT — replaceable by CSS variables');
  console.log('='.repeat(60));
  for (const r of redundant) {
    const imp = r.isImportant ? ' !important' : '';
    const vars = r.suggestedVars.slice(0, 3).join(', ');
    console.log(`  L${r.lineNum}: ${r.property}: ${r.value}${imp}`);
    console.log(`       -> ${vars}`);
  }

  console.log('');
  console.log('='.repeat(60));
  console.log('STRUCTURAL — no variable available, keep as custom CSS');
  console.log('='.repeat(60));
  for (const s of structural) {
    console.log(`  L${s.lineNum}: ${s.property}: ${s.value} — ${s.reason}`);
  }

  console.log('');
  console.log('='.repeat(60));
  console.log('HARDCODED !important — review manually');
  console.log('='.repeat(60));
  for (const h of hardcoded) {
    console.log(`  L${h.lineNum}: ${h.property}: ${h.value} !important`);
  }

  console.log('');
  console.log('--- Summary ---');
  console.log(`Total declarations in custom CSS: ${totalDeclarations}`);
  console.log(`Total !important: ${totalImportant}`);
  console.log(`Redundant (variable exists): ${redundant.length} (${redundant.filter(r => r.isImportant).length} with !important)`);
  console.log(`Structural (keep): ${structural.length}`);
  console.log(`Hardcoded !important (review): ${hardcoded.length}`);
  console.log(`\nPotential reduction: ~${redundant.filter(r => r.isImportant).length} !important overrides can be eliminated`);
}

main();
