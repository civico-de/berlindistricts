/**
 * Custom-CSS check: audits the hand-written CSS after the :root block of each
 * stream's _main.css. Warns on rule groups without an explaining comment and on
 * declarations Riverlea already drives through a variable on the same selector,
 * unless the group comment names that variable.
 */

import { readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { listStreams, readStream } from './lib/css-vars';
import { findRiverleaSource } from './lib/paths';
import { finding, type CheckResult, type Finding } from './lib/report';

/** Properties with no Riverlea variable — legitimate custom CSS. */
const STRUCTURAL_PROPERTIES = new Set([
  'font-variant-numeric',
  'backdrop-filter',
  '-webkit-backdrop-filter',
  'accent-color',
  'scrollbar-width',
  'scrollbar-color',
]);

/** selector → property → variables Riverlea uses for it. */
export type RiverleaIndex = Map<string, Map<string, Set<string>>>;

export interface Rule {
  selectors: string[];
  declarations: Array<{ property: string; value: string; important: boolean }>;
}

export interface Group {
  /** 1-based line of the group's first line in the analysed CSS. */
  line: number;
  /** Leading comment text, empty when the group has none. */
  comment: string;
  rules: Rule[];
}

/** Blanks comments and quoted strings, keeping length and newlines, so braces in them do not count. */
function blankStringsAndComments(css: string): string {
  const blank = (m: string) => m.replace(/[^\n]/g, ' ');
  return css.replace(/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, (m) =>
    m.startsWith('/*') ? blank(m) : m[0] + blank(m.slice(1, -1)) + m[0],
  );
}

const normalizeSelector = (s: string) =>
  s
    .replace(/\s+/g, ' ')
    .replace(/\s*>\s*/g, ' > ')
    .trim();

/** Top-level rules of a CSS string; at-rule blocks are descended into. String contents come back blanked. */
export function parseRules(css: string): Rule[] {
  const rules: Rule[] = [];
  const text = blankStringsAndComments(css);
  const walk = (src: string) => {
    let i = 0;
    while (i < src.length) {
      const open = src.indexOf('{', i);
      if (open === -1) return;
      const prelude = src.slice(i, open).trim();
      let depth = 1;
      let j = open + 1;
      while (j < src.length && depth > 0) {
        if (src[j] === '{') depth++;
        else if (src[j] === '}') depth--;
        j++;
      }
      const body = src.slice(open + 1, j - 1);
      if (prelude.startsWith('@')) {
        walk(body);
      } else if (prelude) {
        rules.push({
          selectors: prelude.split(',').map(normalizeSelector).filter(Boolean),
          declarations: body
            .split(';')
            .map((d) => d.match(/^\s*([\w-]+)\s*:\s*([\s\S]+?)\s*$/))
            .filter((m): m is RegExpMatchArray => m !== null)
            .map((m) => {
              const important = /!important$/.test(m[2]);
              return {
                property: m[1],
                value: m[2].replace(/\s*!important$/, ''),
                important,
              };
            }),
        });
      }
      i = j;
    }
  };
  walk(text);
  return rules;
}

/** Splits CSS into groups at blank lines and top-level comments; each keeps its leading comment. */
export function parseGroups(css: string): Group[] {
  const groups: Group[] = [];
  const lines = css.split('\n');
  const structure = blankStringsAndComments(css).split('\n');
  let start = 0;
  let depth = 0;
  const flush = (end: number) => {
    const chunk = lines.slice(start, end).join('\n');
    const rules = parseRules(chunk);
    if (rules.length > 0) {
      const comment = chunk.trimStart().match(/^\/\*([\s\S]*?)\*\//)?.[1] ?? '';
      groups.push({ line: start + 1, comment: comment.trim(), rules });
    }
    start = end;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (depth === 0 && (line === '' || line.startsWith('/*'))) flush(i);
    depth += (structure[i].match(/{/g) ?? []).length - (structure[i].match(/}/g) ?? []).length;
  }
  flush(lines.length);
  return groups;
}

export function buildRiverleaIndex(cssFiles: string[]): RiverleaIndex {
  const index: RiverleaIndex = new Map();
  for (const css of cssFiles) {
    for (const rule of parseRules(css)) {
      for (const decl of rule.declarations) {
        const vars = [...decl.value.matchAll(/var\(\s*(--crm-[a-z0-9-]+)/g)].map((m) => m[1]);
        if (vars.length === 0) continue;
        for (const selector of rule.selectors) {
          const byProp = index.get(selector) ?? new Map<string, Set<string>>();
          const set = byProp.get(decl.property) ?? new Set<string>();
          for (const v of vars) set.add(v);
          byProp.set(decl.property, set);
          index.set(selector, byProp);
        }
      }
    }
  }
  return index;
}

/** Text after the closing brace of the :root block, plus its 0-based line offset. */
export function customSection(main: string): { css: string; lineOffset: number } {
  const start = main.indexOf(':root');
  if (start === -1) return { css: main, lineOffset: 0 };
  let depth = 0;
  for (let i = main.indexOf('{', start); i < main.length; i++) {
    if (main[i] === '{') depth++;
    else if (main[i] === '}' && --depth === 0) {
      return { css: main.slice(i + 1), lineOffset: main.slice(0, i + 1).split('\n').length - 1 };
    }
  }
  return { css: '', lineOffset: 0 };
}

export function analyze(id: string, main: string, riverlea: RiverleaIndex): Finding[] {
  const findings: Finding[] = [];
  const { css, lineOffset } = customSection(main);
  const groups = parseGroups(css);
  let declarations = 0;
  let important = 0;
  let structural = 0;

  for (const group of groups) {
    const line = group.line + lineOffset;
    if (!group.comment) {
      findings.push(
        finding(
          'warn',
          id,
          `_main.css L${line}: custom CSS group (${group.rules[0].selectors[0]} …) has no comment explaining why no variable covers it`,
        ),
      );
    }
    for (const rule of group.rules) {
      for (const decl of rule.declarations) {
        declarations++;
        if (decl.important) important++;
        if (STRUCTURAL_PROPERTIES.has(decl.property)) structural++;
        for (const selector of rule.selectors) {
          // A comment naming the variable documents why it is not used here.
          const vars = [...(riverlea.get(selector)?.get(decl.property) ?? [])].filter(
            (v) => !group.comment.includes(v),
          );
          if (vars.length > 0) {
            findings.push(
              finding(
                'warn',
                id,
                `_main.css L${line}: "${selector} { ${decl.property} }" is driven by ${vars.join(', ')} in Riverlea — set the variable, or name it in the group comment with the reason it cannot be used`,
              ),
            );
          }
        }
      }
    }
  }

  if (groups.length > 0) {
    findings.push(
      finding(
        'info',
        id,
        `Custom CSS after :root: ${groups.length} groups, ${declarations} declarations, ${important}× !important, ${structural} structural (no variable exists)`,
      ),
    );
  }
  return findings;
}

function riverleaCss(root: string): string[] {
  const dirs = [resolve(root, 'core/css'), resolve(root, 'core/css/components')];
  return dirs.flatMap((dir) =>
    readdirSync(dir)
      .filter((f) => f.endsWith('.css') && f !== '_variables.css' && f !== '_dark.css')
      .map((f) => readFileSync(join(dir, f), 'utf8')),
  );
}

export function run(): CheckResult {
  const findings: Finding[] = [];
  const riverlea = findRiverleaSource();
  if (!riverlea) {
    findings.push(
      finding(
        'warn',
        'riverlea',
        'Riverlea source checkout not found (set RIVERLEA_SRC); skipping custom-css check.',
      ),
    );
    return { name: 'custom-css', findings };
  }
  const index = buildRiverleaIndex(riverleaCss(riverlea));

  for (const id of listStreams()) {
    const stream = readStream(id);
    if (stream.main) findings.push(...analyze(id, stream.main, index));
  }
  return { name: 'custom-css', findings };
}
