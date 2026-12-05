import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { parse, type Rule } from 'postcss';
import { transform } from 'lightningcss';
import { STREAMS_DIR } from './paths';

/** Global theme defaults live in unconditional, top-level :root rules. */
export function rootRules(css: string): Rule[] {
  return parse(css).nodes.filter(
    (node): node is Rule => node.type === 'rule' && node.selectors.includes(':root'),
  );
}

export function extractRootVars(css: string): Map<string, string> {
  const values = new Map<string, string>();
  for (const rule of rootRules(css)) {
    for (const node of rule.nodes) {
      if (node.type === 'decl' && node.prop.startsWith('--crm-')) values.set(node.prop, node.value);
    }
  }
  return values;
}

export function extractRootVarsFromFile(path: string): Map<string, string> {
  return extractRootVars(readFileSync(path, 'utf8'));
}

/** Inventory all declarations, including component-local and conditional values. */
export function extractVars(css: string): Map<string, string> {
  const values = new Map<string, string>();
  parse(css).walkDecls(/^--crm-/, (decl) => {
    values.set(decl.prop, decl.value);
  });
  return values;
}

export function countOverrides(core: Map<string, string>, theme: Map<string, string>): number {
  return [...core.keys()].filter((name) => theme.has(name)).length;
}

/** With a set of available names, follow fallbacks and return only unresolved references. */
export function referencedVars(css: string, available?: ReadonlySet<string>): Set<string> {
  const names = new Set<string>();
  transform({
    filename: 'stream.css',
    code: Buffer.from(css),
    visitor: {
      Variable(variable) {
        const name = variable.name.ident;
        // A defined variable consumes the value, so its fallback is never evaluated.
        if (available?.has(name)) return { raw: '0' };
        if (name.startsWith('--crm-') && (!available || !variable.fallback)) names.add(name);
        return undefined;
      },
    },
  });
  return names;
}

export function countFontFaces(css: string): number {
  return (css.match(/@font-face\s*\{[^}]+\}/g) ?? []).length;
}

/** List all stream directories (= stream ids) in streams/. */
export function listStreams(): string[] {
  return readdirSync(STREAMS_DIR).filter((d) => statSync(join(STREAMS_DIR, d)).isDirectory());
}

export interface StreamFiles {
  id: string;
  dir: string;
  main: string | null;
  dark: string | null;
  fonts: string | null;
}

export function readStream(id: string): StreamFiles {
  const dir = join(STREAMS_DIR, id);
  const read = (file: string): string | null =>
    existsSync(join(dir, file)) ? readFileSync(join(dir, file), 'utf8') : null;
  return {
    id,
    dir,
    main: read('_main.css'),
    dark: read('_dark.css'),
    fonts: read('fonts.css'),
  };
}
