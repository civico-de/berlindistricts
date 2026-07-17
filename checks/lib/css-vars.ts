import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { STREAMS_DIR } from './paths';

/** Extract all `--crm-*: value;` declarations from a CSS string. */
export function extractVars(css: string): Map<string, string> {
  const vars = new Map<string, string>();
  const regex = /^\s*(--crm-[a-z0-9-]+)\s*:\s*(.+?)\s*;/gm;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(css)) !== null) {
    vars.set(match[1], match[2]);
  }
  return vars;
}

export function extractVarsFromFile(path: string): Map<string, string> {
  return extractVars(readFileSync(path, 'utf8'));
}

export function countFontFaces(css: string): number {
  return (css.match(/@font-face\s*\{[^}]+\}/g) || []).length;
}

/** List all stream directories (= stream ids) in streams/. */
export function listStreams(): string[] {
  return readdirSync(STREAMS_DIR).filter((d) =>
    statSync(join(STREAMS_DIR, d)).isDirectory()
  );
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
