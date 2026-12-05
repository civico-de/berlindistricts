/** Check stream variable references against global defaults and scoped component declarations. */
import { resolve } from 'node:path';
import { parse } from 'postcss';
import {
  extractRootVars,
  extractRootVarsFromFile,
  listStreams,
  readStream,
  referencedVars,
} from './lib/css-vars';
import { findRiverleaSource } from './lib/paths';
import { finding, type CheckResult, type Finding } from './lib/report';

/** Variables Riverlea defines outside _variables.css (browser/runtime). */
const KNOWN_EXTERNAL = new Set(['--crm-version']);

interface Scope {
  selector: string;
  contexts: string[];
  names: string[];
  css: string;
}

function readScopes(css: string): Scope[] {
  const scopes: Scope[] = [];
  parse(css).walk((node) => {
    if (node.type !== 'rule' && node.type !== 'atrule') return;
    const declarations = node.nodes?.filter((child) => child.type === 'decl') ?? [];
    if (!declarations.length) return;
    const names = declarations.map((decl) => decl.prop).filter((name) => name.startsWith('--crm-'));
    const block = `.probe { ${declarations.map((decl) => decl.toString()).join(';')} }`;
    const contexts: string[] = [];
    let parent = node.parent;
    while (parent && parent.type !== 'root') {
      if (parent.type === 'atrule') contexts.unshift(`@${parent.name} ${parent.params}`);
      if (parent.type === 'rule') contexts.unshift(parent.selector);
      parent = parent.parent;
    }
    const selectors = node.type === 'rule' ? node.selectors : [`@${node.name} ${node.params}`];
    for (const selector of selectors) scopes.push({ selector, contexts, names, css: block });
  });
  return scopes;
}

function providesTo(provider: Scope, consumer: Scope): boolean {
  if (!provider.contexts.every((context, i) => consumer.contexts[i] === context)) return false;
  if (provider.selector === ':root' || provider.selector === consumer.selector) return true;
  if (!consumer.selector.startsWith(provider.selector)) return false;
  // Prove explicit ancestor chains of type, class and ID selectors. Other selectors need a DOM.
  const descendant = consumer.selector.slice(provider.selector.length);
  return /^(?:(?:\s*>\s*|\s+)[\w.#-]+)+$/.test(descendant);
}

export function checkReferences(css: string, core: ReadonlySet<string>, baseCSS = ''): Finding[] {
  const globals = new Set([
    ...core,
    ...extractRootVars(baseCSS).keys(),
    ...extractRootVars(css).keys(),
  ]);
  if (!referencedVars(css, globals).size) return [];

  const consumers = readScopes(css);
  const providers = [...readScopes(baseCSS), ...consumers].filter((scope) => scope.names.length);
  const possible = new Set([...globals, ...providers.flatMap((scope) => scope.names)]);
  const findings: Finding[] = [];
  for (const scope of consumers) {
    const available = new Set(globals);
    for (const provider of providers) {
      if (providesTo(provider, scope))
        provider.names.forEach((name) => {
          available.add(name);
        });
    }
    const missing = referencedVars(scope.css, possible);
    for (const name of referencedVars(scope.css, available)) {
      if (missing.has(name) || scope.selector === ':root') {
        findings.push(
          finding('error', scope.selector, `var(${name}) has no available declaration or fallback`),
        );
      } else {
        findings.push(
          finding(
            'info',
            scope.selector,
            `var(${name}) needs DOM or conditional scope verification`,
          ),
        );
      }
    }
  }
  return findings;
}

export function run(): CheckResult {
  const findings: Finding[] = [];
  const riverlea = findRiverleaSource();

  if (!riverlea) {
    findings.push(
      finding(
        'warn',
        'riverlea',
        'Riverlea source checkout not found (set RIVERLEA_SRC); skipping references check.',
      ),
    );
    return { name: 'references', findings };
  }

  const light = new Set([
    ...KNOWN_EXTERNAL,
    ...extractRootVarsFromFile(resolve(riverlea, 'core/css/_variables.css')).keys(),
  ]);
  const dark = new Set([
    ...light,
    ...extractRootVarsFromFile(resolve(riverlea, 'core/css/_dark.css')).keys(),
  ]);

  for (const id of listStreams()) {
    const stream = readStream(id);
    const main = stream.main ?? '';
    for (const [file, css, globals, base] of [
      ['_main.css', main, light, ''],
      ['_dark.css', stream.dark, dark, main],
      ['fonts.css', stream.fonts, light, main],
    ] as const) {
      if (!css) continue;
      for (const issue of checkReferences(css, globals, base)) {
        findings.push(finding(issue.severity, id, `${file} (${issue.subject}): ${issue.message}`));
      }
    }
  }
  return { name: 'references', findings };
}
