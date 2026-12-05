#!/usr/bin/env bun
/** Write a categorized inventory of the global light-mode Riverlea variables for a stream. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { extractRootVars, listStreams, readStream, rootRules } from '../checks/lib/css-vars';
import { findRiverleaSource, REPO_ROOT } from '../checks/lib/paths';

const streamName = process.argv[2] ?? 'mitte-galerie';
const riverlea = findRiverleaSource();
if (!riverlea)
  throw new Error(
    'Riverlea source checkout not found. Set RIVERLEA_SRC or run bun run sync:riverlea.',
  );
if (!listStreams().includes(streamName)) throw new Error(`Unknown stream: ${streamName}`);
const css = readStream(streamName).main;
if (!css) throw new Error(`Missing streams/${streamName}/_main.css`);

const stream = extractRootVars(css);
const core = readFileSync(resolve(riverlea, 'core/css/_variables.css'), 'utf8');
const inventory = new Map<string, { section: string; value: string }>();
for (const rule of rootRules(core)) {
  let section = 'Other';
  for (const node of rule.nodes) {
    if (node.type === 'comment' && node.source?.start?.line !== node.prev()?.source?.end?.line) {
      section = node.text;
    } else if (node.type === 'decl' && node.prop.startsWith('--crm-')) {
      inventory.set(node.prop, { section, value: node.value });
    }
  }
}
if (!inventory.size) throw new Error('Empty Riverlea :root variable inventory.');

const lines = [
  `/* Global light-mode Riverlea variables for ${streamName}. Inherited values are commented out. */`,
  ':root {',
];
let lastSection = '';
let set = 0;
for (const [name, { section, value }] of inventory) {
  if (lastSection !== section) {
    lastSection = section;
    lines.push('', `  /* ${section} */`);
    console.log(`\n${section}`);
  }
  const override = stream.get(name);
  if (override === undefined) {
    console.log(`  [INHERITED] ${name}: ${value}`);
    lines.push(`  /* ${name}: ${value}; */`);
  } else {
    set++;
    console.log(`  [SET] ${name}: ${override}`);
    lines.push(`  ${name}: ${override};`);
  }
}
lines.push('}', '');
const output = resolve(REPO_ROOT, 'extracted/variable-template.css');
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, lines.join('\n'));
console.log(
  `\n${streamName}: ${set}/${inventory.size} core variables set on :root, ${inventory.size - set} inherited.`,
);
console.log(`Variable template: ${output}`);
