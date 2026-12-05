# Changelog

All notable changes to this extension are documented in this file. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0-alpha5] - 2026-12-05

### Changed

- Fresh installations select Mitte · Sage. The gallery groups palettes under Mitte, Prenzlauer Berg and Neukölln.
- The extension key is `berlindistricts`. Existing installations must [migrate their registration](docs/migration.md) before enabling the new package.
- Berlin Districts is available under AGPL-3.0-or-later.

- Renamed the extension to Berlin Districts. The nine choices use district and color names and retain their existing Riverlea IDs.
- Page titles reflect each theme family. SearchKit headings, Afform fields and public registration forms have distinct spacing for labels, values and actions.
- The sidebar uses the active stream palette, with aligned icons, a visible Home label and keyboard focus rings. Dark-mode switches distinguish the thumb in both states.
- Berlin Districts supports CiviCRM Standalone 6.20.x with PHP 8.3 or later. All nine streams include the desktop sidebar and mobile drawer in the Berlin Districts package. Existing Berlin Nav installations can [transfer their appearance settings](docs/migration.md). The Account menu groups the account and logout links. Signed-in users can save their light, dark or automatic mode across browsers.
- Berlin Districts requires AdminUI (`civicrm_admin_ui`). The visual catalog and accessibility suite cover its Membership Types screen in every stream and color mode.

### Fixed

- On CiviCRM 6.20, cancel and delete button checks use Riverlea's current colors. In Mitte · Red the cancel button text meets WCAG AA when hovered or focused in both color modes.
- Public contribution and event previews use anonymous sessions with working form fixtures. The visual catalog omits optional routes that return the Standalone dashboard.

## [0.1.0-alpha4] - 2026-11-24

### Changed

- Requires PHP 8.2 or later.

### Fixed

- Contrast, keyboard focus and icon gaps across all streams in light and dark mode: alerts,
  links in tinted boxes, table headers and row hover, checkboxes, placeholders, tabs, the alpha
  filter, cancel buttons, button borders in forced-colors mode and the menubar at phone width.

### Security

- The demo seed refuses HTTP execution, and the anonymous fixture grant is narrowed.

## [0.1.0-alpha3] - 2026-09-29

### Changed

- The extension is distributed under a proprietary licence instead of AGPL-3.0.

## [0.1.0-alpha2] - 2026-07-20

### Changed

- Internal maintenance; no change for sites.

## [0.1.0-alpha1] - 2026-07-20

### Added

- First alpha: Riverlea theme streams inspired by Berlin neighbourhoods: Neukölln
  (neo-brutalist), Prenzlauer Berg (glassmorphism) and Mitte (Swiss modern), each with variants
  and a dark mode.
- The menubar follows dark mode, and the streams style the vertical sidebar of the Berlin Nav
  extension.

[Unreleased]: https://github.com/civico-de/berlinstreams/compare/v0.1.0-alpha5...HEAD
[0.1.0-alpha5]: https://github.com/civico-de/berlinstreams/compare/v0.1.0-alpha4...v0.1.0-alpha5
[0.1.0-alpha4]: https://github.com/civico-de/berlinstreams/compare/v0.1.0-alpha3...v0.1.0-alpha4
[0.1.0-alpha3]: https://github.com/civico-de/berlinstreams/compare/v0.1.0-alpha2...v0.1.0-alpha3
[0.1.0-alpha2]: https://github.com/civico-de/berlinstreams/compare/v0.1.0-alpha1...v0.1.0-alpha2
[0.1.0-alpha1]: https://github.com/civico-de/berlinstreams/releases/tag/v0.1.0-alpha1
