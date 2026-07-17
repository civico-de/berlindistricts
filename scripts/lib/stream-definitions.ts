/**
 * Berlin Streams — theme definitions.
 *
 * THEME_BASES hold structural design tokens shared across variants,
 * VARIANTS pair a base with light/dark color palettes. The build
 * (scripts/build.ts via lib/build-streams.ts) renders these into
 * _main.css/_dark.css, the managed RiverleaStream records and
 * streams/fontmap.php; checks/ (contrast, consistency) read them as data.
 */

export interface FontFace {
  family: string;
  weight: number;
  file: string;
}

export interface ThemeBase {
  font: string;
  fontFaces: FontFace[];
  radius: string;
  border: string;
  shadowBlock: string;
  shadowPopup: string;
  btnTransform: string;
  btnWeight: string;
  btnBorder: string;
  btnShadow: string;
  tableOutsideBorder: string;
  tableRowBorder: string;
  tableColumnBorder: string;
  tableHeaderBorder: string;
  contactImageRadius: string;
  contactDirection: string;
  contactSideTabsWidth: string;
  contactTabsFlow: string;
  alertBorderWidth: string;
  accordionBodyShadow: string;
  linkDecorationHover: string;
  pagePadding: string;
  paddingInset: string;
  headingRadius: string;
  contactImageBorder: string;
  wizardRadius: string;
  wizardAngle: string;
  extraCSS?: string;
}

export interface LightPalette {
  accent: string;
  accentHover: string;
  accentLight: string;
  pageBg: string;
  containerBg: string;
  textColor: string;
  textMuted: string;
  borderColor: string;
  gray900: string;
  gray800: string;
  gray700: string;
  secondary: string;
  /** Text on secondary — only needed when white fails WCAG on it. */
  secondaryText?: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
}

export interface DarkPalette {
  accent: string;
  accentFg: string;
  accentLight: string;
  pageBg: string;
  containerBg: string;
  paper: string;
  textColor: string;
  linkColor: string;
  borderColor: string;
  gray900: string;
  gray800: string;
  gray700: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  secondary?: string;
  /** Text on secondary — only needed when white fails WCAG on it. */
  secondaryText?: string;
  shadowPopup?: string;
}

export interface StreamVariant {
  base: string;
  label: string;
  description: string;
  light: LightPalette;
  dark: DarkPalette;
  /**
   * The stream's _main.css is hand-maintained (richer comments, extra
   * custom CSS beyond what the generator emits). The generator must NOT
   * overwrite it; edits happen directly in streams/<id>/_main.css.
   */
  handcraftedMain?: boolean;
}

// ======================================================================
// THEME BASES — structural design tokens shared across variants
// ======================================================================

export const THEME_BASES: Record<string, ThemeBase> = {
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

export const VARIANTS: Record<string, StreamVariant> = {
  // Neukölln variants
  'neukoelln': {
    base: 'neukoelln',
    label: 'Neukölln',
    description: 'Neo-brutalist theme (Industrial variant). Electric orange accent with IBM Plex Sans.',
    handcraftedMain: true,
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
    handcraftedMain: true,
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
      secondary: '#78909c', secondaryText: '#121212',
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
      secondary: '#f57f17', secondaryText: '#212121',
      success: '#1b5e20', warning: '#7a5010', danger: '#991b1b', info: '#0d47a1',
    },
    dark: {
      accent: '#c62828', accentFg: '#ef9a9a', accentLight: '#2e1010',
      pageBg: '#0e0e0e', containerBg: '#1f1f1f', paper: '#141414',
      textColor: '#eaeaea', linkColor: '#ef9a9a', borderColor: '#363636',
      gray900: '#141414', gray800: '#1f1f1f', gray700: '#2a2a2a',
      success: '#81c784', warning: '#ffcc80', danger: '#ef9a9a', info: '#90caf9',
      secondary: '#fdd835', secondaryText: '#141414',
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
      secondary: '#a09080', secondaryText: '#141412',
      shadowPopup: '0 4px 20px rgba(0,0,0,0.25)',
    },
  },
};
