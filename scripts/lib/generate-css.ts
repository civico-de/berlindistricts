/**
 * Pure CSS/managed-record generation for Berlin Streams.
 * Kept side-effect free so checks and comparison tools can import it.
 */

import { THEME_BASES, type StreamVariant, type ThemeBase } from './stream-definitions';

/** Emit `  <name>: <value>;\n` when value is set, else nothing. */
function opt(value: string | undefined, name: string): string {
  return value ? `  ${name}: ${value};\n` : '';
}

export function generateMainCSS(variant: StreamVariant): string {
  const base = THEME_BASES[variant.base];
  const c = variant.light;

  // Font faces are loaded via separate fonts.css (see berlinstreams.php hook)
  // NOT included in _main.css because river.css is served via AssetBuilder
  // and relative font URLs don't resolve from that context.

  return dedupeRootVars(`/*
    Name: ${variant.label};
    Description: ${variant.description};
*/

:root {
/* COLOUR NAMES */
  --crm-c-gray-900: ${c.gray900};
  --crm-c-gray-800: ${c.gray800};
  --crm-c-gray-700: ${c.gray700};
  --crm-c-gray-600: ${c.textMuted};
  --crm-c-gray-300: ${c.gray300 ?? (c.borderColor === c.gray900 ? '#c4c4c4' : '#e0e0e0')};
  --crm-c-gray-200: ${c.gray200 ?? '#d9d9d9'};
  --crm-c-gray-100: ${c.gray100 ?? '#ebebeb'};
  --crm-c-gray-050: ${c.gray050 ?? c.pageBg};
${opt(c.gray500, '--crm-c-gray-500')}${opt(c.gray400, '--crm-c-gray-400')}${opt(c.gray025, '--crm-c-gray-025')}${opt(c.darkest, '--crm-c-darkest')}  --crm-c-blue: ${c.accentLight};
  --crm-c-blue-mid: ${c.accent};
  --crm-c-blue-dark: ${c.accent};
  --crm-c-blue-darker: ${c.accentHover};
  --crm-c-blue-light: ${c.accentLight};
  --crm-c-green: ${c.green ?? '#7ed59f'};
  --crm-c-green-light: ${c.greenLight ?? '#e8f6ee'};
  --crm-c-green-dark: ${c.success};
  --crm-c-red: ${c.danger};
  --crm-c-red-light: ${c.redLight ?? '#fce4ec'};
  --crm-c-red-dark: ${c.danger};
  --crm-c-amber: ${c.warning};
  --crm-c-amber-light: ${c.amberLight ?? '#fff3e0'};
  --crm-c-yellow: #fdd835;
${opt(c.yellowLight, '--crm-c-yellow-light')}  --crm-c-teal: ${c.accent};
  --crm-c-teal-dark: ${c.accentHover};

/* PRACTICAL COLOURS */
  --crm-text-color: ${c.textColor};
  --crm-text-dark-color: ${c.textColor};
  --crm-link-color: ${c.accent};
  --crm-link-hover-color: ${c.accentHover};
  --crm-link-decoration-hover: ${base.linkDecorationHover};
  --crm-focus-color: ${c.accent};
  --crm-page-bg-color: ${c.pageBg};
  --crm-container-bg-color: ${c.containerBg};
  --crm-border-color: ${c.borderColor};
  --crm-drag-bg-color: var(--crm-layer2-bg-color);
  --crm-code-bg-color: var(--crm-layer2-bg-color);

/* EMPHASIS COLOURS */
  --crm-primary-color: ${c.accent};
  --crm-primary-hover-color: ${c.accentHover};
  --crm-primary-text-color: #ffffff;
  --crm-secondary-color: ${c.secondary};
  --crm-secondary-text-color: ${c.secondaryText ?? '#ffffff'};
  --crm-success-color: ${c.success};
  --crm-success-text-color: #ffffff;
  --crm-success-light-color: var(--crm-c-green-light);
  --crm-success-ink-color: ${c.success};
  --crm-warning-color: ${c.warning};
  --crm-warning-text-color: #ffffff;
  --crm-warning-light-color: var(--crm-c-amber-light);
  --crm-warning-ink-color: ${c.warning};
  --crm-danger-color: ${c.danger};
  --crm-danger-text-color: #ffffff;
  --crm-danger-light-color: var(--crm-c-red-light);
  --crm-danger-ink-color: ${c.danger};
  --crm-info-color: ${c.info};
  --crm-info-text-color: #ffffff;
  --crm-info-light-color: var(--crm-c-blue-light);
  --crm-info-ink-color: ${c.info};

/* SHADOWS */
  --crm-shadow-block: ${base.shadowBlock};
  --crm-shadow-popup: ${base.shadowPopup};

/* SIZES */
  --crm-l-radius: ${base.radius};
  --crm-padding-inset: ${base.paddingInset};
  --crm-page-padding: ${base.pagePadding};

/* TYPOGRAPHY */
  --crm-font-system: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --crm-font: ${base.font};
  --crm-heading-bg-color: var(--crm-layer2-bg-color);
  --crm-heading-color: var(--crm-text-dark-color);
  --crm-heading-padding: var(--crm-l-medium-2) var(--crm-l-medium);
  --crm-heading-margin: 0;
  --crm-heading-radius: ${base.headingRadius};

/* BORDERS */
  --crm-border: ${base.border};

/* BUTTONS */
  --crm-btn-txt-transform: ${base.btnTransform};
  --crm-btn-radius: ${base.radius};
  --crm-btn-border: ${base.btnBorder};
  --crm-btn-padding-block: var(--crm-l-medium);
  --crm-btn-padding-inline: var(--crm-l-reg-2);
  --crm-btn-small-padding: var(--crm-l-small-1) var(--crm-l-medium-1);
  --crm-btn-height: 36px;

/* TABLES */
  --crm-table-outside-border: ${base.tableOutsideBorder};
  --crm-table-row-border: ${base.tableRowBorder};
  --crm-table-column-border: ${base.tableColumnBorder};
  --crm-table-header-border-bottom: ${base.tableHeaderBorder};
  --crm-table-row-bg-color: var(--crm-container-bg-color);
  --crm-table-row-hover-color: var(--crm-c-gray-100);
  --crm-table-sort-color: var(--crm-c-gray-500);
  --crm-table-nested-padding: 0 0 var(--crm-l-reg) 0;
  --crm-table-nested-border: 0 solid transparent;

/* PANELS */
  --crm-panel-head-margin: var(--crm-l-medium-2);
  --crm-panel-head-height: 44px;

/* ACCORDIONS */
  --crm-accordion-icon: "\\f105";
  --crm-accordion-icon-color: unset;
  --crm-accordion-icon-spacing: var(--crm-l-medium-3);
  --crm-accordion-gap: 0;
  --crm-accordion-radius: ${base.radius};
  --crm-accordion-header-bg-color: var(--crm-layer1-bg-color);
  --crm-accordion-header-bg-active-color: var(--crm-layer2-bg-color);
  --crm-accordion-header-color: var(--crm-text-color);
  --crm-accordion-header-padding: var(--crm-l-medium-2) var(--crm-l-medium-3);
  --crm-accordion-border: var(--crm-border);
  --crm-accordion-border-width: unset;
  --crm-accordion-body-bg-color: transparent;
  --crm-accordion-body-box-shadow: ${base.accordionBodyShadow};
  --crm-accordion2-header-bg-color: var(--crm-primary-color);
  --crm-accordion2-header-bg-active-color: var(--crm-primary-hover-color);
  --crm-accordion2-header-weight: bold;
  --crm-accordion2-header-color: var(--crm-primary-text-color);
  --crm-accordion2-header-padding: var(--crm-accordion-header-padding);
  --crm-accordion2-border: 0;
  --crm-accordion2-body-bg-color: transparent;
  --crm-accordion2-body-padding: 0;

/* ALERTS */
  --crm-alert-border-width: ${base.alertBorderWidth};
  --crm-alert-padding: var(--crm-l-reg) var(--crm-l-reg-2);
  --crm-alert-success-text-color: var(--crm-success-ink-color);
  --crm-alert-danger-text-color: var(--crm-danger-ink-color);
  --crm-alert-info-text-color: var(--crm-info-ink-color);

/* FORM */
  --crm-form-block-padding: var(--crm-l-reg);
  --crm-form-block-border-radius: ${base.radius};
  --crm-input-bg-color: var(--crm-container-bg-color);
  --crm-input-border-color: var(--crm-c-gray-300);
  --crm-input-border-radius: ${base.radius};
  --crm-input-box-shadow: ${base.inputBoxShadow};
  --crm-input-padding: var(--crm-l-xsmall-1) var(--crm-l-medium-1);
  --crm-input-label-weight: bold;
  --crm-input-radio-color: var(--crm-primary-color);
  --crm-form-fieldset-border-color: unset;
  --crm-form-fieldset-border-width: 0;
  --crm-form-fieldset-padding: 0;

/* TABS */
  --crm-tabs-bg-color: var(--crm-layer1-bg-color);
  --crm-tabs-padding: var(--crm-l-medium) var(--crm-l-medium) 0 var(--crm-l-medium);
  --crm-tabs-border: var(--crm-border);
  --crm-tabs-radius: ${base.radius};
  --crm-tab-radius: ${base.radius};
  --crm-tab-hover-bg-color: var(--crm-paper);
  --crm-tab-bg-active: var(--crm-container-bg-color);
  --crm-tab-hang: 0;
  --crm-tab-padding: var(--crm-l-medium-2) var(--crm-l-reg-1) var(--crm-l-medium);
  --crm-tab-weight: bold;
  --crm-tab-count-bg-color: transparent;
  --crm-tab-count-color: var(--crm-text-color);
  --crm-tab-active-border: var(--crm-border);

/* CONTACT DASHBOARD */
  --crm-contact-border: 0 solid transparent;
  --crm-contact-radius: ${base.radius};
  --crm-contact-direction: ${base.contactDirection};
  --crm-contact-side-tabs-width: ${base.contactSideTabsWidth};
  --crm-contact-tabs-flow: ${base.contactTabsFlow};
  --crm-contact-tabs-gap: 0;
  --crm-contact-tabs-bg-color: var(--crm-container-bg-color);
  --crm-contact-tabs-padding: unset;
  --crm-contact-tab-bg-color: transparent;
  --crm-contact-tab-hover-bg-color: var(--crm-layer2-bg-color);
  --crm-contact-tab-padding: var(--crm-l-reg) var(--crm-l-reg-1);
  --crm-contact-tab-border: var(--crm-contact-border);
  --crm-contact-tab-hover-border: unset;
  --crm-contact-tab-count-bg-color: var(--crm-primary-color);
  --crm-contact-tab-count-color: var(--crm-text-light-color);
  --crm-contact-tab-hang: 0;
  --crm-contact-icon-size: var(--crm-l-medium-2);
  --crm-contact-box-shadow: ${base.contactBoxShadow};
  --crm-contact-panel-padding: var(--crm-l-reg-2);
  --crm-contact-edit-border: 1px dashed var(--crm-c-gray-900);
  --crm-contact-block-padding: var(--crm-l-medium-2);
  --crm-contact-block-bg-color: var(--crm-container-bg-color);
  --crm-contact-label-bg-color: var(--crm-container-bg-color);
  --crm-contact-header-bg-color: ${c.gray900};
  --crm-contact-header2-bg-color: ${c.gray800};
  --crm-contact-header-color: var(--crm-text-light-color);
  --crm-contact-header-size: var(--crm-l-large);
  --crm-contact-header-padding: var(--crm-l-reg) var(--crm-l-reg-1);
  --crm-contact-image-size: 100px;
  --crm-contact-image-radius: ${base.contactImageRadius};
  --crm-contact-image-right: 30px;
  --crm-contact-image-top: 30px;
  --crm-contact-image-border: ${base.contactImageBorder};

/* DIALOG */
  --crm-dialog-bg-color: var(--crm-container-bg-color);
  --crm-dialog-padding: 0;
  --crm-dialog-radius: ${base.radius};
  --crm-dialog-footer-border: var(--crm-border);
  --crm-dialog-header-bg-color: var(--crm-layer2-bg-color);
  --crm-dialog-header-color: var(--crm-text-color);

/* DASHLET */
  --crm-dashlet-border: var(--crm-border);
  --crm-dashlet-bg-color: var(--crm-container-bg-color);
  --crm-dashlet-padding: 0;
  --crm-dashlet-header-bg-color: var(--crm-secondary-color);
  --crm-dashlet-header-color: var(--crm-secondary-text-color);
  --crm-dashlet-header-padding: var(--crm-padding-reg);
  --crm-dashlet-tabs-border: var(--crm-tabs-border);

/* NOTIFICATIONS */
  --crm-notify-bg-color: var(--crm-paper);
  --crm-notify-color: var(--crm-text-color);
  --crm-notify-radius: ${base.radius};
  --crm-notify-accent-border-width: 0 0 0 3px;
  --crm-notify-danger-color: ${c.danger};
  --crm-notify-warning-color: ${c.warning};
  --crm-notify-success-color: ${c.success};
  --crm-notify-info-color: ${c.info};

/* WIZARD */
  --crm-wizard-width: auto;
  --crm-wizard-margin: calc(-1 * var(--crm-form-block-padding)) calc(-1 * var(--crm-form-block-padding)) 0;
  --crm-wizard-height: 50px;
  --crm-wizard-radius: ${base.wizardRadius};
  --crm-wizard-angle: ${base.wizardAngle};
  --crm-wizard-arrow-thickness: 2px;
  --crm-wizard-active-color: var(--crm-link-color);
  --crm-wizard-active-bg-color: var(--crm-page-bg-color);
  --crm-wizard-border: 1px solid var(--crm-page-bg-color);

/* FRONTEND */
  --crm-f-fieldset-padding: var(--crm-padding-reg);
  --crm-f-fieldset-bg-color: var(--crm-container-bg-color);
  --crm-f-legend-size: var(--crm-l-reg-2);
  --crm-f-label-position: unset;
  --crm-f-label-align: left;
  --crm-f-label-margin: 0;
  --crm-f-label-width: unset;
${extraVarLines(base, variant)}}

/* Tabular numbers for data-heavy content — no variable available */
td,
.crm-summary-row .crm-label + .crm-content,
.crm-container table tbody td {
  font-variant-numeric: tabular-nums;
}

/* A11y baseline: links inside prose/help/alert boxes must be
   distinguishable without relying on color (axe: link-in-text-block) */
.crm-container p a,
.crm-container .help a,
#help a,
.crm-container .description a,
.crm-container .messages a,
.crm-container .crm-status a,
.crm-container .status a,
#civicrm-footer a,
#bootstrap-theme .help a,
.crm-container table.form-layout a,
.crm-container table.form-layout-compressed a,
.crm-container table.contact_information-section a {
  text-decoration: underline;
}

/* Icon-only controls caught by the underline rules above (help "?" icons,
   hover buttons like clear-attachment): an underline beneath a bare icon
   is visual noise — their accessible name comes from aria-label/title,
   which the live axe suite checks (link-name). The [class] bump lifts
   these exemptions (0,3,1) above every underline context, including
   table.form-layout a (0,2,2) and #help a (via the id-prefixed line). */
.crm-container a.helpicon[class],
#help a.helpicon[class],
.crm-container a.crm-hover-button[class] {
  text-decoration: none;
}

/* Core's Blog.tpl inlines "#civicrm-news-feed .crm-news-feed-item-preview
   { color: #8d8d8d }" — unreadable on themed/dark accordion headers, and
   as an inline <style> with ID selector it loads after and outranks any
   class-based theme rule. Outrank it back (1,2,x vs 1,1,0) and pair the
   text with the accordion-header surface ink.
   (Upstream issue candidate: Blog.tpl should use --crm-* variables.) */
#civicrm-news-feed details.crm-accordion-bold summary,
#civicrm-news-feed details.crm-accordion-bold summary span {
  color: var(--crm-accordion-header-color);
}

/* Accordion BODIES must use text ink — Riverlea lets the details element
   inherit the header ink, which breaks open bodies for themes with light
   ink on dark headers (white body text on light background). */
.crm-container details.crm-accordion-bold > .crm-accordion-body {
  color: var(--crm-text-color);
}

/* Standalone breadcrumb: core separates crumbs with content " \\BB " —
   the trailing space of generated inline content collapses, rendering
   "Home »CiviCRM". Explicit margins instead, separator in muted ink. */
.crm-container nav.breadcrumb ol li:not(:first-child)::before {
  content: "\\203A";
  margin: 0 0.5em;
  /* muted via opacity on the mode-aware text ink — there is no dedicated
     muted-text token, and --crm-secondary-text-color is button ink */
  color: var(--crm-text-color);
  opacity: 0.55;
}
.crm-container nav.breadcrumb > ol {
  margin: 0.5rem 0;
}

/* Links inside tinted boxes (help/alerts/messages) inherit the box's
   ink color — the global link color is not contrast-managed against
   alert backgrounds (dark mode: 1.02:1). Underline above marks them. */
.crm-container .help a,
#help a,
.crm-container .messages a,
.crm-container .alert a,
#bootstrap-theme .help a {
  color: inherit;
}
${base.customCSS ? `\n${base.customCSS(variant.light).trim()}\n` : ''}`);
}

/**
 * Drop custom-property declarations that are shadowed by a later
 * declaration of the same name inside the first :root block (extraVars
 * legitimately override template lines; the shadowed line is dead).
 */
export function dedupeRootVars(css: string): string {
  const rootStart = css.indexOf(':root {');
  const rootEnd = css.indexOf('\n}', rootStart);
  const head = css.slice(0, rootStart);
  const root = css.slice(rootStart, rootEnd);
  const tail = css.slice(rootEnd);

  const lines = root.split('\n');
  const seen = new Set<string>();
  const kept: string[] = [];
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/^\s*(--[a-z0-9-]+)\s*:/);
    if (m) {
      if (seen.has(m[1])) {
        continue;
      }
      seen.add(m[1]);
    }
    kept.push(lines[i]);
  }
  return head + kept.reverse().join('\n') + tail;
}

/** Family design vars (base) + original-specific fine-tuning (variant). */
function extraVarLines(base: ThemeBase, variant: StreamVariant): string {
  const merged = { ...(base.extraVars?.(variant.light) ?? {}), ...(variant.extraVars ?? {}) };
  const entries = Object.entries(merged);
  if (entries.length === 0) {
    return '';
  }
  return (
    '\n/* FAMILY DESIGN (extraVars) */\n' + entries.map(([k, v]) => `  ${k}: ${v};\n`).join('')
  );
}

/**
 * Dark palette. Status colors are light pastels in dark mode; the white
 * *-text-color values inherited from _main.css would be unreadable on
 * them (WCAG ratios 1.4-2.5:1), so they are paired with the darkest
 * surface ink (gray-900).
 */
export function generateDarkCSS(variant: StreamVariant): string {
  const d = variant.dark;
  const base = THEME_BASES[variant.base];

  return `/* ${variant.label} dark mode */

:root {
/* COLOUR NAMES */
  --crm-c-gray-900: ${d.gray900};
  --crm-c-gray-800: ${d.gray800};
  --crm-c-gray-700: ${d.gray700};

/* PRACTICAL COLOURS */
  --crm-text-color: ${d.textColor};
  --crm-text-dark-color: ${d.textColor};
  --crm-link-color: ${d.linkColor};
  --crm-link-hover-color: ${d.accentFg || d.linkColor};
  --crm-focus-color: ${d.linkColor};
  --crm-paper: ${d.paper};
  --crm-page-bg-color: ${d.pageBg};
  --crm-container-bg-color: ${d.containerBg};
  --crm-border-color: ${d.borderColor};

/* EMPHASIS COLOURS */
  --crm-primary-color: ${d.accent};
  --crm-primary-hover-color: ${d.accent};
${opt(d.secondary, '--crm-secondary-color')}${opt(d.secondaryText, '--crm-secondary-text-color')}  --crm-success-color: ${d.success};
  --crm-warning-color: ${d.warning};
  --crm-danger-color: ${d.danger};
  --crm-info-color: ${d.info};
  --crm-success-text-color: ${d.gray900};
  --crm-warning-text-color: ${d.gray900};
  --crm-danger-text-color: ${d.gray900};
  --crm-info-text-color: ${d.gray900};
  --crm-alert-success-text-color: ${d.gray900};
  --crm-alert-warning-text-color: ${d.gray900};
  --crm-alert-danger-text-color: ${d.gray900};
  --crm-alert-info-text-color: ${d.gray900};

/* MENUBAR (own vars — Riverlea has none, docs/upstream-issues.md #2) */
  --crm-menubar-bg: ${d.gray900};
  --crm-menubar-ink: ${d.textColor};
  --crm-menubar-accent: ${d.accent};
  --crm-menubar-dropdown-bg: ${d.gray800};

/* SHADOWS */
  --crm-shadow-popup: ${d.shadowPopup ?? base.shadowPopup};

/* BACKGROUNDS */
  --crm-heading-bg-color: var(--crm-c-gray-800);

/* FORM */
  --crm-form-block-bg-color: var(--crm-container-bg-color);
  --crm-input-border-color: var(--crm-c-gray-700);

/* TABLES */
  --crm-table-row-hover-color: var(--crm-c-gray-700);

/* PANELS */
  --crm-panel-bg-color: var(--crm-container-bg-color);

/* ACCORDIONS */
  --crm-accordion-header-bg-color: var(--crm-c-gray-800);
  --crm-accordion-header-bg-active-color: var(--crm-c-gray-700);

/* CONTACT */
  --crm-contact-header-bg-color: var(--crm-c-gray-800);
  --crm-contact-block-bg-color: var(--crm-container-bg-color);
  --crm-contact-panel-bg-color: var(--crm-container-bg-color);
  --crm-contact-tabs-bg-color: var(--crm-c-gray-800);
  --crm-contact-tab-hover-bg-color: var(--crm-c-gray-700);

/* DIALOG */
  --crm-dialog-body-bg-color: var(--crm-container-bg-color);
  --crm-dialog-header-bg-color: var(--crm-c-gray-800);

/* DASHLET */
  --crm-dashlet-bg-color: var(--crm-container-bg-color);
  --crm-dashlet-header-bg-color: var(--crm-c-gray-800);
  --crm-dashlet-header-color: ${d.textColor};

/* DROPDOWNS */
  --crm-dropdown-bg-color: var(--crm-c-gray-800);
  --crm-dropdown2-bg-color: var(--crm-c-gray-800);

/* NOTIFICATIONS */
  --crm-notify-bg-color: var(--crm-c-gray-800);
  --crm-notify-danger-color: ${d.danger};
  --crm-notify-warning-color: ${d.warning};
  --crm-notify-success-color: ${d.success};
  --crm-notify-info-color: ${d.info};

/* WIZARD */
  --crm-wizard-bg-color: var(--crm-container-bg-color);
  --crm-wizard-active-bg-color: var(--crm-primary-color);
  --crm-wizard-active-color: var(--crm-primary-text-color);
}
`;
}

export function managedClassName(variantId: string): string {
  return variantId
    .split('-')
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join('');
}

export function generateManagedEntity(variantId: string, variant: StreamVariant): string {
  const className = managedClassName(variantId);
  return `<?php

declare(strict_types = 1);

use CRM_Berlinstreams_ExtensionUtil as E;

return [
  [
    'name' => 'RiverleaStream_${className}',
    'entity' => 'RiverleaStream',
    'update' => 'always',
    'cleanup' => 'always',
    'params' => [
      'version' => 4,
      'values' => [
        'name' => '${variantId}',
        'label' => E::ts('${variant.label}'),
        'description' => E::ts('${variant.description}'),
        'is_reserved' => TRUE,
        'extension' => E::SHORT_NAME,
        'file_prefix' => 'streams/${variantId}/',
        'css_file' => '_main.css',
        'css_file_dark' => '_dark.css',
        'vars' => [],
      ],
      'match' => ['name'],
    ],
  ],
];
`;
}
