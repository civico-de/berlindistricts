#!/usr/bin/env bun
/**
 * Extract Riverlea core CSS and build a variable map.
 *
 * Reads the Riverlea extension's core CSS files in the exact load order
 * defined by StyleLoader::CORE_FILES, concatenates them into a single
 * riverlea-core.css, copies page-specific CSS, and generates a JSON
 * variable map that tells you what each --crm-* variable does and
 * which component files reference it.
 *
 * Usage: npm run extract:css
 * Output: extracted/css/
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { findRiverleaSource } from '../checks/lib/paths';

const __dirname = dirname(fileURLToPath(import.meta.url));

const riverlea = findRiverleaSource();
if (!riverlea) {
  console.error('Riverlea source checkout not found — set RIVERLEA_SRC or clone civicrm-core.');
  process.exit(1);
}
const RIVERLEA_CSS = resolve(riverlea, 'core/css');
const OUT_DIR = resolve(__dirname, '../extracted/css');

// Exact order from StyleLoader::CORE_FILES
const CORE_FILES = [
  '_variables.css',
  '_fonts.css',
  '_base.css',
  '_cms.css',
  'components/_accordion.css',
  'components/_alerts.css',
  'components/_buttons.css',
  'components/_form.css',
  'components/_icons.css',
  'components/_nav.css',
  'components/_tabs.css',
  'components/_dropdowns.css',
  'components/_tables.css',
  'components/_dialogs.css',
  'components/_page.css',
  'components/_components.css',
  'components/_front.css',
  '_fixes.css',
];

// Page-specific CSS files that Riverlea loads conditionally
const PAGE_CSS = [
  'contactSummary.css',
  'dashboard.css',
  'admin.css',
  'searchForm.css',
  '_bootstrap.css',
];

function main() {
  if (!existsSync(RIVERLEA_CSS)) {
    console.error(`Riverlea core CSS not found at: ${RIVERLEA_CSS}`);
    process.exit(1);
  }

  mkdirSync(OUT_DIR, { recursive: true });

  // 1. Concatenate core CSS in load order
  console.log('Concatenating Riverlea core CSS...');
  let coreCss = '';
  for (const file of CORE_FILES) {
    const filePath = resolve(RIVERLEA_CSS, file);
    if (!existsSync(filePath)) {
      console.warn(`  SKIP (not found): ${file}`);
      continue;
    }
    const content = readFileSync(filePath, 'utf-8');
    coreCss += `/* ===== ${file} ===== */\n${content}\n\n`;
    console.log(`  + ${file} (${content.length} bytes)`);
  }
  writeFileSync(resolve(OUT_DIR, 'riverlea-core.css'), coreCss);
  console.log(`\nWrote riverlea-core.css (${coreCss.length} bytes)`);

  // 2. Copy page-specific CSS
  console.log('\nCopying page-specific CSS...');
  for (const file of PAGE_CSS) {
    const src = resolve(RIVERLEA_CSS, file);
    if (!existsSync(src)) {
      console.warn(`  SKIP (not found): ${file}`);
      continue;
    }
    copyFileSync(src, resolve(OUT_DIR, file));
    console.log(`  + ${file}`);
  }

  // 3. Copy dark mode CSS
  const darkSrc = resolve(RIVERLEA_CSS, '_dark.css');
  if (existsSync(darkSrc)) {
    copyFileSync(darkSrc, resolve(OUT_DIR, '_dark.css'));
    console.log('  + _dark.css');
  }

  // 4. Build variable map
  console.log('\nBuilding variable map...');
  const variablesCSS = readFileSync(resolve(RIVERLEA_CSS, '_variables.css'), 'utf-8');
  const variableMap = buildVariableMap(variablesCSS, coreCss);
  writeFileSync(
    resolve(OUT_DIR, 'riverlea-variable-map.json'),
    JSON.stringify(variableMap, null, 2),
  );
  console.log(`Wrote riverlea-variable-map.json (${variableMap.variables.length} variables)`);

  // 5. Summary
  console.log('\n--- Summary ---');
  console.log(`Variables found: ${variableMap.variables.length}`);
  const cats: Record<string, number> = {};
  for (const v of variableMap.variables) {
    const cat = v.category ?? 'other';
    cats[cat] = (cats[cat] || 0) + 1;
  }
  for (const [cat, count] of Object.entries(cats).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${cat}: ${count}`);
  }
}

function buildVariableMap(variablesCSS: string, coreCss: string) {
  const variables: Array<{
    name: string;
    defaultValue: string;
    usedIn?: string[];
    category?: string;
  }> = [];

  // Parse variable declarations from _variables.css
  const varRegex = /--crm[a-zA-Z0-9_-]+/g;
  const declRegex = /(--crm[a-zA-Z0-9_-]+)\s*:\s*([^;]+);/g;

  // Extract all declarations
  let match;
  while ((match = declRegex.exec(variablesCSS)) !== null) {
    const name = match[1];
    const defaultValue = match[2].trim();
    variables.push({ name, defaultValue });
  }

  // For each variable, find which component files reference it
  for (const v of variables) {
    v.usedIn = [];
    const escaped = v.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const useRegex = new RegExp(`var\\(\\s*${escaped}`, 'g');

    for (const file of CORE_FILES) {
      if (file === '_variables.css') continue;
      const filePath = resolve(RIVERLEA_CSS, file);
      if (!existsSync(filePath)) continue;
      const content = readFileSync(filePath, 'utf-8');
      if (useRegex.test(content)) {
        v.usedIn.push(file);
      }
      useRegex.lastIndex = 0;
    }

    // Also check page-specific CSS
    for (const file of PAGE_CSS) {
      const filePath = resolve(RIVERLEA_CSS, file);
      if (!existsSync(filePath)) continue;
      const content = readFileSync(filePath, 'utf-8');
      if (useRegex.test(content)) {
        v.usedIn.push(file);
      }
      useRegex.lastIndex = 0;
    }

    // Categorize
    v.category = categorize(v.name);
  }

  return {
    generated: new Date().toISOString(),
    source: RIVERLEA_CSS,
    totalVariables: variables.length,
    variables,
  };
}

function categorize(name: string): string {
  if (/color|bg|ink|paper/.test(name)) return 'colors';
  if (/font|heading|text/.test(name)) return 'typography';
  if (/radius|padding|margin|width|height|gap|size/.test(name)) return 'layout';
  if (/shadow/.test(name)) return 'shadows';
  if (/border/.test(name)) return 'borders';
  if (/btn/.test(name)) return 'buttons';
  if (/tab/.test(name)) return 'tabs';
  if (/accordion/.test(name)) return 'accordions';
  if (/table/.test(name)) return 'tables';
  if (/form|input|label/.test(name)) return 'forms';
  if (/dialog/.test(name)) return 'dialogs';
  if (/dashlet/.test(name)) return 'dashlets';
  if (/contact/.test(name)) return 'contact';
  if (/notify|alert/.test(name)) return 'notifications';
  if (/wizard/.test(name)) return 'wizard';
  if (/nav|menu|dropdown/.test(name)) return 'navigation';
  if (/panel/.test(name)) return 'panels';
  if (/link|hover|decoration/.test(name)) return 'links';
  if (/focus/.test(name)) return 'focus';
  return 'other';
}

main();
