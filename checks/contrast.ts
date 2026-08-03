/**
 * Contrast check: WCAG 2.1 contrast for declared token pairs, computed
 * from the effective CSS variable values (Riverlea core defaults
 * overlaid with the stream's overrides) — per stream, light AND dark.
 *
 * This runs at check time, before any browser test, and catches
 * palette-level failures axe-core only finds if the right screen
 * happens to be rendered. Pattern borrowed from GitHub Primer's
 * validate:contrast CI job and USWDS' token-pair contrast rules.
 */

import { resolve } from 'path';
import { compositeOver, contrastRatio, formatRgba, parseColor, type RGBA } from './lib/color';
import { extractVars, extractVarsFromFile, listStreams, readStream } from './lib/css-vars';
import { findRiverleaSource } from './lib/paths';
import { finding, type CheckResult, type Finding } from './lib/report';

interface Pair {
  fg: string;
  bg: string;
  /** WCAG minimum ratio: 4.5 for normal text, 3.0 for UI indicators. */
  min: number;
  what: string;
}

const PAIRS: Pair[] = [
  { fg: '--crm-text-color', bg: '--crm-page-bg-color', min: 4.5, what: 'body text on page' },
  {
    fg: '--crm-text-color',
    bg: '--crm-container-bg-color',
    min: 4.5,
    what: 'body text on container',
  },
  { fg: '--crm-link-color', bg: '--crm-container-bg-color', min: 4.5, what: 'links' },
  { fg: '--crm-primary-text-color', bg: '--crm-primary-color', min: 4.5, what: 'primary button' },
  {
    fg: '--crm-secondary-text-color',
    bg: '--crm-secondary-color',
    min: 4.5,
    what: 'secondary button',
  },
  {
    fg: '--crm-success-text-color',
    bg: '--crm-success-color',
    min: 4.5,
    what: 'success button/badge',
  },
  {
    fg: '--crm-warning-text-color',
    bg: '--crm-warning-color',
    min: 4.5,
    what: 'warning button/badge',
  },
  {
    fg: '--crm-danger-text-color',
    bg: '--crm-danger-color',
    min: 4.5,
    what: 'danger button/badge',
  },
  { fg: '--crm-info-text-color', bg: '--crm-info-color', min: 4.5, what: 'info button/badge' },
  { fg: '--crm-focus-color', bg: '--crm-container-bg-color', min: 3.0, what: 'focus indicator' },
  {
    fg: '--crm-alert-success-text-color',
    bg: '--crm-alert-success-bg-color',
    min: 4.5,
    what: 'success alert/help box',
  },
  {
    fg: '--crm-alert-warning-text-color',
    bg: '--crm-alert-warning-bg-color',
    min: 4.5,
    what: 'warning alert',
  },
  {
    fg: '--crm-alert-danger-text-color',
    bg: '--crm-alert-danger-bg-color',
    min: 4.5,
    what: 'danger alert',
  },
  {
    fg: '--crm-alert-info-text-color',
    bg: '--crm-alert-info-bg-color',
    min: 4.5,
    what: 'info alert',
  },
];

type VarMap = Map<string, string>;

function overlay(...maps: VarMap[]): VarMap {
  const out = new Map<string, string>();
  for (const m of maps) {
    for (const [k, v] of m) {
      out.set(k, v);
    }
  }
  return out;
}

/** Resolve var(--x) / var(--x, fallback) chains to a raw value string. */
function resolveValue(map: VarMap, value: string, depth = 0): string | null {
  if (depth > 20) return null;
  const m = value.match(/^var\(\s*(--[a-z0-9-]+)\s*(?:,\s*(.+))?\)$/i);
  if (!m) return value;
  const target = map.get(m[1]);
  if (target !== undefined) {
    return resolveValue(map, target.trim(), depth + 1);
  }
  return m[2] !== undefined ? resolveValue(map, m[2].trim(), depth + 1) : null;
}

function resolveColor(map: VarMap, varName: string): RGBA | null {
  const raw = map.get(varName);
  if (raw === undefined) return null;
  const resolved = resolveValue(map, raw.trim());
  return resolved ? parseColor(resolved) : null;
}

/** Resolve a background to an opaque color by compositing over page bg over white. */
function resolveOpaqueBg(map: VarMap, varName: string): RGBA | null {
  const color = resolveColor(map, varName);
  if (!color) return null;
  if (color.a >= 1) return color;
  let under: RGBA = { r: 255, g: 255, b: 255, a: 1 };
  if (varName !== '--crm-page-bg-color') {
    const page = resolveColor(map, '--crm-page-bg-color');
    if (page) under = compositeOver(page, under);
  }
  return compositeOver(color, under);
}

export function run(): CheckResult {
  const findings: Finding[] = [];
  const riverlea = findRiverleaSource();

  if (!riverlea) {
    findings.push(
      finding(
        'warn',
        'riverlea',
        'Riverlea source checkout not found (set RIVERLEA_SRC); skipping contrast check.',
      ),
    );
    return { name: 'contrast', findings };
  }

  const coreLight = extractVarsFromFile(resolve(riverlea, 'core/css/_variables.css'));
  const coreDark = extractVarsFromFile(resolve(riverlea, 'core/css/_dark.css'));

  for (const id of listStreams()) {
    const stream = readStream(id);
    if (!stream.main || !stream.dark) continue;

    const streamLight = extractVars(stream.main);
    const streamDark = extractVars(stream.dark);

    const modes: Array<[string, VarMap]> = [
      ['light', overlay(coreLight, streamLight)],
      ['dark', overlay(coreLight, streamLight, coreDark, streamDark)],
    ];

    for (const [mode, map] of modes) {
      for (const pair of PAIRS) {
        const bg = resolveOpaqueBg(map, pair.bg);
        let fg = resolveColor(map, pair.fg);
        if (!fg || !bg) continue; // not a resolvable color (gradient, unset, …)
        if (fg.a < 1) fg = compositeOver(fg, bg);

        const ratio = contrastRatio(fg, bg);
        if (ratio < pair.min) {
          const severity = ratio < 3.0 ? 'error' : 'warn';
          findings.push(
            finding(
              severity,
              `${id} (${mode})`,
              `${pair.what}: ${formatRgba(fg)} on ${formatRgba(bg)} = ${ratio.toFixed(2)}:1 (needs ${pair.min}:1) [${pair.fg} / ${pair.bg}]`,
            ),
          );
        }
      }
    }
  }

  return { name: 'contrast', findings };
}
