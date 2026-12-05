/**
 * THEME_BASES hold structural tokens shared across variants, VARIANTS pair a
 * base with light/dark palettes. scripts/build.ts renders them into streams/,
 * managed/ and streams/fontmap.php; checks/ read them as data.
 */

export interface FontFace {
  family: string;
  weight: number;
  file: string;
}

export interface ThemeBase {
  pageTitleStyle: string;
  pageTitleSize?: string;
  font: string;
  fontFaces: FontFace[];
  radius: string;
  shadowBlock: string;
  shadowPopup: string;
  darkShadowPopup: string;
  inputBoxShadow: string;
  btnBorder: string;
  tableHeaderBorder: string;
  searchTableHeadingStyle?: string;
  contactImageRadius: string;
  alertBorderWidth: string;
  headingRadius: string;
  wizardRadius: string;
  /** Family design vars appended at the end of :root (later wins). */
  extraVars?: (c: LightPalette) => Record<string, string>;
  /** Scoped custom CSS after :root — only for what variables cannot do. */
  customCSS?: (c: LightPalette) => string;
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
  secondaryHoverText?: string;
  success: string;
  warning: string;
  danger: string;
  info: string;
  /* Optional fine-tuning slots (template falls back to shared defaults). */
  darkest?: string;
  menubarAccent?: string;
  green?: string;
  greenLight?: string;
  redLight?: string;
  amberLight?: string;
  yellowLight?: string;
  gray500?: string;
  gray400?: string;
  gray300?: string;
  gray200?: string;
  gray100?: string;
  gray050?: string;
  gray025?: string;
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
  secondaryHoverText?: string;
}

export interface StreamVariant {
  base: string;
  label: string;
  description: string;
  light: LightPalette;
  dark: DarkPalette;
}

// ======================================================================
// THEME BASES — structural design tokens shared across variants
// ======================================================================

export const TAB_LIST_SELECTOR =
  '#crm-container :is(.ui-tabs:not(.ui-tabs-collapsible) > .ui-tabs-nav, .nav.nav-tabs)[role="tablist"]:where(:not(#ContributionCharts *))';

// Shared component styles for Mitte and Neukölln.
const compactComponentVars = {
  '--crm-heading-padding': 'var(--crm-l-medium-2) var(--crm-l-medium)',
  '--crm-heading-margin': '0',
  '--crm-table-nested-padding': '0 0 var(--crm-l-reg) 0',
  '--crm-table-nested-border': '0 solid transparent',
  '--crm-panel-head-height': '44px',
  '--crm-accordion-icon': '"\\f105"',
  '--crm-accordion-icon-color': 'unset',
  '--crm-accordion-icon-spacing': 'var(--crm-l-medium-3)',
  '--crm-accordion-gap': '0',
  '--crm-accordion-header-padding': 'var(--crm-l-medium-2) var(--crm-l-medium-3)',
  '--crm-accordion-border-width': 'unset',
  '--crm-accordion-body-bg-color': 'transparent',
  '--crm-accordion2-header-bg-color': 'var(--crm-primary-color)',
  '--crm-accordion2-header-bg-active-color': 'var(--crm-primary-hover-color)',
  '--crm-accordion2-header-weight': 'bold',
  '--crm-accordion2-header-color': 'var(--crm-primary-text-color)',
  '--crm-accordion2-header-padding': 'var(--crm-accordion-header-padding)',
  '--crm-accordion2-border': '0',
  '--crm-accordion2-body-bg-color': 'transparent',
  '--crm-accordion2-body-padding': '0',
  '--crm-alert-padding': 'var(--crm-l-reg) var(--crm-l-reg-2)',
  '--crm-form-block-padding': 'var(--crm-l-reg)',
  '--crm-form-fieldset-border-width': '0',
  '--crm-form-fieldset-padding': '0',
  '--crm-input-bg-color': 'var(--crm-container-bg-color)',
  '--crm-tab-padding': 'var(--crm-l-medium-2) var(--crm-l-reg-1) var(--crm-l-medium)',
  '--crm-tab-active-border': 'var(--crm-border)',
  '--crm-contact-tab-bg-color': 'transparent',
  '--crm-contact-icon-size': 'var(--crm-l-medium-2)',
  '--crm-contact-panel-padding': 'var(--crm-l-reg-2)',
  '--crm-contact-edit-border': '1px dashed var(--crm-c-gray-900)',
  '--crm-contact-block-padding': 'var(--crm-l-medium-2)',
  '--crm-contact-block-bg-color': 'var(--crm-container-bg-color)',
  '--crm-contact-label-bg-color': 'var(--crm-container-bg-color)',
  '--crm-contact-header-size': 'var(--crm-l-large)',
  '--crm-contact-header-padding': 'var(--crm-l-reg) var(--crm-l-reg-1)',
  '--crm-contact-image-right': '30px',
  '--crm-contact-image-top': '30px',
  '--crm-dialog-bg-color': 'var(--crm-container-bg-color)',
  '--crm-dialog-padding': '0',
  '--crm-dashlet-padding': '0',
  '--crm-dashlet-header-padding': 'var(--crm-padding-reg)',
  '--crm-dashlet-tabs-border': 'var(--crm-tabs-border)',
  '--crm-wizard-width': 'auto',
  '--crm-wizard-margin':
    'calc(-1 * var(--crm-form-block-padding)) calc(-1 * var(--crm-form-block-padding)) 0',
  '--crm-wizard-height': '50px',
  '--crm-wizard-arrow-thickness': '2px',
  '--crm-wizard-border': '1px solid var(--crm-page-bg-color)',
};

export const THEME_BASES: Record<string, ThemeBase> = {
  neukoelln: {
    pageTitleStyle: `font-weight: 750;
  border-block-end: 3px solid currentcolor;
  padding-block-end: 0.3em;`,
    font: '"IBM Plex Sans", var(--crm-font-system)',
    fontFaces: [
      { family: 'IBM Plex Sans', weight: 400, file: 'ibm-plex-sans-latin-regular-normal.woff2' },
      { family: 'IBM Plex Sans', weight: 500, file: 'ibm-plex-sans-latin-500-normal.woff2' },
      { family: 'IBM Plex Sans', weight: 600, file: 'ibm-plex-sans-latin-600-normal.woff2' },
      { family: 'IBM Plex Sans', weight: 700, file: 'ibm-plex-sans-latin-700-normal.woff2' },
      { family: 'IBM Plex Mono', weight: 400, file: 'ibm-plex-mono-latin-regular-normal.woff2' },
      { family: 'IBM Plex Mono', weight: 500, file: 'ibm-plex-mono-latin-500-normal.woff2' },
    ],
    // Structural: sharp brutalist
    radius: '0px',
    shadowBlock: 'none',
    shadowPopup: '4px 4px 0 var(--crm-c-gray-900)',
    darkShadowPopup: '4px 4px 0 var(--crm-primary-color)',
    inputBoxShadow: 'none',
    btnBorder: '2px solid var(--crm-border-color)',
    tableHeaderBorder: '3px solid var(--crm-border-color)',
    contactImageRadius: '0px',
    alertBorderWidth: '0 0 0 6px',
    headingRadius: '0',
    wizardRadius: '0',
    extraVars: (c) => ({
      ...compactComponentVars,
      '--crm-border-color': c.borderColor,
      '--crm-border': '2px solid var(--crm-border-color)',
      '--crm-padding-inset': '0',
      '--crm-page-padding': '0',
      '--crm-btn-txt-transform': 'uppercase',
      '--crm-table-outside-border': '2px solid var(--crm-border-color)',
      '--crm-table-row-border': '2px solid var(--crm-border-color)',
      '--crm-table-column-border': '2px solid var(--crm-border-color)',
      '--crm-accordion-header-bg-color': 'var(--crm-c-gray-900)',
      '--crm-accordion-header-color': '#ffffff',
      '--crm-accordion-body-box-shadow': 'none',
      '--crm-tabs-padding': 'var(--crm-l-medium) var(--crm-l-medium) 0 var(--crm-l-medium)',
      '--crm-contact-tabs-gap': '0',
      '--crm-contact-tabs-bg-color': 'var(--crm-c-gray-900)',
      '--crm-contact-tabs-padding': '0',
      '--crm-contact-tab-hover-bg-color': 'var(--crm-c-gray-800)',
      '--crm-contact-tab-padding': 'var(--crm-l-medium-2) var(--crm-l-reg)',
      '--crm-contact-tab-count-color': '#ffffff',
      '--crm-contact-header2-bg-color': 'var(--crm-paper)',
      '--crm-contact-image-size': '56px',
      '--crm-contact-image-border': '3px solid var(--crm-border-color)',
      '--crm-dialog-header-bg-color': 'var(--crm-c-gray-900)',
      '--crm-dialog-header-color': '#ffffff',
      '--crm-wizard-angle': '20px',
      // Menubar — own vars, Riverlea has none (docs/upstream-issues.md #2);
      // the dark template overrides them so the menubar follows dark mode.
      '--crm-menubar-bg': c.darkest ?? c.gray900,
      '--crm-menubar-ink': '#ffffff',
      '--crm-menubar-accent': 'var(--crm-primary-color)',
      '--crm-menubar-dropdown-bg': 'var(--crm-c-gray-900)',
      '--crm-text-light-color': '#ffffff',
      '--crm-paper': '#ffffff',
      '--crm-inverse-bg-color': 'var(--crm-c-gray-900)',
      '--crm-primary-hover-text-color': '#ffffff',
      '--crm-primary-ink-color': c.accent,
      '--crm-secondary-hover-color': c.darkest ?? c.gray900,
      '--crm-secondary-hover-text-color': '#ffffff',
      '--crm-secondary-ink-color': c.gray900,
      '--crm-info-light-color': 'var(--crm-c-gray-100)',
      '--crm-shadow-bottom': 'none',
      '--crm-btn-font': '"IBM Plex Sans", var(--crm-font-system)',
      '--crm-table-header-bg-color': 'var(--crm-c-gray-900)',
      '--crm-table-header-color': '#ffffff',
      '--crm-table-row-alternate-mix': '4%',
      '--crm-table-sort-color': '#ffffff',
      '--crm-table-sort-active-color': 'var(--crm-primary-color)',
      '--crm-panel-shadow': 'none',
      '--crm-accordion-header-bg-active-color': 'var(--crm-c-gray-800)',
      '--crm-accordion-header-border-width': '0 0 2px 0',
      '--crm-accordion2-header-border': '0',
      '--crm-accordion2-header-border-width': '0',
      '--crm-accordion2-border-width': '0',
      '--crm-alert-success-border-color': 'var(--crm-success-color)',
      '--crm-alert-warning-border-color': 'var(--crm-warning-color)',
      '--crm-alert-warning-text-color': 'var(--crm-warning-ink-color)',
      '--crm-alert-info-border-color': 'var(--crm-info-color)',
      '--crm-alert-danger-border-color': 'var(--crm-danger-color)',
      '--crm-form-block-box-shadow': 'none',
      '--crm-form-fieldset-border-color': 'var(--crm-c-gray-300)',
      '--crm-form-checkbox-list-bg-color': 'var(--crm-c-gray-100)',
      '--crm-input-border-color': 'var(--crm-border-color)',
      '--crm-input-toggle-enabled-bg': 'var(--crm-primary-color)',
      '--crm-tabs-gap': '0',
      '--crm-contact-border': 'var(--crm-border)',
      '--crm-contact-tabs-radius': '0',
      '--crm-contact-tab-width': 'auto',
      '--crm-contact-tab-radius': '0px',
      '--crm-contact-panel-border': 'var(--crm-border)',
      '--crm-contact-panel-radius': '0',
      '--crm-contact-block-radius': '0px',
      '--crm-dialog-inner-shadow': 'none',
      '--crm-dialog-header-radius': '0px',
      '--crm-dialog-header-border-color': 'transparent',
      '--crm-dashlet-box-shadow': 'none',
      '--crm-dashlet-dashlets-bg-color': 'var(--crm-page-bg-color)',
      '--crm-dashlet-header-border': 'var(--crm-border)',
      '--crm-dashlet-header-border-width': '0 0 2px 0',
      '--crm-dashlet-content-padding': 'var(--crm-l-medium) 0',
      '--crm-dashlet-radius': '0px',
      '--crm-dropdown-radius': '0px',
      '--crm-dropdown-bg-color': 'var(--crm-c-gray-900)',
      '--crm-dropdown-hover-text-color': 'var(--crm-text-light-color)',
      '--crm-dropdown-hover-bg-color': 'var(--crm-primary-color)',
      '--crm-dropdown-border': 'var(--crm-border)',
      '--crm-dropdown2-color': 'var(--crm-text-light-color)',
      '--crm-notify-bg-color': 'var(--crm-c-gray-900)',
      '--crm-notify-color': '#ffffff',
      '--crm-notify-accent-border-width': '0 0 0 4px',
      '--crm-notify-danger-color': '#ef5350',
      '--crm-notify-warning-color': '#ffb74d',
      '--crm-notify-success-color': '#81c784',
      '--crm-notify-info-color': '#64b5f6',
      '--crm-wizard-bg-color': 'var(--crm-page-bg-color)',
      '--crm-wizard-box-shadow': 'none',
      '--crm-filter-bg-color': 'var(--crm-c-gray-100)',
      '--crm-filter-item-bg-color': 'var(--crm-layer1-bg-color)',
      '--crm-filter-item-shadow': 'none',
      '--crm-f-box-shadow': 'none',
      '--crm-f-fieldset-box-shadow': 'none',
      '--crm-f-input-radius': '0px',
      '--crm-f-form-focus-outline-color': 'var(--crm-primary-color)',
      '--crm-f-form-focus-border-color': 'var(--crm-primary-color)',
      '--crm-f-form-focus-border-width': '0 0 0 4px',
      '--crm-f-form-error-outline-color': 'var(--crm-danger-color)',
      '--crm-f-form-error-border-color': 'var(--crm-danger-color)',
      '--crm-f-form-error-border-width': '0 0 0 4px',
      '--crm-f-logo-align': 'left',
    }),
    customCSS: () => `
/* Labels: uppercase + tracking — brutalist signature, no variable available */
.crm-container label,
.crm-container .crm-label,
.crm-container td.label {
  text-transform: uppercase;
  letter-spacing: 0.05em;
  font-size: 12px;
}
/* Radio/checkbox option labels are answer text, not field captions */
.crm-container input[type="radio"] + label,
.crm-container input[type="checkbox"] + label {
  text-transform: none;
  letter-spacing: normal;
  font-size: inherit;
}

/* Buttons: brutalist hard shadow, bold weight, uppercase tracking.
   Riverlea _buttons.css hardcodes box-shadow:none (line 28) and omits
   font-weight/font-family vars. We override with matching specificity. */
.crm-container .btn,
#bootstrap-theme .btn,
.crm-container button,
.crm-container .crm-button,
.crm-container a.button,
.crm-container a.button:link,
.crm-container a.button:visited,
.crm-container [type="button"],
.crm-container [type="reset"],
.crm-container [type="submit"],
.crm-container .nav.nav-pills li.navitem a {
  box-shadow: 3px 3px 0 var(--crm-c-gray-900) !important;
  font-weight: 600;
  font-family: var(--crm-btn-font);
  letter-spacing: 0.04em;
  margin-right: 6px;
  margin-bottom: 6px;
}
.crm-container .btn:hover,
#bootstrap-theme .btn:hover,
.crm-container button:hover,
.crm-container .crm-button:hover,
.crm-container a.button:hover,
.crm-container [type="submit"]:hover {
  box-shadow: 5px 5px 0 var(--crm-c-gray-900) !important;
  transform: translate(-1px, -1px);
}
/* The admin gear on Afform/SearchKit blocks is an icon on a transparent ground. */
.crm-container .crm-admin-block-context-dropdown .btn,
.crm-container .crm-admin-block-context-dropdown .btn:hover,
#bootstrap-theme .crm-admin-block-context-dropdown .btn,
#bootstrap-theme .crm-admin-block-context-dropdown .btn:hover {
  box-shadow: none !important;
  transform: none;
  margin: 0;
}
/* Cancel button: white bg, same brutalist treatment. --crm-secondary-color and
   --crm-secondary-text-color stay white-on-dark: they also paint the dashlet headers. */
.crm-container .crm-button-type-cancel,
.crm-container .cancel.crm-button,
.crm-container button.cancel,
.crm-container .crm-button-type-back {
  background: var(--crm-paper);
  color: var(--crm-text-color);
  box-shadow: 3px 3px 0 var(--crm-c-gray-900);
  border: 2px solid var(--crm-border-color);
}

/* CiviCRM Menubar: darkest bg, accent hover, brutalist border-bottom.
   Colors via --crm-menubar-* vars so dark mode can restyle it. Below core's
   768px menubar breakpoint the nav is a transparent overlay over the page title. */
@media (width >= 768px) {
  #civicrm-menu-nav {
    background: var(--crm-menubar-bg) !important;
    border-bottom: 3px solid var(--crm-menubar-accent);
  }
}
#civicrm-menu a {
  color: var(--crm-menubar-ink) !important;
  font-weight: 600;
  letter-spacing: 0.02em;
}
#civicrm-menu a:hover,
#civicrm-menu li:hover > a,
#civicrm-menu li.menumain-is-active > a {
  background: var(--crm-menubar-accent) !important;
  color: #ffffff !important;
}
/* Menubar dropdowns */
#civicrm-menu ul {
  background: var(--crm-menubar-dropdown-bg) !important;
  border: 2px solid var(--crm-menubar-bg);
}
#civicrm-menu ul a:hover {
  background: var(--crm-menubar-accent) !important;
}

/* Desktop sidebar */
html.berlinnav-vertical #civicrm-menu-nav {
  border-bottom: none;
  border-right: 3px solid var(--crm-menubar-accent);
}
html.berlinnav-vertical #civicrm-menu > li > a {
  border-left: 4px solid transparent;
}
html.berlinnav-vertical #civicrm-menu > li:hover > a,
html.berlinnav-vertical #civicrm-menu > li.menumain-is-active > a {
  border-left-color: #ffffff;
}
html.berlinnav-vertical #civicrm-menu ul {
  border: 2px solid var(--crm-menubar-accent);
  box-shadow: 4px 4px 0 rgba(0, 0, 0, 0.4);
}
html.berlinnav-vertical #berlinnav-toggle {
  border-top: 2px solid var(--crm-menubar-accent);
}

/* Use the primary color for form borders and --crm-focus-color for keyboard focus rings. */
.crm-container input:focus,
.crm-container textarea:focus,
.crm-container select:focus {
  border-color: var(--crm-primary-color) !important;
}
/* Riverlea _base.css rings every focused link in -webkit-focus-ring-color;
   keep a ring for keyboard focus only, in the stream's focus color. */
.crm-container a:focus {
  outline: none;
}
.crm-container a:focus-visible {
  outline: 2px solid var(--crm-focus-color);
  outline-offset: 2px;
}

/* Active tab: accent with white text */
.crm-container .ui-tabs-nav li.ui-tabs-active {
  background: var(--crm-primary-color) !important;
  border-color: var(--crm-border-color);
}
.crm-container .ui-tabs-active a,
.crm-container .ui-tabs ul.ui-tabs-nav li.ui-tabs-active a.ui-tabs-anchor,
.crm-container .ui-tabs-active a * {
  color: #ffffff;
}

/* Contact dashboard tabs: white text on dark bar (contact-specific) */
.crm-contact-page .crm-contact-tabs-list a,
.crm-contact-page .crm-contact-tabs-list a * {
  color: #ffffff;
}`,
  },
  prenzlauerberg: {
    pageTitleSize: '2rem',
    pageTitleStyle: `font-family: "Source Serif 4", Georgia, serif;
  font-weight: 600;
  font-optical-sizing: auto;`,
    font: '"Geist", "Inter", var(--crm-font-system)',
    fontFaces: [
      { family: 'Source Serif 4', weight: 600, file: 'source-serif-4-latin-standard-normal.woff2' },
      { family: 'Geist', weight: 400, file: 'Geist-Regular.woff2' },
      { family: 'Geist', weight: 500, file: 'Geist-Medium.woff2' },
      { family: 'Geist', weight: 600, file: 'Geist-SemiBold.woff2' },
      { family: 'Geist', weight: 700, file: 'Geist-Bold.woff2' },
      { family: 'Geist Mono', weight: 400, file: 'GeistMono-Regular.woff2' },
      { family: 'Geist Mono', weight: 500, file: 'GeistMono-Medium.woff2' },
    ],
    // Structural: soft glassmorphism
    radius: '12px',
    shadowBlock: '0 4px 24px rgba(0,0,0,0.06)',
    shadowPopup: '0 8px 32px rgba(0,0,0,0.12)',
    darkShadowPopup: '0 8px 32px rgb(0 0 0 / 40%)',
    inputBoxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
    // Invisible normally; forced-colors mode paints it, so buttons keep a boundary.
    btnBorder: '1px solid transparent',
    tableHeaderBorder: '2px solid var(--crm-primary-color)',
    searchTableHeadingStyle:
      'border-bottom: var(--crm-table-header-border-bottom);\n  box-shadow: none;',
    contactImageRadius: '9999px',
    alertBorderWidth: '0 0 0 3px',
    headingRadius: '12px',
    wizardRadius: '9999px',
    extraVars: (c) => ({
      '--crm-accordion-body-box-shadow': 'inset 0 2px 6px rgba(0, 0, 0, 0.04)',
      '--crm-input-label-weight': '500',
      '--crm-contact-box-shadow': 'var(--crm-shadow-block)',
      '--crm-wizard-active-bg-color': 'var(--crm-primary-color)',
      // Menubar vars (dark template overrides them, see neukoelln note)
      '--crm-menubar-bg': 'var(--crm-c-teal-dark)',
      '--crm-menubar-ink': '#ffffff',
      '--crm-menubar-accent': c.menubarAccent ?? c.accent,
      '--crm-menubar-dropdown-bg': 'var(--crm-c-teal-dark)',
      '--crm-text-light-color': '#ffffff',
      '--crm-paper': '#ffffff',
      '--crm-primary-hover-text-color': '#ffffff',
      '--crm-primary-ink-color': c.accent,
      '--crm-secondary-hover-color': c.gray900,
      '--crm-secondary-hover-text-color': '#ffffff',
      '--crm-secondary-ink-color': c.gray800,
      '--crm-info-light-color': 'var(--crm-c-gray-100)',
      '--crm-shadow-bottom': '0 2px 8px rgba(0, 0, 0, 0.06)',
      '--crm-heading-bg-color': 'var(--crm-c-blue-light)',
      '--crm-heading-color': 'var(--crm-primary-ink-color)',
      '--crm-btn-radius': '9999px',
      '--crm-btn-font': '"Geist", "Inter", var(--crm-font-system)',
      '--crm-table-header-bg-color': 'var(--crm-c-gray-050)',
      '--crm-table-row-bg-color': 'var(--crm-paper)',
      '--crm-table-row-alternate-mix': '3%',
      '--crm-table-row-hover-color': 'var(--crm-c-blue-light)',
      '--crm-table-sort-active-color': 'var(--crm-primary-color)',
      '--crm-panel-head-margin': '0',
      '--crm-accordion-header-bg-active-color': 'var(--crm-c-gray-800)',
      '--crm-alert-success-border-color': 'var(--crm-success-color)',
      '--crm-alert-warning-border-color': 'var(--crm-warning-color)',
      '--crm-alert-warning-text-color': 'var(--crm-warning-ink-color)',
      '--crm-alert-info-border-color': 'var(--crm-info-color)',
      '--crm-alert-danger-border-color': 'var(--crm-danger-color)',
      '--crm-form-fieldset-border-color': 'var(--crm-c-gray-300)',
      '--crm-form-checkbox-list-bg-color': 'var(--crm-c-blue-light)',
      '--crm-input-border-radius': '8px',
      '--crm-input-toggle-enabled-bg': 'var(--crm-primary-color)',
      '--crm-tabs-bg-color': 'var(--crm-c-gray-100)',
      '--crm-tab-hover-bg-color': 'color-mix(in srgb, var(--crm-layer1-bg-color) 75%, #000 25%)',
      '--crm-tab-padding':
        'var(--crm-l-small-3) var(--crm-l-medium) var(--crm-l-small) var(--crm-l-medium)',
      '--crm-tab-weight': '500',
      '--crm-tab-count-bg-color': 'var(--crm-primary-color)',
      '--crm-tab-count-color': '#ffffff',
      '--crm-tab-radius': '9999px',
      '--crm-contact-border': 'var(--crm-border)',
      '--crm-contact-tab-count-bg-color': 'rgba(0, 0, 0, 0.1)',
      '--crm-contact-tab-width': 'auto',
      '--crm-contact-tab-radius': '9999px',
      '--crm-dialog-header-border-color': 'transparent',
      '--crm-dashlet-box-shadow': 'var(--crm-shadow-block)',
      '--crm-dashlet-dashlets-bg-color': 'var(--crm-page-bg-color)',
      '--crm-dashlet-header-color': 'var(--crm-secondary-text-color)',
      '--crm-wizard-box-shadow': 'var(--crm-shadow-block)',
      '--crm-filter-bg-color': 'var(--crm-c-blue-light)',
      '--crm-filter-item-bg-color': 'var(--crm-layer1-bg-color)',
      '--crm-filter-item-shadow': '0 1px 3px rgba(0, 0, 0, 0.06)',
      '--crm-f-label-weight': '500',
      '--crm-f-input-radius': '8px',
      '--crm-f-form-focus-outline-color': 'var(--crm-primary-color)',
      '--crm-f-form-focus-border-color': 'var(--crm-primary-color)',
      '--crm-f-form-focus-border-width': '0 0 0 3px',
      '--crm-f-form-error-outline-color': 'var(--crm-danger-color)',
      '--crm-f-form-error-border-color': 'var(--crm-danger-color)',
      '--crm-f-form-error-border-width': '0 0 0 3px',
    }),
    customCSS: () => `
/* Data tables share a flat surface; menus and dialogs retain their elevation. */
.crm-container table,
#bootstrap-theme .crm-search-display-table {
  --crm-shadow-block: none;
}
#bootstrap-theme .crm-search-display-table,
#bootstrap-theme .crm-search-display-table > table.table {
  border-radius: 4px;
}

/* Give primary actions a distinct shape alongside pill-shaped filters. */
#crm-container :is(.btn-primary, .crm-button-type-upload, .crm-button-type-next, [type="submit"]) {
  --crm-btn-radius: 6px;
}

/* Glassmorphism: backdrop blur on key surfaces */
.crm-container .panel,
.crm-container .crm-form-block,
.ui-dialog .ui-dialog-content {
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

/* Active tab: accent background */
.crm-container .ui-tabs-nav li.ui-tabs-active {
  background: var(--crm-primary-color) !important;
}
.crm-container .ui-tabs-active a,
.crm-container .ui-tabs ul.ui-tabs-nav li.ui-tabs-active a.ui-tabs-anchor,
.crm-container .ui-tabs-active a * {
  color: #ffffff;
}
/* Riverlea uses link ink on the shaded surface while a contact tab has keyboard or pointer focus. */
.crm-contact-page #mainTabContainer .crm-contact-tabs-list li:not(.ui-tabs-active):is(:focus, :hover) > a {
  color: var(--crm-text-color);
}
/* Active contact tab: Riverlea paints its anchor with --crm-contact-tab-hover-bg-color,
   which would cover the accent under the white text. */
.crm-contact-page #mainTabContainer .ui-tabs-nav.crm-contact-tabs-list li.ui-tabs-active a {
  background: var(--crm-primary-color);
}
/* Its count badge keeps --crm-contact-tab-count-color, dark ink on the accent. */
.crm-contact-page #mainTabContainer .ui-tabs-nav.crm-contact-tabs-list li.ui-tabs-active a em {
  color: var(--crm-primary-text-color);
}

/* CiviCRM Menubar: dark accent, clean.
   Colors via --crm-menubar-* vars so dark mode can restyle it. Below core's
   768px menubar breakpoint the nav is a transparent overlay over the page title. */
@media (width >= 768px) {
  #civicrm-menu-nav {
    background: var(--crm-menubar-bg) !important;
    border-bottom: 2px solid var(--crm-menubar-accent);
  }
}
#civicrm-menu a {
  color: var(--crm-menubar-ink) !important;
}
#civicrm-menu a:hover,
#civicrm-menu li:hover > a,
#civicrm-menu li.menumain-is-active > a {
  background: var(--crm-menubar-accent) !important;
  color: #ffffff !important;
}
/* Menubar dropdowns */
#civicrm-menu ul {
  background: var(--crm-menubar-dropdown-bg) !important;
  border: 1px solid var(--crm-menubar-accent);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.15);
}
#civicrm-menu ul a:hover {
  background: var(--crm-menubar-accent) !important;
}

/* Desktop sidebar */
html.berlinnav-vertical #civicrm-menu-nav {
  border-bottom: none;
  border-right: 1px solid rgba(255, 255, 255, 0.12);
}
html.berlinnav-vertical #civicrm-menu > li > a {
  border-radius: 8px;
  margin-block: 2px;
}
html.berlinnav-vertical #civicrm-menu ul {
  border-radius: 0 12px 12px 0;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.25);
}
html.berlinnav-vertical #berlinnav-toggle {
  border-top: 1px solid rgba(255, 255, 255, 0.15);
}

/* Use the primary color for form borders and --crm-focus-color for keyboard focus rings. */
.crm-container input:focus,
.crm-container textarea:focus,
.crm-container select:focus {
  border-color: var(--crm-primary-color) !important;
}
/* Riverlea _base.css rings every focused link in -webkit-focus-ring-color;
   keep a ring for keyboard focus only, in the stream's focus color. */
.crm-container a:focus {
  outline: none;
}
.crm-container a:focus-visible {
  outline: 2px solid var(--crm-focus-color);
  outline-offset: 2px;
}`,
  },
  mitte: {
    pageTitleStyle: `font-weight: 700;
  border-block-end: 1px solid var(--crm-border-color);
  padding-block-end: 0.35em;`,
    font: '"Inter", var(--crm-font-system)',
    fontFaces: [], // uses core Inter
    // Structural: Swiss clean
    radius: '4px',
    shadowBlock: 'none',
    shadowPopup: '0 2px 12px rgba(0,0,0,0.08)',
    darkShadowPopup: '0 4px 20px rgb(0 0 0 / 25%)',
    inputBoxShadow: 'none',
    btnBorder: '1px solid',
    tableHeaderBorder: '1px solid var(--crm-border-color)',
    contactImageRadius: '4px',
    alertBorderWidth: '0 0 0 3px',
    headingRadius: '4px',
    wizardRadius: '4px',
    extraVars: (c) => ({
      ...compactComponentVars,
      '--crm-text-color': c.textColor,
      '--crm-border-color': c.borderColor,
      '--crm-link-decoration-hover': 'none',
      '--crm-table-outside-border': '0 solid transparent',
      '--crm-accordion-header-bg-color': 'var(--crm-layer1-bg-color)',
      '--crm-accordion-header-color': 'var(--crm-text-color)',
      '--crm-tabs-padding': '0.375rem',
      '--crm-contact-tab-hover-bg-color': 'var(--crm-layer2-bg-color)',
      '--crm-contact-tab-padding': '0.5rem 0.625rem',
      '--crm-contact-tab-border': '0',
      '--crm-contact-tab-hover-border': 'unset',
      '--crm-contact-tab-count-color': 'var(--crm-text-light-color)',
      '--crm-contact-header-bg-color': c.gray900,
      '--crm-contact-header2-bg-color': c.gray800,
      '--crm-contact-header-color': 'var(--crm-text-light-color)',
      '--crm-dialog-header-bg-color': 'var(--crm-layer2-bg-color)',
      '--crm-dialog-header-color': 'var(--crm-text-color)',
      '--crm-wizard-active-color': 'var(--crm-link-color)',
      '--crm-wizard-active-bg-color': 'var(--crm-page-bg-color)',
      '--crm-tabs-gap': '0.25rem',
      '--crm-tab-weight': '500',
    }),
    customCSS: () => `
/* Tab labels and counts share a leading edge across wrapped rows. */
${TAB_LIST_SELECTOR} > li > a {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  min-block-size: 2.5rem;
  height: 100%;
  margin: 0;
  padding: var(--crm-contact-tab-padding);
  border: 0;
  border-radius: var(--crm-tab-radius);
  background: transparent;
  color: var(--crm-text-color);
  font-size: 0.9375rem;
  line-height: 1.25;
}
${TAB_LIST_SELECTOR} > li:is(:hover, :focus-within) > a {
  background: var(--crm-layer2-bg-color);
}
${TAB_LIST_SELECTOR} > li:is(.ui-tabs-active, .active) > a {
  background: var(--crm-primary-color);
  color: var(--crm-primary-text-color);
  font-weight: 650;
}
${TAB_LIST_SELECTOR} > li:focus-visible,
${TAB_LIST_SELECTOR} > li > a:focus-visible {
  outline: 2px solid var(--crm-focus-color);
  outline-offset: 1px;
}
${TAB_LIST_SELECTOR} > li > a :is(em, .badge):not(:empty) {
  flex: none;
  padding-inline: 0.35em;
  min-inline-size: 1.5em;
  background: transparent;
  border: 1px solid color-mix(in srgb, currentcolor 35%, transparent);
  color: inherit;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.45;
  text-align: center;
}
`,
  },
};

// ======================================================================
// COLOR VARIANTS — only colors change between variants of same theme
// ======================================================================

export const VARIANTS: Record<string, StreamVariant> = {
  // Mitte variants
  'mitte-galerie': {
    base: 'mitte',
    label: 'Mitte · Sage',
    description: 'The Mitte theme in sage, with light and dark modes.',
    light: {
      accent: '#3D5242',
      accentHover: '#2e4032',
      accentLight: '#E8F0E9',
      pageBg: '#faf9f7',
      containerBg: '#ffffff',
      textColor: '#2e2e2e',
      textMuted: '#696058',
      borderColor: '#e8e4de',
      gray900: '#2e2e2e',
      gray800: '#444444',
      gray700: '#666666',
      secondary: '#8d6e63',
      success: '#3D5242',
      warning: '#7a5010',
      danger: '#7a2020',
      info: '#3a5f80',
    },
    dark: {
      accent: '#2e7d32',
      accentFg: '#a5d6a7',
      accentLight: '#1a2a1a',
      pageBg: '#0e0e0c',
      containerBg: '#1f1f1c',
      paper: '#141412',
      textColor: '#e6e4de',
      linkColor: '#a5d6a7',
      borderColor: '#323028',
      gray900: '#141412',
      gray800: '#1f1f1c',
      gray700: '#2e2e28',
      success: '#a5d6a7',
      warning: '#ffcc80',
      danger: '#ef9a9a',
      info: '#90caf9',
      secondary: '#a09080',
      secondaryText: '#141412',
    },
  },
  'mitte': {
    base: 'mitte',
    label: 'Mitte · Navy',
    description: 'The Mitte theme in navy, with light and dark modes.',
    light: {
      accent: '#1a237e',
      accentHover: '#0d1551',
      accentLight: '#E8EAF6',
      pageBg: '#fafafa',
      containerBg: '#ffffff',
      textColor: '#212121',
      textMuted: '#686868',
      borderColor: '#e0e0e0',
      gray900: '#212121',
      gray800: '#333333',
      gray700: '#555555',
      secondary: '#546e7a',
      success: '#1b5e20',
      warning: '#7a5010',
      danger: '#991b1b',
      info: '#0d47a1',
    },
    dark: {
      accent: '#3949ab',
      accentFg: '#9fa8da',
      accentLight: '#1a1a30',
      pageBg: '#0e0e14',
      containerBg: '#1e1e2a',
      paper: '#121212',
      textColor: '#e2e2f0',
      linkColor: '#9fa8da',
      borderColor: '#2e2e42',
      gray900: '#121212',
      gray800: '#1e1e2a',
      gray700: '#2a2a3e',
      success: '#81c784',
      warning: '#ffcc80',
      danger: '#ef9a9a',
      info: '#90caf9',
      secondary: '#78909c',
      secondaryText: '#121212',
    },
  },
  'mitte-bauhaus': {
    base: 'mitte',
    label: 'Mitte · Red',
    description: 'The Mitte theme in red, with light and dark modes.',
    light: {
      accent: '#c62828',
      accentHover: '#b71c1c',
      accentLight: '#FFEBEE',
      pageBg: '#fafafa',
      containerBg: '#ffffff',
      textColor: '#212121',
      textMuted: '#686868',
      borderColor: '#e0e0e0',
      gray900: '#212121',
      gray800: '#333333',
      gray700: '#555555',
      secondary: '#f57f17',
      secondaryText: '#000000',
      secondaryHoverText: '#000000',
      success: '#1b5e20',
      warning: '#7a5010',
      danger: '#991b1b',
      info: '#0d47a1',
    },
    dark: {
      accent: '#c62828',
      accentFg: '#ef9a9a',
      accentLight: '#2e1010',
      pageBg: '#0e0e0e',
      containerBg: '#1f1f1f',
      paper: '#141414',
      textColor: '#eaeaea',
      linkColor: '#ef9a9a',
      borderColor: '#363636',
      gray900: '#141414',
      gray800: '#1f1f1f',
      gray700: '#2a2a2a',
      success: '#81c784',
      warning: '#ffcc80',
      danger: '#ef9a9a',
      info: '#90caf9',
      secondary: '#fdd835',
      secondaryText: '#141414',
      secondaryHoverText: '#141414',
    },
  },

  // Prenzlauer Berg variants
  'prenzlauerberg': {
    base: 'prenzlauerberg',
    label: 'Prenzlauer Berg · Emerald',
    description: 'The Prenzlauer Berg theme in emerald, with light and dark modes.',
    light: {
      accent: '#065F46',
      accentHover: '#064E3B',
      accentLight: '#D1FAE5',
      pageBg: '#f0fdf4',
      containerBg: 'rgba(255,255,255,0.85)',
      textColor: '#1e293b',
      textMuted: '#64748b',
      borderColor: 'rgba(226,232,240,0.6)',
      gray900: '#1e293b',
      gray800: '#334155',
      gray700: '#475569',
      gray500: '#94a3b8',
      gray400: '#94a3b8',
      gray300: '#cbd5e1',
      gray200: '#e2e8f0',
      gray100: '#f1f5f9',
      gray050: '#f8fafc',
      gray025: '#fafbfd',
      darkest: '#0f172a',
      menubarAccent: '#047857',
      secondary: '#334155',
      success: '#047857',
      warning: '#92400e',
      danger: '#991b1b',
      info: '#1e293b',
      greenLight: '#ECFDF5',
      redLight: '#FEF2F2',
      amberLight: '#FFFBEB',
      yellowLight: '#FEFCE8',
    },
    dark: {
      accent: '#065F46',
      accentFg: '#34d399',
      accentLight: '#0a2e20',
      pageBg: '#0b1120',
      containerBg: 'rgba(30,41,59,0.8)',
      paper: '#0f172a',
      textColor: '#e8edf4',
      linkColor: '#34d399',
      borderColor: 'rgba(52,211,153,0.18)',
      gray900: '#0f172a',
      gray800: '#1e293b',
      gray700: '#334155',
      success: '#4ade80',
      warning: '#fbbf24',
      danger: '#fca5a5',
      info: '#60a5fa',
      secondary: '#3730a3',
    },
  },
  'prenzlauerberg-atelier': {
    base: 'prenzlauerberg',
    label: 'Prenzlauer Berg · Violet',
    description: 'The Prenzlauer Berg theme in violet, with light and dark modes.',
    light: {
      accent: '#6d28d9',
      accentHover: '#5b21b6',
      accentLight: '#EDE9FE',
      pageBg: '#f5f3ff',
      containerBg: 'rgba(255,255,255,0.75)',
      textColor: '#374151',
      textMuted: '#4b5563',
      borderColor: 'rgba(196,181,253,0.4)',
      gray900: '#1f2937',
      gray800: '#374151',
      gray700: '#4b5563',
      secondary: '#be185d',
      success: '#047857',
      warning: '#92400e',
      danger: '#991b1b',
      info: '#1e40af',
    },
    dark: {
      accent: '#7c3aed',
      accentFg: '#a78bfa',
      accentLight: '#1e1040',
      pageBg: '#0c0818',
      containerBg: 'rgba(32,26,56,0.8)',
      paper: '#121020',
      textColor: '#ede6f8',
      linkColor: '#a78bfa',
      borderColor: 'rgba(167,139,250,0.18)',
      gray900: '#121020',
      gray800: '#201a38',
      gray700: '#302850',
      success: '#4ade80',
      warning: '#fbbf24',
      danger: '#fca5a5',
      info: '#60a5fa',
      secondary: '#831843',
    },
  },
  'prenzlauerberg-nordic': {
    base: 'prenzlauerberg',
    label: 'Prenzlauer Berg · Blue',
    description: 'The Prenzlauer Berg theme in blue, with light and dark modes.',
    light: {
      accent: '#1d4ed8',
      accentHover: '#1e40af',
      accentLight: '#DBEAFE',
      pageBg: '#f9fafb',
      containerBg: 'rgba(255,255,255,0.85)',
      textColor: '#374151',
      textMuted: '#4b5563',
      borderColor: 'rgba(229,231,235,0.7)',
      gray900: '#1f2937',
      gray800: '#374151',
      gray700: '#4b5563',
      secondary: '#7c3aed',
      success: '#047857',
      warning: '#92400e',
      danger: '#991b1b',
      info: '#1e40af',
    },
    dark: {
      accent: '#1d4ed8',
      accentFg: '#60a5fa',
      accentLight: '#0f1e38',
      pageBg: '#0d1017',
      containerBg: 'rgba(34,40,58,0.85)',
      paper: '#131620',
      textColor: '#e8ebf0',
      linkColor: '#60a5fa',
      borderColor: 'rgba(96,165,250,0.15)',
      gray900: '#131620',
      gray800: '#222838',
      gray700: '#334058',
      success: '#4ade80',
      warning: '#fbbf24',
      danger: '#fca5a5',
      info: '#60a5fa',
      secondary: '#5b21b6',
    },
  },

  // Neukölln variants
  'neukoelln': {
    base: 'neukoelln',
    label: 'Neukölln · Orange',
    description: 'The Neukölln theme in orange, with light and dark modes.',
    light: {
      accent: '#BF360C',
      accentHover: '#A62F0A',
      accentLight: '#FBE9E7',
      pageBg: '#f0f0f0',
      containerBg: '#ffffff',
      textColor: '#1a1a1a',
      textMuted: '#6b6b6b',
      borderColor: '#1a1a1a',
      gray900: '#1a1a1a',
      gray800: '#2d2d2d',
      gray700: '#4a4a4a',
      gray500: '#8a8a8a',
      gray400: '#a0a0a0',
      gray025: '#f5f5f5',
      darkest: '#0a0a0a',
      secondary: '#1a1a1a',
      success: '#2d5a35',
      warning: '#7a5010',
      danger: '#991b1b',
      info: '#1a1a1a',
      green: '#4a7a5a',
      greenLight: '#e8efe8',
      yellowLight: '#fff8e1',
    },
    dark: {
      accent: '#BF360C',
      accentFg: '#FF8A65',
      accentLight: '#2e1508',
      pageBg: '#0f0f0f',
      containerBg: '#1f1f1f',
      paper: '#141414',
      textColor: '#ececec',
      linkColor: '#FF8A65',
      borderColor: '#BF360C',
      gray900: '#141414',
      gray800: '#1f1f1f',
      gray700: '#2d2d2d',
      success: '#66bb6a',
      warning: '#ffb74d',
      danger: '#ef9a9a',
      info: '#64b5f6',
    },
  },
  'neukoelln-club': {
    base: 'neukoelln',
    label: 'Neukölln · Magenta',
    description: 'The Neukölln theme in magenta, with light and dark modes.',
    light: {
      accent: '#AD1457',
      accentHover: '#880E4F',
      accentLight: '#FCE4EC',
      pageBg: '#f5f0f0',
      containerBg: '#ffffff',
      textColor: '#2a2a2a',
      textMuted: '#666666',
      borderColor: '#2a2a2a',
      gray900: '#2a2a2a',
      gray800: '#3a3a3a',
      gray700: '#5a5a5a',
      secondary: '#2a2a2a',
      success: '#1b5e20',
      warning: '#7a5010',
      danger: '#880E4F',
      info: '#0d47a1',
    },
    dark: {
      accent: '#AD1457',
      accentFg: '#F48FB1',
      accentLight: '#2e1420',
      pageBg: '#0f0f0f',
      containerBg: '#241e24',
      paper: '#171216',
      textColor: '#f0e6ee',
      linkColor: '#F48FB1',
      borderColor: '#AD1457',
      gray900: '#171216',
      gray800: '#241e24',
      gray700: '#352a34',
      success: '#66bb6a',
      warning: '#ffb74d',
      danger: '#ef9a9a',
      info: '#64b5f6',
    },
  },
  'neukoelln-digital': {
    base: 'neukoelln',
    label: 'Neukölln · Lime',
    description: 'The Neukölln theme in lime, with light and dark modes.',
    light: {
      accent: '#456f00',
      accentHover: '#3a5f00',
      accentLight: '#F4FFE0',
      pageBg: '#e8e8e0',
      containerBg: '#f5f5f0',
      textColor: '#1a1a2e',
      textMuted: '#5a5a6e',
      borderColor: '#1a1a2e',
      gray900: '#1a1a2e',
      gray800: '#2a2a3e',
      gray700: '#4a4a5e',
      secondary: '#1a1a2e',
      success: '#2e7d32',
      warning: '#7a5010',
      danger: '#991b1b',
      info: '#0d47a1',
    },
    dark: {
      accent: '#3d6800',
      accentFg: '#CCFF44',
      accentLight: '#1a2208',
      pageBg: '#0f0f0f',
      containerBg: '#1a1a28',
      paper: '#111118',
      textColor: '#e8e8ff',
      linkColor: '#CCFF44',
      borderColor: '#AAFF00',
      gray900: '#111118',
      gray800: '#1a1a28',
      gray700: '#2a2a3a',
      success: '#69f0ae',
      warning: '#ffcc80',
      danger: '#ef9a9a',
      info: '#90caf9',
    },
  },
};
