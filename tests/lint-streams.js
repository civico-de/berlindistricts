#!/usr/bin/env node

/**
 * Berlin Streams CSS Linter
 * 
 * Checks that each stream properly overrides all required CSS variables
 * from Riverlea's core _variables.css. Reports missing, extra, and
 * inconsistencies.
 */

const fs = require('fs');
const path = require('path');

const CORE_VARS_PATH = path.resolve(__dirname, '../../civicrm-core/ext/riverlea/core/css/_variables.css');
const WALBROOK_MAIN = path.resolve(__dirname, '../../civicrm-core/ext/riverlea/streams/walbrook/_main.css');
const WALBROOK_DARK = path.resolve(__dirname, '../../civicrm-core/ext/riverlea/streams/walbrook/_dark.css');
const CORE_DARK_PATH = path.resolve(__dirname, '../../civicrm-core/ext/riverlea/core/css/_dark.css');
const STREAMS_DIR = path.resolve(__dirname, '../streams');

// ===== HELPERS =====

function extractVars(cssContent) {
  const vars = new Map();
  const regex = /^\s*(--crm-[a-z0-9-]+)\s*:\s*(.+?)\s*;/gm;
  let match;
  while ((match = regex.exec(cssContent)) !== null) {
    vars.set(match[1], match[2]);
  }
  return vars;
}

function extractFontFaces(cssContent) {
  return (cssContent.match(/@font-face\s*\{[^}]+\}/g) || []).length;
}

function checkFontFiles(streamDir) {
  const fontsDir = path.join(streamDir, 'fonts');
  if (!fs.existsSync(fontsDir)) return [];
  return fs.readdirSync(fontsDir).filter(f => f.endsWith('.woff2'));
}

// ===== LOAD REFERENCES =====

const coreVars = extractVars(fs.readFileSync(CORE_VARS_PATH, 'utf8'));
const walbrookMain = extractVars(fs.readFileSync(WALBROOK_MAIN, 'utf8'));
const walbrookDark = extractVars(fs.readFileSync(WALBROOK_DARK, 'utf8'));
const coreDark = extractVars(fs.readFileSync(CORE_DARK_PATH, 'utf8'));

// Variables that MUST be overridden for a theme to look distinct
// (derived from what Walbrook overrides — the most complete reference stream)
const REQUIRED_CATEGORIES = {
  'Color names': v => v.startsWith('--crm-c-'),
  'Text/link colors': v => /--crm-(text|link|focus)-/.test(v),
  'Background colors': v => /--crm-(page|container|layer|paper)-?.*bg/.test(v) || v === '--crm-paper',
  'Primary/secondary': v => /--crm-(primary|secondary)-/.test(v),
  'Status colors': v => /--crm-(success|warning|danger|info)-/.test(v),
  'Shadows': v => /--crm-shadow-/.test(v),
  'Border radius': v => /radius/i.test(v),
  'Typography': v => /--crm-font/.test(v),
  'Border': v => v === '--crm-border' || v === '--crm-border-color',
  'Buttons': v => v.startsWith('--crm-btn-'),
  'Tables': v => v.startsWith('--crm-table-'),
  'Accordions': v => v.startsWith('--crm-accordion'),
  'Tabs': v => v.startsWith('--crm-tab') || v.startsWith('--crm-tabs'),
  'Contact layout': v => v.startsWith('--crm-contact-'),
  'Dialog': v => v.startsWith('--crm-dialog-'),
  'Forms/inputs': v => /--crm-(form|input|fieldset|checkbox)/.test(v),
  'Alerts': v => v.startsWith('--crm-alert'),
  'Dashlets': v => v.startsWith('--crm-dashlet'),
  'Dropdowns': v => v.startsWith('--crm-dropdown'),
  'Notifications': v => v.startsWith('--crm-notify'),
  'Wizard': v => v.startsWith('--crm-wizard'),
  'Frontend': v => v.startsWith('--crm-f-'),
};

// Variables from Walbrook that are essential (not just nice-to-have)
const walbrookVarNames = new Set(walbrookMain.keys());
const coreDarkVarNames = new Set(coreDark.keys());

// ===== LINT EACH STREAM =====

let totalErrors = 0;
let totalWarnings = 0;

const streams = fs.readdirSync(STREAMS_DIR).filter(d => 
  fs.statSync(path.join(STREAMS_DIR, d)).isDirectory()
);

for (const streamName of streams) {
  const streamDir = path.join(STREAMS_DIR, streamName);
  const mainPath = path.join(streamDir, '_main.css');
  const darkPath = path.join(streamDir, '_dark.css');

  console.log(`\n${'='.repeat(60)}`);
  console.log(`STREAM: ${streamName}`);
  console.log('='.repeat(60));

  const errors = [];
  const warnings = [];
  const info = [];

  // Check files exist
  if (!fs.existsSync(mainPath)) {
    errors.push('MISSING: _main.css');
  }
  if (!fs.existsSync(darkPath)) {
    errors.push('MISSING: _dark.css');
  }

  if (errors.length > 0) {
    errors.forEach(e => console.log(`  ❌ ${e}`));
    totalErrors += errors.length;
    continue;
  }

  const mainContent = fs.readFileSync(mainPath, 'utf8');
  const darkContent = fs.readFileSync(darkPath, 'utf8');
  const mainVars = extractVars(mainContent);
  const darkVars = extractVars(darkContent);

  // 1. Check coverage by category
  console.log('\n  📊 Variable coverage by category:');
  for (const [category, matcher] of Object.entries(REQUIRED_CATEGORIES)) {
    const coreInCategory = [...coreVars.keys()].filter(matcher);
    const walbrookInCategory = [...walbrookVarNames].filter(matcher);
    const streamInCategory = [...mainVars.keys()].filter(matcher);

    const walbrookCount = walbrookInCategory.length;
    const streamCount = streamInCategory.length;
    const coreCount = coreInCategory.length;

    const pct = coreCount > 0 ? Math.round((streamCount / coreCount) * 100) : 0;
    const walbrookPct = coreCount > 0 ? Math.round((walbrookCount / coreCount) * 100) : 0;

    let status;
    if (streamCount === 0 && walbrookCount > 0) {
      status = '❌';
      errors.push(`${category}: 0/${coreCount} overridden (Walbrook has ${walbrookCount})`);
    } else if (streamCount < walbrookCount * 0.5) {
      status = '⚠️';
      warnings.push(`${category}: ${streamCount}/${coreCount} (Walbrook has ${walbrookCount})`);
    } else {
      status = '✅';
    }

    console.log(`     ${status} ${category}: ${streamCount}/${coreCount} (${pct}%) — Walbrook: ${walbrookCount} (${walbrookPct}%)`);
  }

  // 2. Check specific critical variables
  console.log('\n  🔑 Critical variable check:');
  const criticalVars = [
    '--crm-font', '--crm-l-radius', '--crm-border', '--crm-border-color',
    '--crm-primary-color', '--crm-primary-text-color',
    '--crm-page-bg-color', '--crm-container-bg-color',
    '--crm-text-color', '--crm-link-color',
    '--crm-shadow-block', '--crm-shadow-popup',
    '--crm-btn-radius', '--crm-btn-border',
    '--crm-contact-image-radius', '--crm-contact-radius',
    '--crm-dialog-radius', '--crm-tab-radius',
    '--crm-accordion-radius', '--crm-notify-radius',
  ];
  for (const v of criticalVars) {
    if (mainVars.has(v)) {
      console.log(`     ✅ ${v}: ${mainVars.get(v)}`);
    } else {
      console.log(`     ❌ ${v}: NOT SET (core default: ${coreVars.get(v) || '?'})`);
      errors.push(`Critical variable missing: ${v}`);
    }
  }

  // 3. Check dark mode coverage
  console.log('\n  🌙 Dark mode coverage:');
  const darkCritical = [
    '--crm-text-color', '--crm-page-bg-color', '--crm-container-bg-color',
    '--crm-paper', '--crm-link-color', '--crm-border-color',
    '--crm-primary-color', '--crm-success-color', '--crm-warning-color',
    '--crm-danger-color', '--crm-info-color',
    '--crm-heading-bg-color', '--crm-form-block-bg-color',
    '--crm-input-border-color', '--crm-table-row-hover-color',
    '--crm-accordion-header-bg-color', '--crm-dialog-body-bg-color',
    '--crm-dropdown-bg-color', '--crm-notify-bg-color',
  ];
  let darkMissing = 0;
  for (const v of darkCritical) {
    if (!darkVars.has(v)) {
      console.log(`     ⚠️  ${v}: not overridden in dark mode`);
      darkMissing++;
    }
  }
  if (darkMissing === 0) {
    console.log('     ✅ All critical dark variables present');
  } else {
    warnings.push(`Dark mode: ${darkMissing}/${darkCritical.length} critical variables missing`);
  }

  // 4. Check fonts
  console.log('\n  🔤 Font check:');
  const fontFaceCount = extractFontFaces(mainContent);
  const fontFiles = checkFontFiles(streamDir);
  if (fontFaceCount > 0) {
    console.log(`     📦 ${fontFaceCount} @font-face declarations`);
    console.log(`     📁 ${fontFiles.length} .woff2 files: ${fontFiles.join(', ')}`);
    // Check that each @font-face has a matching file
    const fontSrcRegex = /src:\s*url\('fonts\/([^']+)'\)/g;
    let srcMatch;
    while ((srcMatch = fontSrcRegex.exec(mainContent)) !== null) {
      const fontFile = srcMatch[1];
      if (!fontFiles.includes(fontFile)) {
        errors.push(`Font file referenced but missing: fonts/${fontFile}`);
        console.log(`     ❌ Missing file: fonts/${fontFile}`);
      }
    }
  } else {
    console.log('     ℹ️  No custom fonts (using core fonts)');
  }

  // 5. Check for invalid values
  console.log('\n  🔍 Value validation:');
  let invalidCount = 0;
  for (const [varName, value] of mainVars) {
    // Check radius vars are consistent with theme intent
    if (varName.includes('radius') && streamName === 'neukoelln' && value !== '0' && value !== '0px') {
      warnings.push(`${varName}: ${value} — Neukölln should use 0px radius`);
      invalidCount++;
    }
    if (varName.includes('radius') && streamName === 'prenzlauerberg' && value.includes('0px')) {
      warnings.push(`${varName}: ${value} — Prenzlauer Berg should use rounded radius`);
      invalidCount++;
    }
  }
  if (invalidCount === 0) {
    console.log('     ✅ No inconsistent values found');
  }

  // 6. Summary
  console.log(`\n  📋 Summary: ${mainVars.size} light vars, ${darkVars.size} dark vars`);
  console.log(`     Walbrook reference: ${walbrookMain.size} light, ${walbrookDark.size} dark`);
  console.log(`     Coverage: ${Math.round((mainVars.size / walbrookMain.size) * 100)}% of Walbrook`);

  // Print errors/warnings
  if (errors.length > 0) {
    console.log(`\n  ❌ ${errors.length} ERRORS:`);
    errors.forEach(e => console.log(`     - ${e}`));
  }
  if (warnings.length > 0) {
    console.log(`\n  ⚠️  ${warnings.length} WARNINGS:`);
    warnings.forEach(w => console.log(`     - ${w}`));
  }
  if (errors.length === 0 && warnings.length === 0) {
    console.log('\n  ✅ ALL CHECKS PASSED');
  }

  totalErrors += errors.length;
  totalWarnings += warnings.length;
}

// ===== FINAL SUMMARY =====
console.log(`\n${'='.repeat(60)}`);
console.log(`TOTAL: ${streams.length} streams, ${totalErrors} errors, ${totalWarnings} warnings`);
console.log('='.repeat(60));

process.exit(totalErrors > 0 ? 1 : 0);
