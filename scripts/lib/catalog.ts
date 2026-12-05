/**
 * Shared catalog model: which streams and pages the visual suite covers.
 * Used by tests/visual-regression.spec.ts (what to screenshot) and
 * scripts/generate-screenshot-index.ts (the catalog viewer).
 */

import { VARIANTS } from './stream-definitions';

export const STREAMS = Object.keys(VARIANTS);

export const DARK_MODES = ['light', 'dark'] as const;

export interface StreamMeta {
  id: string;
  label: string;
  family: string;
  color: string;
  accent: string;
}

export const STREAM_META: StreamMeta[] = STREAMS.map((id) => {
  const { label, light } = VARIANTS[id];
  const [family, color] = label.split(' · ');
  return { id, label, family, color, accent: light.accent };
});

export const FAMILIES = [...new Set(STREAMS.map((id) => VARIANTS[id].base))].map((id) => {
  const streams = STREAM_META.filter((stream) => VARIANTS[stream.id].base === id);
  return { id, label: streams[0].family, streams };
});

export const CAPTURE_VIEWPORT = { width: 1280, height: 720 };

export interface PageDef {
  name: string;
  path: string;
  desc: string;
  /** Skip (instead of fail) when the route/fixture is missing. */
  optional?: boolean;
  publicSelector?: string;
  /** Content that must be visible in the seeded demo before capture. */
  readySelector?: string;
}

export const MEMBERSHIP_TYPES_TABLE =
  '[search-name="Administer_Membership_Types"][display-name="Membership_Types_Table"] table';

export const MEMBERSHIP_TYPES: PageDef = {
  name: 'admin-membership-types',
  path: '/civicrm/admin/member/membershipType?reset=1',
  desc: 'Membership types (AdminUI SearchKit display)',
  readySelector: `${MEMBERSHIP_TYPES_TABLE} tr[data-entity-id] td[data-field-name]`,
};

export const ACCOUNT_MENU: PageDef = {
  name: 'account-menu',
  path: MEMBERSHIP_TYPES.path,
  desc: 'Personal account menu and appearance setting',
  readySelector: MEMBERSHIP_TYPES.readySelector,
};

// CiviCRM pages to screenshot — chosen to exercise the most CSS variables.
// {demoContact} is resolved at runtime to the seeded demo contact
// (external_identifier "berlinstreams-demo", see scripts/setup-fixtures.ts).
export const PAGES: PageDef[] = [
  {
    name: 'searchkit-table',
    path: '/civicrm/berlindistricts-searchkit',
    desc: 'Contact directory with FormBuilder filters and a SearchKit results table',
    readySelector: 'crm-search-display-table tr[data-entity-id] td[data-field-name]',
    optional: true,
  },
  {
    name: 'afform-demo',
    path: '/civicrm/berlindistricts-demo',
    desc: 'Afform fixture with common field types',
    readySelector: 'af-form .af-button.btn-primary',
    optional: true,
  },
  MEMBERSHIP_TYPES,
  ACCOUNT_MENU,
  {
    name: 'dashboard',
    path: '/civicrm/dashboard?reset=1',
    desc: 'Dashboard with dashlets',
    readySelector:
      '#civicrm-dashboard:has(.berlin-feed-card) .crm-activity-selector-dashlet tbody tr.crm-entity',
  },
  {
    name: 'contact',
    path: '/civicrm/contact/view?reset=1&cid={demoContact}',
    desc: 'Contact summary (seeded demo contact with activities/contributions)',
  },
  {
    name: 'search',
    path: '/civicrm/contact/search?reset=1&force=1',
    desc: 'Contact search with result table',
  },
  {
    name: 'contributions',
    path: '/civicrm/contribute/search?reset=1&force=1',
    desc: 'Contribution search with result table',
  },
  {
    name: 'memberships',
    path: '/civicrm/member/search?reset=1&force=1',
    desc: 'Membership search with result table (verein profile)',
    optional: true,
  },
  { name: 'admin', path: '/civicrm/admin?reset=1', desc: 'Admin panel with accordions' },
  {
    name: 'settings',
    path: '/civicrm/admin/setting/preferences/display?reset=1',
    desc: 'Display settings (theme selector)',
  },
  {
    name: 'new-contact',
    path: '/civicrm/contact/add?reset=1&ct=Individual',
    desc: 'New contact form',
  },
  {
    name: 'event-manage',
    path: '/civicrm/event/manage?reset=1',
    desc: 'Event listing with action menus',
  },
  // SearchKit / FormBuilder / Afform
  {
    name: 'searchkit-admin',
    path: '/civicrm/admin/search',
    desc: 'SearchKit admin listing (Angular)',
    readySelector:
      'crm-search-admin-search-listing tbody :is(tr[data-entity-id] td[data-field-name], p.alert-info)',
  },
  {
    name: 'searchkit-create',
    path: '/civicrm/admin/search#/create/Contact',
    desc: 'SearchKit builder (Angular)',
    readySelector: 'crm-search-admin-results-table thead th[ng-repeat] span.crm-draggable',
  },
  {
    name: 'formbuilder',
    path: '/civicrm/admin/afform',
    desc: 'FormBuilder listing (Angular)',
    readySelector:
      'af-admin-form-list crm-search-display-table tr[data-entity-id] td[data-field-name]',
  },
  // Component gallery
  {
    name: 'dresscode',
    path: '/civicrm/dresscode',
    desc: 'DressCode component gallery',
    optional: true,
  },
  // Public-facing pages (theme_frontend applies)
  {
    name: 'public-contribution',
    path: '/civicrm/contribute/transact?reset=1&id={demoContribution}',
    desc: 'Public contribution page',
    publicSelector: '.crm-contribution-main-form-block input[name^="price_"]',
    optional: true,
  },
  {
    name: 'public-event-info',
    path: '/civicrm/event/info?reset=1&id={demoEvent}',
    desc: 'Public event info',
    publicSelector: '.crm-event-info-form-block',
    optional: true,
  },
  {
    name: 'public-event-register',
    path: '/civicrm/event/register?reset=1&id={demoEvent}',
    desc: 'Public event registration',
    publicSelector: '.crm-event-register-form-block input[name="first_name"]',
    optional: true,
  },
];
