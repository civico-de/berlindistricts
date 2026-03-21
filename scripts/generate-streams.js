#!/usr/bin/env node

/**
 * Berlin Streams Generator
 *
 * Generates complete _main.css and _dark.css for all stream variants
 * from shared theme bases + color palettes.
 *
 * Usage: node scripts/generate-streams.js
 */

const fs = require('fs');
const path = require('path');

const STREAMS_DIR = path.resolve(__dirname, '../streams');
const MANAGED_DIR = path.resolve(__dirname, '../managed');

// ======================================================================
// THEME BASES — structural design tokens shared across variants
// ======================================================================

const THEME_BASES = {
  neukoelln: {
    font: '"IBM Plex Sans", var(--crm-font-system)',
    fontFaces: [
      { family: 'IBM Plex Sans', weight: 400, file: 'IBMPlexSans-Regular.woff2' },
      { family: 'IBM Plex Sans', weight: 500, file: 'IBMPlexSans-Medium.woff2' },
      { family: 'IBM Plex Sans', weight: 600, file: 'IBMPlexSans-SemiBold.woff2' },
      { family: 'IBM Plex Sans', weight: 700, file: 'IBMPlexSans-Bold.woff2' },
      { family: 'IBM Plex Mono', weight: 400, file: 'IBMPlexMono-Regular.woff2' },
      { family: 'IBM Plex Mono', weight: 500, file: 'IBMPlexMono-Medium.woff2' },
    ],
    // Structural: sharp brutalist
    radius: '0px',
    border: '2px solid var(--crm-border-color)',
    shadowBlock: 'none',
    shadowPopup: '4px 4px 0 var(--crm-c-gray-900)',
    btnTransform: 'uppercase',
    btnWeight: '600',
    btnBorder: '2px solid var(--crm-border-color)',
    btnShadow: 'none',
    tableOutsideBorder: '2px solid var(--crm-border-color)',
    tableRowBorder: '2px solid var(--crm-border-color)',
    tableColumnBorder: '2px solid var(--crm-border-color)',
    tableHeaderBorder: '3px solid var(--crm-border-color)',
    contactImageRadius: '0px',
    contactDirection: 'grid',
    contactSideTabsWidth: '200px',
    contactTabsFlow: 'column',
    alertBorderWidth: '0 0 0 4px',
    accordionBodyShadow: 'none',
    linkDecorationHover: 'underline',
    pagePadding: '0',
    paddingInset: '0',
    headingRadius: '0',
    contactImageBorder: '3px solid var(--crm-border-color)',
    wizardRadius: '0',
    wizardAngle: '20px',
  },
  prenzlauerberg: {
    font: '"Geist", "Inter", var(--crm-font-system)',
    fontFaces: [
      { family: 'Geist', weight: 400, file: 'Geist-Regular.woff2' },
      { family: 'Geist', weight: 500, file: 'Geist-Medium.woff2' },
      { family: 'Geist', weight: 600, file: 'Geist-SemiBold.woff2' },
      { family: 'Geist', weight: 700, file: 'Geist-Bold.woff2' },
      { family: 'Geist Mono', weight: 400, file: 'GeistMono-Regular.woff2' },
      { family: 'Geist Mono', weight: 500, file: 'GeistMono-Medium.woff2' },
    ],
    // Structural: soft glassmorphism
    radius: '12px',
    border: '1px solid var(--crm-border-color)',
    shadowBlock: '0 4px 24px rgba(0,0,0,0.06)',
    shadowPopup: '0 8px 32px rgba(0,0,0,0.12)',
    btnTransform: 'inherit',
    btnWeight: '500',
    btnBorder: '0 solid transparent',
    btnShadow: '0 1px 3px rgba(0,0,0,0.08)',
    tableOutsideBorder: '0 solid transparent',
    tableRowBorder: 'var(--crm-border)',
    tableColumnBorder: '0 solid transparent',
    tableHeaderBorder: '1px solid var(--crm-border-color)',
    contactImageRadius: '9999px',
    contactDirection: 'flex',
    contactSideTabsWidth: 'unset',
    contactTabsFlow: 'row',
    alertBorderWidth: '0',
    accordionBodyShadow: 'unset',
    linkDecorationHover: 'none',
    pagePadding: 'var(--crm-l-large-1)',
    paddingInset: 'var(--crm-padding-medium)',
    headingRadius: '12px',
    contactImageBorder: '0',
    wizardRadius: '9999px',
    wizardAngle: '0px',
    extraCSS: `
/* Glassmorphism: backdrop blur on key surfaces */
.crm-container .panel,
.crm-container .crm-form-block,
.ui-dialog .ui-dialog-content {
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}`,
  },
  mitte: {
    font: '"Inter", var(--crm-font-system)',
    fontFaces: [], // uses core Inter
    // Structural: Swiss clean
    radius: '4px',
    border: '1px solid var(--crm-border-color)',
    shadowBlock: 'none',
    shadowPopup: '0 2px 12px rgba(0,0,0,0.08)',
    btnTransform: 'inherit',
    btnWeight: '450',
    btnBorder: '1px solid',
    btnShadow: 'none',
    tableOutsideBorder: '0 solid transparent',
    tableRowBorder: 'var(--crm-border)',
    tableColumnBorder: '0 solid transparent',
    tableHeaderBorder: '1px solid var(--crm-border-color)',
    contactImageRadius: '4px',
    contactDirection: 'flex',
    contactSideTabsWidth: 'unset',
    contactTabsFlow: 'row',
    alertBorderWidth: '0 0 0 3px',
    accordionBodyShadow: 'unset',
    linkDecorationHover: 'none',
    pagePadding: 'var(--crm-l-large-1)',
    paddingInset: 'var(--crm-padding-medium)',
    headingRadius: '4px',
    contactImageBorder: '0',
    wizardRadius: '4px',
    wizardAngle: '0px',
  },
};

// ======================================================================
// COLOR VARIANTS — only colors change between variants of same theme
// ======================================================================

const VARIANTS = {
  // Neukölln variants
  'neukoelln': {
    base: 'neukoelln',
    label: 'Neukölln',
    description: 'Neo-brutalist theme (Industrial variant). Electric orange accent with IBM Plex Sans.',
    light: {
      accent: '#BF360C', accentHover: '#A62F0A', accentLight: '#FBE9E7',
      pageBg: '#f0f0f0', containerBg: '#ffffff',
      textColor: '#1a1a1a', textMuted: '#6b6b6b', borderColor: '#1a1a1a',
      gray900: '#1a1a1a', gray800: '#2d2d2d', gray700: '#4a4a4a',
      secondary: '#1a1a1a',
      success: '#1b5e20', warning: '#7a5010', danger: '#991b1b', info: '#0d47a1',
    },
    dark: {
      accent: '#BF360C', accentFg: '#FF8A65', accentLight: '#2e1508',
      pageBg: '#0f0f0f', containerBg: '#1f1f1f', paper: '#141414',
      textColor: '#ececec', linkColor: '#FF8A65', borderColor: '#BF360C',
      gray900: '#141414', gray800: '#1f1f1f', gray700: '#2d2d2d',
      success: '#66bb6a', warning: '#ffb74d', danger: '#ef9a9a', info: '#64b5f6',
      shadowPopup: '4px 4px 0 #BF360C',
    },
  },
  'neukoelln-club': {
    base: 'neukoelln',
    label: 'Neukölln Club',
    description: 'Neo-brutalist theme (Club variant). Hot magenta accent, Berlin nightlife energy.',
    light: {
      accent: '#AD1457', accentHover: '#880E4F', accentLight: '#FCE4EC',
      pageBg: '#f5f0f0', containerBg: '#ffffff',
      textColor: '#2a2a2a', textMuted: '#666666', borderColor: '#2a2a2a',
      gray900: '#2a2a2a', gray800: '#3a3a3a', gray700: '#5a5a5a',
      secondary: '#2a2a2a',
      success: '#1b5e20', warning: '#7a5010', danger: '#880E4F', info: '#0d47a1',
    },
    dark: {
      accent: '#AD1457', accentFg: '#F48FB1', accentLight: '#2e1420',
      pageBg: '#0f0f0f', containerBg: '#241e24', paper: '#171216',
      textColor: '#f0e6ee', linkColor: '#F48FB1', borderColor: '#AD1457',
      gray900: '#171216', gray800: '#241e24', gray700: '#352a34',
      success: '#66bb6a', warning: '#ffb74d', danger: '#ef9a9a', info: '#64b5f6',
      shadowPopup: '3px 3px 0 #AD1457',
    },
  },
  'neukoelln-digital': {
    base: 'neukoelln',
    label: 'Neukölln Digital',
    description: 'Neo-brutalist theme (Digital variant). Neon lime accent, cyberpunk/hacker aesthetic.',
    light: {
      accent: '#4a7a00', accentHover: '#3a6a00', accentLight: '#F4FFE0',
      pageBg: '#e8e8e0', containerBg: '#f5f5f0',
      textColor: '#1a1a2e', textMuted: '#5a5a6e', borderColor: '#1a1a2e',
      gray900: '#1a1a2e', gray800: '#2a2a3e', gray700: '#4a4a5e',
      secondary: '#1a1a2e',
      success: '#2e7d32', warning: '#7a5010', danger: '#991b1b', info: '#0d47a1',
    },
    dark: {
      accent: '#3d6800', accentFg: '#CCFF44', accentLight: '#1a2208',
      pageBg: '#0f0f0f', containerBg: '#1a1a28', paper: '#111118',
      textColor: '#e8e8ff', linkColor: '#CCFF44', borderColor: '#AAFF00',
      gray900: '#111118', gray800: '#1a1a28', gray700: '#2a2a3a',
      success: '#69f0ae', warning: '#ffcc80', danger: '#ef9a9a', info: '#90caf9',
      shadowPopup: '4px 4px 0 rgba(170,255,0,0.6)',
    },
  },

  // Prenzlauer Berg variants
  'prenzlauerberg': {
    base: 'prenzlauerberg',
    label: 'Prenzlauer Berg',
    description: 'Glassmorphism theme (Garden variant). Emerald accent with Geist font.',
    light: {
      accent: '#065F46', accentHover: '#064E3B', accentLight: '#D1FAE5',
      pageBg: '#f1f5f9', containerBg: 'rgba(255,255,255,0.85)',
      textColor: '#334155', textMuted: '#475569', borderColor: 'rgba(226,232,240,0.6)',
      gray900: '#1e293b', gray800: '#334155', gray700: '#475569',
      secondary: '#4f46e5',
      success: '#047857', warning: '#92400e', danger: '#991b1b', info: '#1e40af',
    },
    dark: {
      accent: '#065F46', accentFg: '#34d399', accentLight: '#0a2e20',
      pageBg: '#0b1120', containerBg: 'rgba(30,41,59,0.8)', paper: '#0f172a',
      textColor: '#e8edf4', linkColor: '#34d399', borderColor: 'rgba(52,211,153,0.18)',
      gray900: '#0f172a', gray800: '#1e293b', gray700: '#334155',
      success: '#4ade80', warning: '#fbbf24', danger: '#fca5a5', info: '#60a5fa',
      secondary: '#3730a3',
      shadowPopup: '0 8px 32px rgba(0,0,0,0.4)',
    },
  },
  'prenzlauerberg-atelier': {
    base: 'prenzlauerberg',
    label: 'Prenzlauer Berg Atelier',
    description: 'Glassmorphism theme (Atelier variant). Lavender accent, creative design-tool feel.',
    light: {
      accent: '#6d28d9', accentHover: '#5b21b6', accentLight: '#EDE9FE',
      pageBg: '#f5f3ff', containerBg: 'rgba(255,255,255,0.75)',
      textColor: '#374151', textMuted: '#4b5563', borderColor: 'rgba(196,181,253,0.4)',
      gray900: '#1f2937', gray800: '#374151', gray700: '#4b5563',
      secondary: '#be185d',
      success: '#047857', warning: '#92400e', danger: '#991b1b', info: '#1e40af',
    },
    dark: {
      accent: '#7c3aed', accentFg: '#a78bfa', accentLight: '#1e1040',
      pageBg: '#0c0818', containerBg: 'rgba(32,26,56,0.8)', paper: '#121020',
      textColor: '#ede6f8', linkColor: '#a78bfa', borderColor: 'rgba(167,139,250,0.18)',
      gray900: '#121020', gray800: '#201a38', gray700: '#302850',
      success: '#4ade80', warning: '#fbbf24', danger: '#fca5a5', info: '#60a5fa',
      secondary: '#831843',
      shadowPopup: '0 8px 32px rgba(0,0,0,0.4)',
    },
  },
  'prenzlauerberg-nordic': {
    base: 'prenzlauerberg',
    label: 'Prenzlauer Berg Nordic',
    description: 'Glassmorphism theme (Nordic variant). Ocean blue accent, Scandinavian minimal.',
    light: {
      accent: '#1d4ed8', accentHover: '#1e40af', accentLight: '#DBEAFE',
      pageBg: '#f9fafb', containerBg: 'rgba(255,255,255,0.85)',
      textColor: '#374151', textMuted: '#4b5563', borderColor: 'rgba(229,231,235,0.7)',
      gray900: '#1f2937', gray800: '#374151', gray700: '#4b5563',
      secondary: '#7c3aed',
      success: '#047857', warning: '#92400e', danger: '#991b1b', info: '#1e40af',
    },
    dark: {
      accent: '#1d4ed8', accentFg: '#60a5fa', accentLight: '#0f1e38',
      pageBg: '#0d1017', containerBg: 'rgba(34,40,58,0.85)', paper: '#131620',
      textColor: '#e8ebf0', linkColor: '#60a5fa', borderColor: 'rgba(96,165,250,0.15)',
      gray900: '#131620', gray800: '#222838', gray700: '#334058',
      success: '#4ade80', warning: '#fbbf24', danger: '#fca5a5', info: '#60a5fa',
      secondary: '#5b21b6',
      shadowPopup: '0 8px 32px rgba(0,0,0,0.3)',
    },
  },

  // Mitte variants
  'mitte': {
    base: 'mitte',
    label: 'Mitte',
    description: 'Swiss modern theme (Museum variant). Deep navy accent, institutional authority.',
    light: {
      accent: '#1a237e', accentHover: '#0d1551', accentLight: '#E8EAF6',
      pageBg: '#fafafa', containerBg: '#ffffff',
      textColor: '#212121', textMuted: '#686868', borderColor: '#e0e0e0',
      gray900: '#212121', gray800: '#333333', gray700: '#555555',
      secondary: '#546e7a',
      success: '#1b5e20', warning: '#7a5010', danger: '#991b1b', info: '#0d47a1',
    },
    dark: {
      accent: '#3949ab', accentFg: '#9fa8da', accentLight: '#1a1a30',
      pageBg: '#0e0e14', containerBg: '#1e1e2a', paper: '#121212',
      textColor: '#e2e2f0', linkColor: '#9fa8da', borderColor: '#2e2e42',
      gray900: '#121212', gray800: '#1e1e2a', gray700: '#2a2a3e',
      success: '#81c784', warning: '#ffcc80', danger: '#ef9a9a', info: '#90caf9',
      secondary: '#78909c',
      shadowPopup: '0 4px 20px rgba(0,0,0,0.25)',
    },
  },
  'mitte-bauhaus': {
    base: 'mitte',
    label: 'Mitte Bauhaus',
    description: 'Swiss modern theme (Bauhaus variant). Red + yellow accent, modernist heritage.',
    light: {
      accent: '#c62828', accentHover: '#b71c1c', accentLight: '#FFEBEE',
      pageBg: '#fafafa', containerBg: '#ffffff',
      textColor: '#212121', textMuted: '#686868', borderColor: '#e0e0e0',
      gray900: '#212121', gray800: '#333333', gray700: '#555555',
      secondary: '#f57f17',
      success: '#1b5e20', warning: '#7a5010', danger: '#991b1b', info: '#0d47a1',
    },
    dark: {
      accent: '#c62828', accentFg: '#ef9a9a', accentLight: '#2e1010',
      pageBg: '#0e0e0e', containerBg: '#1f1f1f', paper: '#141414',
      textColor: '#eaeaea', linkColor: '#ef9a9a', borderColor: '#363636',
      gray900: '#141414', gray800: '#1f1f1f', gray700: '#2a2a2a',
      success: '#81c784', warning: '#ffcc80', danger: '#ef9a9a', info: '#90caf9',
      secondary: '#fdd835',
      shadowPopup: '0 4px 20px rgba(0,0,0,0.25)',
    },
  },
  'mitte-galerie': {
    base: 'mitte',
    label: 'Mitte Galerie',
    description: 'Swiss modern theme (Galerie variant). Sage green accent, gallery-minimal.',
    light: {
      accent: '#3D5242', accentHover: '#2e4032', accentLight: '#E8F0E9',
      pageBg: '#faf9f7', containerBg: '#ffffff',
      textColor: '#2e2e2e', textMuted: '#696058', borderColor: '#e8e4de',
      gray900: '#2e2e2e', gray800: '#444444', gray700: '#666666',
      secondary: '#8d6e63',
      success: '#3D5242', warning: '#7a5010', danger: '#7a2020', info: '#3a5f80',
    },
    dark: {
      accent: '#2e7d32', accentFg: '#a5d6a7', accentLight: '#1a2a1a',
      pageBg: '#0e0e0c', containerBg: '#1f1f1c', paper: '#141412',
      textColor: '#e6e4de', linkColor: '#a5d6a7', borderColor: '#323028',
      gray900: '#141412', gray800: '#1f1f1c', gray700: '#2e2e28',
      success: '#a5d6a7', warning: '#ffcc80', danger: '#ef9a9a', info: '#90caf9',
      secondary: '#a09080',
      shadowPopup: '0 4px 20px rgba(0,0,0,0.25)',
    },
  },
};

// ======================================================================
// GENERATOR — builds complete _main.css and _dark.css from base + colors
// ======================================================================

function generateMainCSS(variant) {
  const base = THEME_BASES[variant.base];
  const c = variant.light;

  let css = `/*
    Name: ${variant.label};
    Description: ${variant.description};
*/\n\n`;

  // Font faces are loaded via separate fonts.css (see berlinstreams.php hook)
  // NOT included in _main.css because river.css is served via AssetBuilder
  // and relative font URLs don't resolve from that context.

  css += `:root {\n`;
  css += `/* COLOUR NAMES */\n`;
  css += `  --crm-c-gray-900: ${c.gray900};\n`;
  css += `  --crm-c-gray-800: ${c.gray800};\n`;
  css += `  --crm-c-gray-700: ${c.gray700};\n`;
  css += `  --crm-c-gray-600: ${c.textMuted};\n`;
  css += `  --crm-c-gray-300: ${c.borderColor === c.gray900 ? '#c4c4c4' : '#e0e0e0'};\n`;
  css += `  --crm-c-gray-200: #d9d9d9;\n`;
  css += `  --crm-c-gray-100: #ebebeb;\n`;
  css += `  --crm-c-gray-050: ${c.pageBg};\n`;
  css += `  --crm-c-blue: ${c.accentLight};\n`;
  css += `  --crm-c-blue-dark: ${c.accent};\n`;
  css += `  --crm-c-blue-darker: ${c.accentHover};\n`;
  css += `  --crm-c-blue-light: ${c.accentLight};\n`;
  css += `  --crm-c-green: #7ed59f;\n`;
  css += `  --crm-c-green-light: #ceebda;\n`;
  css += `  --crm-c-green-dark: ${c.success};\n`;
  css += `  --crm-c-red: ${c.danger};\n`;
  css += `  --crm-c-red-light: #fce4ec;\n`;
  css += `  --crm-c-red-dark: ${c.danger};\n`;
  css += `  --crm-c-amber: ${c.warning};\n`;
  css += `  --crm-c-amber-light: #fff3e0;\n`;
  css += `  --crm-c-yellow: #fdd835;\n`;
  css += `  --crm-c-teal: ${c.accent};\n`;

  css += `\n/* PRACTICAL COLOURS */\n`;
  css += `  --crm-text-color: ${c.textColor};\n`;
  css += `  --crm-text-dark-color: ${c.textColor};\n`;
  css += `  --crm-link-color: ${c.accent};\n`;
  css += `  --crm-link-hover-color: ${c.accentHover};\n`;
  css += `  --crm-link-decoration-hover: ${base.linkDecorationHover};\n`;
  css += `  --crm-focus-color: ${c.accent};\n`;
  css += `  --crm-page-bg-color: ${c.pageBg};\n`;
  css += `  --crm-container-bg-color: ${c.containerBg};\n`;
  css += `  --crm-border-color: ${c.borderColor};\n`;
  css += `  --crm-drag-bg-color: var(--crm-layer2-bg-color);\n`;
  css += `  --crm-code-bg-color: var(--crm-layer2-bg-color);\n`;

  css += `\n/* EMPHASIS COLOURS */\n`;
  css += `  --crm-primary-color: ${c.accent};\n`;
  css += `  --crm-primary-hover-color: ${c.accentHover};\n`;
  css += `  --crm-primary-text-color: #ffffff;\n`;
  css += `  --crm-secondary-color: ${c.secondary};\n`;
  css += `  --crm-secondary-text-color: #ffffff;\n`;
  css += `  --crm-success-color: ${c.success};\n`;
  css += `  --crm-success-text-color: #ffffff;\n`;
  css += `  --crm-success-light-color: var(--crm-c-green-light);\n`;
  css += `  --crm-success-ink-color: ${c.success};\n`;
  css += `  --crm-warning-color: ${c.warning};\n`;
  css += `  --crm-warning-text-color: #ffffff;\n`;
  css += `  --crm-warning-light-color: var(--crm-c-amber-light);\n`;
  css += `  --crm-warning-ink-color: ${c.warning};\n`;
  css += `  --crm-danger-color: ${c.danger};\n`;
  css += `  --crm-danger-text-color: #ffffff;\n`;
  css += `  --crm-danger-light-color: var(--crm-c-red-light);\n`;
  css += `  --crm-danger-ink-color: ${c.danger};\n`;
  css += `  --crm-info-color: ${c.info};\n`;
  css += `  --crm-info-text-color: #ffffff;\n`;
  css += `  --crm-info-light-color: var(--crm-c-blue-light);\n`;
  css += `  --crm-info-ink-color: ${c.info};\n`;

  css += `\n/* SHADOWS */\n`;
  css += `  --crm-shadow-block: ${base.shadowBlock};\n`;
  css += `  --crm-shadow-popup: ${base.shadowPopup};\n`;

  css += `\n/* SIZES */\n`;
  css += `  --crm-l-radius: ${base.radius};\n`;
  css += `  --crm-padding-inset: ${base.paddingInset};\n`;
  css += `  --crm-page-padding: ${base.pagePadding};\n`;

  css += `\n/* TYPOGRAPHY */\n`;
  css += `  --crm-font-system: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;\n`;
  css += `  --crm-font: ${base.font};\n`;
  css += `  --crm-heading-bg-color: var(--crm-layer2-bg-color);\n`;
  css += `  --crm-heading-color: var(--crm-text-dark-color);\n`;
  css += `  --crm-heading-padding: var(--crm-l-medium-2) var(--crm-l-medium);\n`;
  css += `  --crm-heading-margin: 0;\n`;
  css += `  --crm-heading-radius: ${base.headingRadius};\n`;

  css += `\n/* BORDERS */\n`;
  css += `  --crm-border: ${base.border};\n`;

  css += `\n/* BUTTONS */\n`;
  css += `  --crm-btn-txt-transform: ${base.btnTransform};\n`;
  css += `  --crm-btn-weight: ${base.btnWeight};\n`;
  css += `  --crm-btn-radius: ${base.radius};\n`;
  css += `  --crm-btn-border: ${base.btnBorder};\n`;
  css += `  --crm-btn-box-shadow: ${base.btnShadow};\n`;
  css += `  --crm-btn-padding-block: var(--crm-l-medium);\n`;
  css += `  --crm-btn-padding-inline: var(--crm-l-reg-2);\n`;
  css += `  --crm-btn-small-padding: var(--crm-l-small-1) var(--crm-l-medium-1);\n`;
  css += `  --crm-btn-height: 36px;\n`;

  css += `\n/* TABLES */\n`;
  css += `  --crm-table-outside-border: ${base.tableOutsideBorder};\n`;
  css += `  --crm-table-row-border: ${base.tableRowBorder};\n`;
  css += `  --crm-table-column-border: ${base.tableColumnBorder};\n`;
  css += `  --crm-table-header-border-bottom: ${base.tableHeaderBorder};\n`;
  css += `  --crm-table-row-bg-color: var(--crm-container-bg-color);\n`;
  css += `  --crm-table-row-hover-color: var(--crm-c-gray-100);\n`;
  css += `  --crm-table-sort-color: var(--crm-c-gray-500);\n`;
  css += `  --crm-table-nested-padding: 0 0 var(--crm-l-reg) 0;\n`;
  css += `  --crm-table-nested-head-border: 2px solid var(--crm-c-gray-300);\n`;
  css += `  --crm-table-nested-border: 0 solid transparent;\n`;

  css += `\n/* PANELS */\n`;
  css += `  --crm-panel-head-margin: var(--crm-l-medium-2);\n`;
  css += `  --crm-panel-head-height: 44px;\n`;

  css += `\n/* ACCORDIONS */\n`;
  css += `  --crm-accordion-icon: "\\f105";\n`;
  css += `  --crm-accordion-icon-color: unset;\n`;
  css += `  --crm-accordion-icon-spacing: var(--crm-l-medium-3);\n`;
  css += `  --crm-accordion-gap: 0;\n`;
  css += `  --crm-accordion-radius: ${base.radius};\n`;
  css += `  --crm-accordion-header-bg-color: var(--crm-layer1-bg-color);\n`;
  css += `  --crm-accordion-header-bg-active-color: var(--crm-layer2-bg-color);\n`;
  css += `  --crm-accordion-header-color: var(--crm-text-color);\n`;
  css += `  --crm-accordion-header-padding: var(--crm-l-medium-2) var(--crm-l-medium-3);\n`;
  css += `  --crm-accordion-border: var(--crm-border);\n`;
  css += `  --crm-accordion-border-width: unset;\n`;
  css += `  --crm-accordion-body-bg-color: transparent;\n`;
  css += `  --crm-accordion-body-box-shadow: ${base.accordionBodyShadow};\n`;
  css += `  --crm-accordion2-header-bg-color: var(--crm-primary-color);\n`;
  css += `  --crm-accordion2-header-bg-active-color: var(--crm-primary-hover-color);\n`;
  css += `  --crm-accordion2-header-weight: bold;\n`;
  css += `  --crm-accordion2-header-color: var(--crm-primary-text-color);\n`;
  css += `  --crm-accordion2-header-padding: var(--crm-accordion-header-padding);\n`;
  css += `  --crm-accordion2-border: 0;\n`;
  css += `  --crm-accordion2-body-bg-color: transparent;\n`;
  css += `  --crm-accordion2-body-padding: 0;\n`;

  css += `\n/* ALERTS */\n`;
  css += `  --crm-alert-border-width: ${base.alertBorderWidth};\n`;
  css += `  --crm-alert-padding: var(--crm-l-reg) var(--crm-l-reg-2);\n`;
  css += `  --crm-alert-success-text-color: var(--crm-success-ink-color);\n`;
  css += `  --crm-alert-danger-text-color: var(--crm-danger-ink-color);\n`;
  css += `  --crm-alert-info-text-color: var(--crm-info-ink-color);\n`;

  css += `\n/* FORM */\n`;
  css += `  --crm-form-block-padding: var(--crm-l-reg);\n`;
  css += `  --crm-form-block-border-radius: ${base.radius};\n`;
  css += `  --crm-input-bg-color: var(--crm-container-bg-color);\n`;
  css += `  --crm-input-bg-image: none;\n`;
  css += `  --crm-input-border-color: var(--crm-c-gray-300);\n`;
  css += `  --crm-input-border-radius: ${base.radius};\n`;
  css += `  --crm-input-box-shadow: ${base.shadowBlock === 'none' ? 'none' : 'inset 0 1px 2px rgba(0,0,0,0.05)'};\n`;
  css += `  --crm-input-padding: var(--crm-l-xsmall-1) var(--crm-l-medium-1);\n`;
  css += `  --crm-input-label-weight: bold;\n`;
  css += `  --crm-input-radio-color: var(--crm-primary-color);\n`;
  css += `  --crm-input-inline-edit-border: 1px solid var(--crm-c-gray-900);\n`;
  css += `  --crm-form-fieldset-border-color: unset;\n`;
  css += `  --crm-form-fieldset-border-width: 0;\n`;
  css += `  --crm-form-fieldset-padding: 0;\n`;

  css += `\n/* TABS */\n`;
  css += `  --crm-tabs-bg-color: var(--crm-layer1-bg-color);\n`;
  css += `  --crm-tabs-padding: var(--crm-l-medium) var(--crm-l-medium) 0 var(--crm-l-medium);\n`;
  css += `  --crm-tabs-border: var(--crm-border);\n`;
  css += `  --crm-tabs-radius: ${base.radius};\n`;
  css += `  --crm-tab-radius: ${base.radius};\n`;
  css += `  --crm-tab-hover-bg-color: var(--crm-paper);\n`;
  css += `  --crm-tab-bg-active: var(--crm-container-bg-color);\n`;
  css += `  --crm-tab-hang: 0;\n`;
  css += `  --crm-tab-padding: var(--crm-l-medium-2) var(--crm-l-reg-1) var(--crm-l-medium);\n`;
  css += `  --crm-tab-weight: bold;\n`;
  css += `  --crm-tab-count-bg-color: transparent;\n`;
  css += `  --crm-tab-count-color: var(--crm-text-color);\n`;
  css += `  --crm-tab-active-border: var(--crm-border);\n`;

  css += `\n/* CONTACT DASHBOARD */\n`;
  css += `  --crm-contact-border: 0 solid transparent;\n`;
  css += `  --crm-contact-radius: ${base.radius};\n`;
  css += `  --crm-contact-direction: ${base.contactDirection};\n`;
  css += `  --crm-contact-side-tabs-width: ${base.contactSideTabsWidth};\n`;
  css += `  --crm-contact-tabs-flow: ${base.contactTabsFlow};\n`;
  css += `  --crm-contact-tabs-gap: 0;\n`;
  css += `  --crm-contact-tabs-bg-color: var(--crm-container-bg-color);\n`;
  css += `  --crm-contact-tabs-padding: unset;\n`;
  css += `  --crm-contact-tab-bg-color: transparent;\n`;
  css += `  --crm-contact-tab-hover-bg-color: var(--crm-layer2-bg-color);\n`;
  css += `  --crm-contact-tab-padding: var(--crm-l-reg) var(--crm-l-reg-1);\n`;
  css += `  --crm-contact-tab-border: var(--crm-contact-border);\n`;
  css += `  --crm-contact-tab-hover-border: unset;\n`;
  css += `  --crm-contact-tab-count-bg-color: var(--crm-primary-color);\n`;
  css += `  --crm-contact-tab-count-color: var(--crm-text-light-color);\n`;
  css += `  --crm-contact-tab-hang: 0;\n`;
  css += `  --crm-contact-icon-size: var(--crm-l-medium-2);\n`;
  css += `  --crm-contact-box-shadow: ${base.shadowBlock === 'none' ? '0' : 'inset 0 3px 18px -5px rgba(0,0,0,0.15)'};\n`;
  css += `  --crm-contact-panel-padding: var(--crm-l-reg-2);\n`;
  css += `  --crm-contact-edit-border: 1px dashed var(--crm-c-gray-900);\n`;
  css += `  --crm-contact-block-padding: var(--crm-l-medium-2);\n`;
  css += `  --crm-contact-block-bg-color: var(--crm-container-bg-color);\n`;
  css += `  --crm-contact-label-bg-color: var(--crm-container-bg-color);\n`;
  css += `  --crm-contact-header-bg-color: ${c.gray900};\n`;
  css += `  --crm-contact-header2-bg-color: ${c.gray800};\n`;
  css += `  --crm-contact-header-color: var(--crm-text-light-color);\n`;
  css += `  --crm-contact-header-size: var(--crm-l-large);\n`;
  css += `  --crm-contact-header-padding: var(--crm-l-reg) var(--crm-l-reg-1);\n`;
  css += `  --crm-contact-image-size: 100px;\n`;
  css += `  --crm-contact-image-radius: ${base.contactImageRadius};\n`;
  css += `  --crm-contact-image-right: 30px;\n`;
  css += `  --crm-contact-image-top: 30px;\n`;
  css += `  --crm-contact-image-border: ${base.contactImageBorder};\n`;

  css += `\n/* DIALOG */\n`;
  css += `  --crm-dialog-bg-color: var(--crm-container-bg-color);\n`;
  css += `  --crm-dialog-padding: 0;\n`;
  css += `  --crm-dialog-radius: ${base.radius};\n`;
  css += `  --crm-dialog-footer-border: var(--crm-border);\n`;
  css += `  --crm-dialog-header-bg-color: var(--crm-layer2-bg-color);\n`;
  css += `  --crm-dialog-header-color: var(--crm-text-color);\n`;

  css += `\n/* DASHLET */\n`;
  css += `  --crm-dashlet-border: var(--crm-border);\n`;
  css += `  --crm-dashlet-bg-color: var(--crm-container-bg-color);\n`;
  css += `  --crm-dashlet-padding: 0;\n`;
  css += `  --crm-dashlet-header-bg-color: var(--crm-secondary-color);\n`;
  css += `  --crm-dashlet-header-color: var(--crm-text-light-color);\n`;
  css += `  --crm-dashlet-header-padding: var(--crm-padding-reg);\n`;
  css += `  --crm-dashlet-tabs-border: var(--crm-tabs-border);\n`;

  css += `\n/* NOTIFICATIONS */\n`;
  css += `  --crm-notify-bg-color: var(--crm-paper);\n`;
  css += `  --crm-notify-color: var(--crm-text-color);\n`;
  css += `  --crm-notify-radius: ${base.radius};\n`;
  css += `  --crm-notify-accent-border-width: 0 0 0 3px;\n`;
  css += `  --crm-notify-danger-color: ${c.danger};\n`;
  css += `  --crm-notify-warning-color: ${c.warning};\n`;
  css += `  --crm-notify-success-color: ${c.success};\n`;
  css += `  --crm-notify-info-color: ${c.info};\n`;

  css += `\n/* WIZARD */\n`;
  css += `  --crm-wizard-width: auto;\n`;
  css += `  --crm-wizard-margin: calc(-1 * var(--crm-form-block-padding)) calc(-1 * var(--crm-form-block-padding)) 0;\n`;
  css += `  --crm-wizard-height: 50px;\n`;
  css += `  --crm-wizard-radius: ${base.wizardRadius};\n`;
  css += `  --crm-wizard-angle: ${base.wizardAngle};\n`;
  css += `  --crm-wizard-arrow-thickness: 2px;\n`;
  css += `  --crm-wizard-active-color: var(--crm-link-color);\n`;
  css += `  --crm-wizard-active-bg-color: var(--crm-page-bg-color);\n`;
  css += `  --crm-wizard-border: 1px solid var(--crm-page-bg-color);\n`;

  css += `\n/* FRONTEND */\n`;
  css += `  --crm-f-fieldset-padding: var(--crm-padding-reg);\n`;
  css += `  --crm-f-fieldset-bg-color: var(--crm-container-bg-color);\n`;
  css += `  --crm-f-legend-size: var(--crm-l-reg-2);\n`;
  css += `  --crm-f-label-position: unset;\n`;
  css += `  --crm-f-label-align: left;\n`;
  css += `  --crm-f-label-margin: 0;\n`;
  css += `  --crm-f-label-width: unset;\n`;

  css += `}\n`;

  // Extra custom CSS rules
  css += `\n/* Tabular numbers for data cells */\ntd, .crm-summary-row .crm-label + .crm-content {\n  font-variant-numeric: tabular-nums;\n}\n`;

  if (base.extraCSS) {
    css += base.extraCSS + '\n';
  }

  return css;
}

function generateDarkCSS(variant) {
  const d = variant.dark;
  const base = THEME_BASES[variant.base];

  let css = `/* ${variant.label} dark mode */\n\n:root {\n`;

  css += `/* COLOUR NAMES */\n`;
  css += `  --crm-c-gray-900: ${d.gray900};\n`;
  css += `  --crm-c-gray-800: ${d.gray800};\n`;
  css += `  --crm-c-gray-700: ${d.gray700};\n`;

  css += `\n/* PRACTICAL COLOURS */\n`;
  css += `  --crm-text-color: ${d.textColor};\n`;
  css += `  --crm-text-dark-color: ${d.textColor};\n`;
  css += `  --crm-link-color: ${d.linkColor};\n`;
  css += `  --crm-link-hover-color: ${d.accentFg || d.linkColor};\n`;
  css += `  --crm-focus-color: ${d.linkColor};\n`;
  css += `  --crm-paper: ${d.paper};\n`;
  css += `  --crm-page-bg-color: ${d.pageBg};\n`;
  css += `  --crm-container-bg-color: ${d.containerBg};\n`;
  css += `  --crm-border-color: ${d.borderColor};\n`;

  css += `\n/* EMPHASIS COLOURS */\n`;
  css += `  --crm-primary-color: ${d.accent};\n`;
  css += `  --crm-primary-hover-color: ${d.accent};\n`;
  if (d.secondary) css += `  --crm-secondary-color: ${d.secondary};\n`;
  css += `  --crm-success-color: ${d.success};\n`;
  css += `  --crm-warning-color: ${d.warning};\n`;
  css += `  --crm-danger-color: ${d.danger};\n`;
  css += `  --crm-info-color: ${d.info};\n`;

  css += `\n/* SHADOWS */\n`;
  css += `  --crm-shadow-popup: ${d.shadowPopup || base.shadowPopup};\n`;

  css += `\n/* BACKGROUNDS */\n`;
  css += `  --crm-heading-bg-color: var(--crm-c-gray-800);\n`;

  css += `\n/* FORM */\n`;
  css += `  --crm-form-block-bg-color: var(--crm-container-bg-color);\n`;
  css += `  --crm-input-border-color: var(--crm-c-gray-700);\n`;

  css += `\n/* TABLES */\n`;
  css += `  --crm-table-row-hover-color: var(--crm-c-gray-700);\n`;

  css += `\n/* PANELS */\n`;
  css += `  --crm-panel-bg-color: var(--crm-container-bg-color);\n`;

  css += `\n/* ACCORDIONS */\n`;
  css += `  --crm-accordion-header-bg-color: var(--crm-c-gray-800);\n`;
  css += `  --crm-accordion-header-bg-active-color: var(--crm-c-gray-700);\n`;

  css += `\n/* CONTACT */\n`;
  css += `  --crm-contact-header-bg-color: var(--crm-c-gray-800);\n`;
  css += `  --crm-contact-block-bg-color: var(--crm-container-bg-color);\n`;
  css += `  --crm-contact-panel-bg-color: var(--crm-container-bg-color);\n`;
  css += `  --crm-contact-tabs-bg-color: var(--crm-c-gray-800);\n`;
  css += `  --crm-contact-tab-hover-bg-color: var(--crm-c-gray-700);\n`;

  css += `\n/* DIALOG */\n`;
  css += `  --crm-dialog-body-bg-color: var(--crm-container-bg-color);\n`;
  css += `  --crm-dialog-header-bg-color: var(--crm-c-gray-800);\n`;

  css += `\n/* DASHLET */\n`;
  css += `  --crm-dashlet-bg-color: var(--crm-container-bg-color);\n`;
  css += `  --crm-dashlet-header-bg-color: var(--crm-c-gray-800);\n`;

  css += `\n/* DROPDOWNS */\n`;
  css += `  --crm-dropdown-bg-color: var(--crm-c-gray-800);\n`;
  css += `  --crm-dropdown2-bg-color: var(--crm-c-gray-800);\n`;

  css += `\n/* NOTIFICATIONS */\n`;
  css += `  --crm-notify-bg-color: var(--crm-c-gray-800);\n`;
  css += `  --crm-notify-danger-color: ${d.danger};\n`;
  css += `  --crm-notify-warning-color: ${d.warning};\n`;
  css += `  --crm-notify-success-color: ${d.success};\n`;
  css += `  --crm-notify-info-color: ${d.info};\n`;

  css += `\n/* WIZARD */\n`;
  css += `  --crm-wizard-bg-color: var(--crm-container-bg-color);\n`;
  css += `  --crm-wizard-active-bg-color: var(--crm-primary-color);\n`;
  css += `  --crm-wizard-active-color: var(--crm-primary-text-color);\n`;

  css += `}\n`;
  return css;
}

function generateManagedEntity(variantId, variant) {
  const className = variantId.split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join('');
  return `<?php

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

// ======================================================================
// MAIN — generate all streams
// ======================================================================

let generated = 0;

for (const [variantId, variant] of Object.entries(VARIANTS)) {
  const streamDir = path.join(STREAMS_DIR, variantId);
  const fontsDir = path.join(streamDir, 'fonts');

  // Create directory
  fs.mkdirSync(streamDir, { recursive: true });

  // If variant uses fonts, create fonts dir and check if base has them
  const base = THEME_BASES[variant.base];
  if (base.fontFaces.length > 0) {
    fs.mkdirSync(fontsDir, { recursive: true });
    // Copy fonts from base stream if they exist there
    const baseStreamDir = path.join(STREAMS_DIR, variant.base, 'fonts');
    if (fs.existsSync(baseStreamDir)) {
      for (const ff of base.fontFaces) {
        const src = path.join(baseStreamDir, ff.file);
        const dst = path.join(fontsDir, ff.file);
        if (fs.existsSync(src) && !fs.existsSync(dst)) {
          fs.copyFileSync(src, dst);
        }
      }
    }
  }

  // Generate CSS
  const mainCSS = generateMainCSS(variant);
  const darkCSS = generateDarkCSS(variant);

  fs.writeFileSync(path.join(streamDir, '_main.css'), mainCSS);
  fs.writeFileSync(path.join(streamDir, '_dark.css'), darkCSS);

  // Generate managed entity
  const mgd = generateManagedEntity(variantId, variant);
  const className = variantId.split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join('');
  fs.writeFileSync(path.join(MANAGED_DIR, `RiverleaStream_${className}.mgd.php`), mgd);

  generated++;
  const mainVarCount = (mainCSS.match(/--crm-/g) || []).length;
  const darkVarCount = (darkCSS.match(/--crm-/g) || []).length;
  console.log(`✅ ${variantId}: ${mainVarCount} light vars, ${darkVarCount} dark vars`);
}

console.log(`\nGenerated ${generated} streams`);
