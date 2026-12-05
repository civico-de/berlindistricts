/**
 * WCAG 2.1 contrast for declared token pairs, from the effective variable
 * values (Riverlea defaults + stream overrides), light and dark. Catches
 * palette failures axe-core only sees when the right screen is rendered.
 */

import { resolve } from 'path';
import {
  compositeOver,
  contrastRatio,
  formatRgba,
  mixSrgb,
  parseColor,
  type RGBA,
} from './lib/color';
import { extractRootVars, extractRootVarsFromFile, listStreams, readStream } from './lib/css-vars';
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
  {
    fg: '--crm-input-toggle-button-bg',
    bg: '--crm-input-toggle-disabled-bg',
    min: 3,
    what: 'off switch thumb',
  },
  {
    fg: '--crm-input-toggle-button-bg',
    bg: '--crm-input-toggle-enabled-bg',
    min: 3,
    what: 'on switch thumb',
  },
  { fg: '--crm-text-color', bg: '--crm-page-bg-color', min: 4.5, what: 'body text on page' },
  {
    fg: '--crm-text-color',
    bg: '--crm-container-bg-color',
    min: 4.5,
    what: 'body text on container',
  },
  {
    fg: '--crm-dashlet-dashlets-color',
    bg: '--crm-dashlet-dashlets-bg-color',
    min: 4.5,
    what: 'available-dashlets summary',
  },
  { fg: '--crm-link-color', bg: '--crm-container-bg-color', min: 4.5, what: 'links' },
  { fg: '--crm-primary-text-color', bg: '--crm-primary-color', min: 4.5, what: 'primary button' },
  {
    fg: '--crm-secondary-text-color',
    bg: '--crm-secondary-color',
    min: 4.5,
    what: 'secondary / cancel button',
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
  {
    fg: '--crm-input-border-color',
    bg: '--crm-container-bg-color',
    min: 3,
    what: 'input outline on form panel',
  },
  {
    fg: '--crm-input-border-color',
    bg: '--crm-page-bg-color',
    min: 3,
    what: 'input outline on page',
  },
  { fg: '--crm-focus-color', bg: '--crm-container-bg-color', min: 3.0, what: 'focus indicator' },
  { fg: '--crm-heading-color', bg: '--crm-heading-bg-color', min: 4.5, what: 'section heading' },
  {
    fg: '--crm-secondary-hover-text-color',
    bg: '--crm-secondary-hover-color',
    min: 4.5,
    what: 'cancel button on hover or focus',
  },
  {
    fg: '--crm-btn-danger-text-color',
    bg: '--crm-btn-danger-bg-color',
    min: 4.5,
    what: 'delete button',
  },
  {
    fg: '--crm-text-color',
    bg: '--crm-paper',
    min: 4.5,
    what: 'text on paper, including Neukölln cancel buttons',
  },
  // Riverlea forces a light ground under --crm-text-dark-color: datepicker today
  // and month-arrow hover on gray-100, <mark> on yellow.
  { fg: '--crm-text-dark-color', bg: '--crm-c-gray-100', min: 4.5, what: 'datepicker today' },
  { fg: '--crm-text-dark-color', bg: '--crm-c-yellow', min: 4.5, what: 'marked text' },
  {
    fg: '--crm-input-placeholder-color',
    bg: '--crm-input-bg-color',
    min: 4.5,
    what: 'input placeholder',
  },
  // accent-color: fill of checked checkboxes and radios.
  {
    fg: '--crm-input-radio-color',
    bg: '--crm-container-bg-color',
    min: 3.0,
    what: 'checked checkbox',
  },
  {
    fg: '--crm-accordion-header-color',
    bg: '--crm-accordion-header-bg-color',
    min: 4.5,
    what: 'accordion header',
  },
  {
    fg: '--crm-dashlet-header-color',
    bg: '--crm-dashlet-header-bg-color',
    min: 4.5,
    what: 'dashlet header',
  },
  {
    fg: '--crm-dialog-header-color',
    bg: '--crm-dialog-header-bg-color',
    min: 4.5,
    what: 'dialog header',
  },
  {
    fg: '--crm-contact-header-color',
    bg: '--crm-contact-header-bg-color',
    min: 4.5,
    what: 'contact header',
  },
  {
    fg: '--crm-table-header-color',
    bg: '--crm-table-header-bg-color',
    min: 4.5,
    what: 'table header',
  },
  { fg: '--crm-tab-color', bg: '--crm-tab-bg-color', min: 4.5, what: 'inactive tab' },
  { fg: '--crm-input-color', bg: '--crm-input-bg-color', min: 4.5, what: 'input text' },
  {
    fg: '--crm-contact-tab-count-color',
    bg: '--crm-contact-tab-count-bg-color',
    min: 4.5,
    what: 'contact tab count',
  },
  {
    fg: '--crm-wizard-active-color',
    bg: '--crm-wizard-active-bg-color',
    min: 4.5,
    what: 'active wizard step',
  },
  {
    fg: '--crm-accordion2-header-color',
    bg: '--crm-accordion2-header-bg-color',
    min: 4.5,
    what: 'secondary accordion header',
  },
  // searchForm.css: letter links sit on their own item ground, inactive letters on the bar.
  { fg: '--crm-link-color', bg: '--crm-filter-item-bg-color', min: 4.5, what: 'alpha filter link' },
  { fg: '--crm-text-color', bg: '--crm-filter-bg-color', min: 4.5, what: 'alpha filter letter' },
  // Riverlea paints checked checkbox-list items with this token; their labels keep the text colour.
  {
    fg: '--crm-text-color',
    bg: '--crm-form-checkbox-list-bg-color',
    min: 4.5,
    what: 'checked checkbox-list item',
  },
  {
    fg: '--crm-input-label-color',
    bg: '--crm-container-bg-color',
    min: 4.5,
    what: 'input label',
  },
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
  ...(['success', 'warning', 'danger', 'info'] as const).map((k) => ({
    fg: `--crm-alert-${k}-text-color`,
    bg: `--crm-alert-${k}-row-hover-color`,
    min: 4.5,
    what: `hovered ${k} table row`,
  })),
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

/** Splits on commas outside parentheses. */
function topLevelArgs(s: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') depth++;
    else if (s[i] === ')') depth--;
    else if (s[i] === ',' && depth === 0) {
      args.push(s.slice(start, i).trim());
      start = i + 1;
    }
  }
  args.push(s.slice(start).trim());
  return args;
}

/** Resolves a literal, a var() chain or `color-mix(in srgb, A [p%], B [q%])`. */
function resolveColorValue(map: VarMap, value: string, depth = 0): RGBA | null {
  const resolved = resolveValue(map, value.trim());
  if (!resolved || depth > 20) return null;
  const mix = resolved.match(/^color-mix\(\s*in srgb\s*,([\s\S]+)\)$/i);
  if (!mix) return parseColor(resolved);
  const parts = topLevelArgs(mix[1]).map((arg) => {
    const m = arg.match(/^([\s\S]+?)\s+(\d+(?:\.\d+)?|\.\d+)%$/);
    return {
      color: resolveColorValue(map, m ? m[1] : arg, depth + 1),
      pct: m ? Number(m[2]) : null,
    };
  });
  if (parts.length !== 2 || !parts[0].color || !parts[1].color) return null;
  return mixSrgb(parts[0].color, parts[0].pct, parts[1].color, parts[1].pct);
}

function resolveColor(map: VarMap, varName: string): RGBA | null {
  const raw = map.get(varName);
  if (raw === undefined) return null;
  return resolveColorValue(map, raw);
}

/** Resolve a background to an opaque color by compositing over page bg over white. */
function resolveOpaqueBg(map: VarMap, varName: string): RGBA | null {
  // An unset ground paints nothing; the element sits on its container.
  if (resolveValue(map, map.get(varName) ?? '') === 'unset') {
    return resolveOpaqueBg(map, '--crm-container-bg-color');
  }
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

  const coreLight = extractRootVarsFromFile(resolve(riverlea, 'core/css/_variables.css'));
  const coreDark = extractRootVarsFromFile(resolve(riverlea, 'core/css/_dark.css'));

  for (const id of listStreams()) {
    const stream = readStream(id);
    if (!stream.main || !stream.dark) continue;

    const streamLight = extractRootVars(stream.main);
    const streamDark = extractRootVars(stream.dark);

    const modes: Array<[string, VarMap]> = [
      ['light', overlay(coreLight, streamLight)],
      ['dark', overlay(coreLight, streamLight, coreDark, streamDark)],
    ];

    for (const [mode, map] of modes) {
      for (const pair of PAIRS) {
        const bg = resolveOpaqueBg(map, pair.bg);
        let fg = resolveColor(map, pair.fg);
        if (!fg || !bg) {
          findings.push(
            finding(
              'error',
              `${id} (${mode})`,
              `${pair.what}: ${pair.fg} / ${pair.bg} does not resolve to a colour`,
            ),
          );
          continue;
        }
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
