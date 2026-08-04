#!/usr/bin/env bun
/**
 * Dump all Riverlea CSS variables with defaults, grouped by category.
 * Shows which ones a given stream already defines vs. missing.
 *
 * Usage: bun scripts/dump-all-variables.ts [stream-name]
 *   Default: neukoelln
 *
 * Output: A complete variable template ready to fill in.
 */

import { existsSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { findRiverleaSource } from '../checks/lib/paths';

const __dirname = dirname(fileURLToPath(import.meta.url));

const streamName = process.argv[2] || 'neukoelln';
const riverlea = findRiverleaSource();
if (!riverlea) {
  console.error('Riverlea source checkout not found — set RIVERLEA_SRC or clone civicrm-core.');
  process.exit(1);
}
const variablesPath = resolve(riverlea, 'core/css/_variables.css');
const streamPath = resolve(__dirname, `../streams/${streamName}/_main.css`);
const outPath = resolve(__dirname, '../extracted/variable-template.css');

interface CoreVar {
  name: string;
  default: string;
  section: string;
}

type TemplateVar = CoreVar & { streamValue: string | undefined };

function parseVariables(css: string): Map<string, CoreVar> {
  const vars = new Map<string, CoreVar>();
  const lines = css.split('\n');
  let currentComment = '';

  for (const line of lines) {
    // Track section comments
    if (line.trim().startsWith('/*')) {
      currentComment = line.replace(/\/\*+|\*+\//g, '').trim();
      continue;
    }
    if (line.trim().startsWith('*')) {
      currentComment = line
        .replace(/^\s*\*+\s*/, '')
        .replace(/\*+\/\s*$/, '')
        .trim();
      continue;
    }

    const match = line.match(/^\s+(--crm[a-zA-Z0-9_-]+)\s*:\s*([^;]+);/);
    if (match) {
      vars.set(match[1], {
        name: match[1],
        default: match[2].trim(),
        section: currentComment || 'uncategorized',
      });
    }
  }
  return vars;
}

function parseStreamVars(css: string): Map<string, string> {
  const vars = new Map<string, string>();
  const lines = css.split('\n');
  for (const line of lines) {
    const match = line.match(/^\s+(--crm[a-zA-Z0-9_-]+)\s*:\s*([^;]+);/);
    if (match) {
      vars.set(match[1], match[2].trim());
    }
  }
  return vars;
}

function main() {
  if (!existsSync(variablesPath)) {
    console.error('Riverlea _variables.css not found');
    process.exit(1);
  }

  const coreCSS = readFileSync(variablesPath, 'utf-8');
  const coreVars = parseVariables(coreCSS);

  let streamVars = new Map<string, string>();
  if (existsSync(streamPath)) {
    streamVars = parseStreamVars(readFileSync(streamPath, 'utf-8'));
  }

  // Group by section (preserving order from file)
  const sections = new Map<string, TemplateVar[]>();
  for (const [name, info] of coreVars) {
    const sec = info.section || 'other';
    const bucket = sections.get(sec) ?? [];
    bucket.push({ ...info, streamValue: streamVars.get(name) });
    sections.set(sec, bucket);
  }

  // Console output
  let defined = 0;
  let missing = 0;

  console.log(`\nRiverlea variables: ${coreVars.size}`);
  console.log(`${streamName} defines: ${streamVars.size}`);
  console.log(`Missing: ${coreVars.size - streamVars.size}\n`);

  // Build template CSS
  let template = `/*\n * Complete Riverlea variable template for: ${streamName}\n * Generated: ${new Date().toISOString()}\n *\n * Variables marked [MISSING] need values for full theme coverage.\n * Variables marked [SET] already have stream-specific values.\n */\n\n:root {\n`;

  for (const [section, vars] of sections) {
    template += `\n/* ${section} */\n`;
    console.log(`\n=== ${section} (${vars.length} vars) ===`);

    for (const v of vars) {
      const has = v.streamValue !== undefined;
      if (has) defined++;
      else missing++;

      const marker = has ? '[SET]    ' : '[MISSING]';
      const currentVal = has ? v.streamValue : v.default;
      const defaultNote = has && v.streamValue !== v.default ? ` /* default: ${v.default} */` : '';

      console.log(`  ${marker} ${v.name}: ${currentVal}${has ? '' : ` (default: ${v.default})`}`);
      template += `  ${v.name}: ${currentVal};${defaultNote}\n`;
    }
  }

  template += '}\n';

  writeFileSync(outPath, template);
  console.log(`\n--- Summary ---`);
  console.log(`Defined: ${defined}/${coreVars.size}`);
  console.log(`Missing: ${missing}/${coreVars.size}`);
  console.log(`Coverage: ${((defined / coreVars.size) * 100).toFixed(1)}%`);
  console.log(`\nTemplate written to: ${outPath}`);
}

main();
