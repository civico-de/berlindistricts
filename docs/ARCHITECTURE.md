# Berlin Streams architecture reference

Custom CiviCRM themes (Riverlea "streams") inspired by Berlin districts.

## Quick Start

```bash
# 0. Install dependencies (Bun is the package manager & TS runtime)
bun install

# 1. Run all checks (no Docker needed; wants a civicrm-core checkout, see below)
npm run check

# 2. Start Docker (civikitchen standalone, CiviCRM on localhost:8080)
docker compose -p berlinstreams up -d

# 3. Extract Riverlea base CSS (no Docker needed)
npm run extract:css

# 4. Install fixtures (demo Afform etc.), then extract HTML from ~25 CiviCRM pages
npm run fixtures
npm run extract

# 5. Generate standalone design pages
npm run design              # default: neukoelln
npm run design -- mitte     # or any other stream

# 6. Start local server + open design pages
python3 -m http.server 8789
# Open: http://localhost:8789/design/neukoelln/index.html
```

Tooling is TypeScript, executed directly with Bun (`bun <script>.ts`); Playwright specs run on the official Playwright runner. `npm run typecheck` runs `tsc --noEmit`.

## Architecture

### Riverlea Theming System

CiviCRM uses the **Riverlea** theme framework. Each "stream" is a CSS file that overrides Riverlea's CSS custom properties (variables; the current inventory is the committed snapshot `checks/snapshots/riverlea-vars.json`). No custom CSS needed — variables control everything.

```
Riverlea Core (_variables.css)     → default variable values
  ↓ overridden by
Stream CSS (_main.css)             → stream-specific values
  ↓ overridden by
Stream Dark Mode (_dark.css)       → color overrides for dark mode
```

**Key insight:** Define ALL variables. Do NOT write custom CSS with `!important` — the exceptions are the documented upstream workarounds (see `docs/upstream-issues.md`).

### File Structure

```
berlinstreams/
├── streams/                    # CiviCRM stream themes (mostly GENERATED, see below)
│   ├── neukoelln/              # Each stream has:
│   │   ├── _main.css           #   CSS variables + custom CSS (light mode)
│   │   ├── _dark.css           #   color overrides (dark mode)
│   │   ├── fonts.css           #   @font-face declarations
│   │   └── fonts/              #   .woff2 font files
│   ├── neukoelln-club/
│   ├── ...
│   └── mitte-galerie/
├── managed/                    # CiviCRM managed entities (GENERATED stream registration)
├── scripts/
│   ├── lib/stream-definitions.ts  # ★ SOURCE OF TRUTH: theme bases + palettes
│   ├── lib/generate-css.ts        # pure CSS/managed-record templates
│   ├── build.ts                   # writes streams/ + managed/ + fontmap, validates CSS
│   ├── setup-fixtures.ts          # installs demo Afform etc. in Docker
│   ├── extract-html.ts            # extracts ~25 CiviCRM pages (incl. public, anonymous)
│   └── generate-design-pages.js   # design pages (older ESM tool)
├── checks/                     # Static checks (npm run check), see "Checks" below
│   ├── run.ts                  #   runner (--only <name>, --json, exit 1 on errors)
│   ├── consistency.ts / coverage.ts / references.ts
│   ├── contrast.ts / custom-css.ts / drift.ts
│   ├── lib/                    #   shared: paths, css-vars, color math, report model
│   └── snapshots/riverlea-vars.json  # committed upstream variable inventory
├── mockups/                    # Design mockups (pure HTML, no CiviCRM)
├── tests/                      # Playwright: visual-regression, accessibility (mockups + live)
├── extracted/                  # (gitignored) Extracted CSS + HTML
├── design/                     # (gitignored) Standalone design pages
├── preview/                    # Preview system (iframe-based)
├── screenshots/                # Visual regression screenshots
├── berlinstreams.php           # Extension entry point (font loading hook)
├── info.xml                    # CiviCRM extension metadata
└── docker-compose.yml          # Simple Docker setup
```

**Everything in `streams/` and `managed/` is generated** from `scripts/lib/stream-definitions.ts` — edit the definitions, then `npm run build`. The former hand-maintained originals (neukoelln, prenzlauerberg) are fully folded into the definitions: family-wide design decisions live in the base's `extraVars`/`customCSS` (all variants of a base inherit them), original-specific fine-tuning in the variant's `extraVars`, and per-variant colors in the palettes (including optional slots like `gray500`, `greenLight`, `darkest`, `menubarAccent`). Redundant copies of Riverlea core defaults were dropped; the fold-in was verified declaration-by-declaration over the resolved cascade.

## Development Workflow

### 1. Design a new stream

```bash
# Check which variables Riverlea has and what your stream covers
bun scripts/dump-all-variables.ts neukoelln

# Audit all streams for redundant !important overrides / missing coverage
npm run check:custom-css
npm run check:coverage
```

### 2. Extract CiviCRM HTML for design reference

Requires the Docker instance (see "Docker Setup") on port 8080.

```bash
# Install fixtures once (Afform demo, contribution page + price set,
# event, profile exposure + anonymous permissions), then extract
npm run fixtures
npm run extract

# ~25 pages: dashboard, contact, searches, admin, forms, reports,
# api-explorer, SearchKit admin+builder, FormBuilder, Afform fixture,
# DressCode gallery, and public pages (contribution, event info/register,
# profile, Afform) captured in an ANONYMOUS browser context
```

### 3. Generate design pages

Creates standalone HTML files with real CiviCRM markup + your stream CSS. Open in browser for visual design work.

```bash
npm run design              # generates design/neukoelln/
npm run design -- mitte     # generates design/mitte/

# Serve locally (CSS loads from Docker on :8080)
python3 -m http.server 8789
open http://localhost:8789/design/neukoelln/index.html
```

Each design page has:
- Real CiviCRM HTML (from Docker extraction)
- All Riverlea core CSS (loaded from Docker)
- Your stream CSS (injected inline)
- Toolbar with page picker + dark mode toggle
- Works with browser DevTools for live CSS variable editing

### 4. Live testing in Docker

The repo is bind-mounted into the container — no sync step, changes are
live after a flush. Use `npm run flush` (NOT plain `cv flush`): it also
bumps the streams' modified_date, without which the asset URLs stay stable
and BROWSERS keep serving the old CSS from HTTP cache
(docs/upstream-issues.md #9):

```bash
npm run flush

# Set the active theme
docker compose -p berlinstreams exec -T app bash -c \
  "cd /var/www/html && cv ev 'Civi::settings()->set(\"theme_backend\", \"neukoelln\");'"

# Browse: http://localhost:8080/civicrm/dashboard?reset=1 (admin/admin)
# Port taken? BERLINSTREAMS_PORT=8097 for compose and the test scripts
```

### 5. Run checks & tests

```bash
npm run check               # All static checks (see "Checks" below)
npm run test:a11y           # axe on the static mockups
playwright test tests/accessibility-live.spec.ts   # axe, keyboard focus, icon-only contrast, phone-width menubar, forced-colors buttons, checked checkboxes, active tab counts (axe skips them as too short), placeholders and the datepicker on the live instance (needs Docker)
npm run test:visual         # Screenshot all streams (needs Docker)
```

## Checks

`npm run check` runs all static checks (`checks/run.ts`); findings have
severities **error** (breaks `check`, exit 1), **warn** and **info**.
`--json` gives machine-readable output for CI. Individual checks:

| Check | What it finds |
|-------|---------------|
| `check:consistency` | definitions ↔ streams/ ↔ managed/ ↔ `$fontMap` in berlinstreams.php out of sync |
| `check:coverage` | too few Riverlea variables overridden (benchmark: core + Walbrook), missing critical/dark vars, missing font files |
| `check:references` | `var(--crm-…)` referenced but defined neither in stream nor upstream (typos, removed vars) |
| `check:contrast` | WCAG 2.1 contrast of declared token pairs (text/page, buttons, status colors, focus) per stream × light/dark, computed over the effective cascade incl. Riverlea core; a pair that does not resolve to a colour in a stream and mode is an error |
| `check:custom-css` | custom CSS after `:root` without an explaining comment; declarations Riverlea drives through a variable on the same selector (unless the group comment names that variable) |
| `check:stylelint` | standard CSS validation via stylelint (syntax, unknown properties/values, duplicates); rules in `.stylelintrc.json` — stylistic rules are off, only error-finders on |
| `check:drift` | upstream variable inventory changed vs. committed snapshot; **error** if a removed variable is still used by our streams |

Drift workflow after a CiviCRM upgrade: run `npm run check:drift`, review
findings, then `npm run check:drift:update` and commit the snapshot.

The checks locate the Riverlea source via `RIVERLEA_SRC` env var, falling
back to the checkouts listed in `checks/lib/paths.ts`.

## npm Scripts Reference

| Script | Description | Needs Docker? |
|--------|-------------|:---:|
| `npm run check` | All static checks (add `-- --json` for CI) | No |
| `npm run check:<name>` | Single check (see table above) | No |
| `npm run check:drift:update` | Refresh the upstream variable snapshot | No |
| `npm run build` (alias `generate`) | Regenerate streams/, managed/ and streams/fontmap.php from definitions, then validate all CSS with Lightning CSS against browser targets | No |
| `npm run typecheck` | TypeScript `tsc --noEmit` | No |
| `npm run test:unit` | Unit tests of the checks (`node:test`, run by `bun test`) with coverage | No |
| `npm run fixtures` | Theme fixtures: Afform, contribution page, event, sample data, SearchKit demo | Yes |
| `npm run screenshots:index` | Regenerate screenshots/index.html from existing screenshots | No |
| `npm run extract:css` | Extract Riverlea core CSS + variable map | No |
| `npm run extract` | Extract HTML from ~25 CiviCRM pages (incl. public/anonymous) | Yes |
| `npm run design` | Generate standalone design pages | No* |
| `npm run design -- [stream]` | Design pages for specific stream | No* |
| `npm run preview` | Start HTTP server for preview system | No |
| `npm run test:a11y` | axe accessibility tests on mockups | No |
| `npm run test:visual` | Visual regression screenshots (incl. SearchKit, FormBuilder, Afform, DressCode, public pages) | Yes |

*Design pages need Docker running to load CSS/fonts from localhost:8080

## Docker Setup

`docker-compose.yml` runs a **civikitchen standalone** instance
(`ghcr.io/civico-de/civikitchen:standalone`) on port 8080 with the repo
bind-mounted as extension, riverlea + berlinstreams enabled and the
civikitchen **`common,dach` profiles** applied in order on first boot
(Musterverein e.V. with members, memberships, contributions, SEPA, plus
donors, events and CiviMail/Mosaico with newsletter demo data — realistic
data for screenshots). Login: `admin`/`admin` at `/civicrm/login`.

```bash
docker compose -p berlinstreams up -d      # boot (first install + profiles, a few minutes)
npm run fixtures                           # theme fixtures on top, see below
docker compose -p berlinstreams down -v    # full reset (provisioning reruns on next boot)
```

`npm run fixtures` layers the theme-specific fixtures on top (idempotent):
demo Afform, contribution page + price set, public event, profile exposure
+ anonymous permissions, ~24 sample contacts with contributions, an
enriched demo contact (external_identifier `berlinstreams-demo` — the
visual spec resolves it for the contact-summary page), and a SearchKit
saved search + table display + Afform route at
`/civicrm/berlinstreams-searchkit`.

`cv` inside the container runs as www-data automatically. All scripts and
specs talk to the instance via `scripts/lib/civi.ts` — overridable with
`BASE_URL`, `CK_COMPOSE_PROJECT`, `CIVI_ADMIN_USER`/`CIVI_ADMIN_PASS`.
Sibling experiment: `../berlinnav` (berlinnav, vertical sidebar navigation extension)
syncs into this instance via its `scripts/dev-sync.sh` (no bind mount —
recreating the app container would re-run provisioning).
DressCode (component gallery, optional) is not in the standard extension
feed; install with:
`cv ext:download 'dresscode@https://lab.civicrm.org/extensions/dresscode/-/archive/main/dresscode-main.zip'`

## Upstream-Befunde

Beim Theming/Testen gefundene Riverlea-/Core-Probleme (mit lokalen
Workarounds) sind in **[docs/upstream-issues.md](docs/upstream-issues.md)**
dokumentiert. Neue Funde dort ergänzen; nach Upstream-Fix den Workaround
zurückbauen und den Eintrag als erledigt markieren.

## Stream CSS Variables

Each stream defines all Riverlea CSS variables. Key categories:

| Category | Examples |
|----------|---------|
| Colors | `--crm-primary-color`, `--crm-text-color`, `--crm-c-gray-*` |
| Layout | `--crm-l-radius`, `--crm-padding-*`, `--crm-btn-height` |
| Borders | `--crm-border`, `--crm-table-*-border` |
| Typography | `--crm-font`, `--crm-heading-*` |
| Shadows | `--crm-shadow-block`, `--crm-shadow-popup` |
| Buttons | `--crm-btn-*` (radius, transform, etc.) |
| Tabs | `--crm-tab-*`, `--crm-contact-tab-*` |
| Tables | `--crm-table-header-*`, `--crm-table-row-*` |
| Forms | `--crm-input-*`, `--crm-form-*` |

Full variable reference: `checks/snapshots/riverlea-vars.json` (committed) or `extracted/css/riverlea-variable-map.json` (after `npm run extract:css`)

## Fonts

Streams use local woff2 files (not CDN). Font files from [fontsource](https://fontsource.org/):

```bash
# Download font for a new stream
curl -sL -o fonts/my-font-latin-400-normal.woff2 \
  "https://cdn.jsdelivr.net/fontsource/fonts/my-font@latest/latin-400-normal.woff2"
```

The `fonts.css` uses `@font-face` with `local()` fallbacks (same pattern as Riverlea core `_fonts.css`).

Fonts are loaded via the `hook_civicrm_coreResourceList` hook in `berlinstreams.php`.

## Lessons Learned (Neukölln Theme)

### Variables that DON'T work (need Custom CSS)

| What | Why | Workaround |
|------|-----|------------|
| Button box-shadow / font-weight / font | No consumed Riverlea variables (docs/upstream-issues.md #1) | Override with `!important` on matching selectors |
| Label text-transform | No variable exists | Custom CSS on `.crm-container label` |
| Active tab bg color | `--crm-tab-bg-active` also applies to tab PANEL content | Custom CSS on `.ui-tabs-nav li.ui-tabs-active` |
| Active tab text color | No variable exists | Custom CSS on `.ui-tabs-active a` |
| Button hover effect (transform/shift) | No hover variable exists | Custom CSS on the `:hover` button selectors |
| Tabular numerals | No `font-variant-numeric` variable | Custom CSS |
| Tab/link focus ring | Drupal Claro uses green `--color-focus` via `box-shadow` | Override `.page-wrapper .crm-container *:focus { box-shadow: none }` |
| Link focus outline | Riverlea uses `-webkit-focus-ring-color` (blue) | Override `.crm-container a:focus { outline: none }` |
| CiviCRM menubar | No Riverlea variables for menubar | Style `#civicrm-menu-nav` directly |

### Key Gotchas

- **`--crm-tab-bg-active`**: Used for BOTH tab header AND tab panel content. Set to white, use Custom CSS for orange tab header.
- **`--crm-tab-color`**: Applies to ALL tabs globally. Don't set to white unless all tab bars are dark.
- **Drupal Claro CSS loads AFTER stream CSS**: `:root` variable overrides don't work for Claro vars. Must override properties directly.
- **`a.button` elements**: Riverlea's button selector doesn't include `a.button`. Add it explicitly.
- **Button margin**: Hard shadows need `margin-right: 6px; margin-bottom: 6px` to prevent overlap.

### CiviCRM Version Differences

The Riverlea variable set changes between CiviCRM versions. The committed
snapshot `checks/snapshots/riverlea-vars.json` records the version it was
captured from; `npm run check:drift` reports the difference to the local
Riverlea source.
