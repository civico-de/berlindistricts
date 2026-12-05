# Berlin Districts architecture reference

Berlin Districts provides three Riverlea themes for CiviCRM Standalone 6.20.x. It uses the bundled AdminUI (`civicrm_admin_ui`) and Riverlea (`riverlea`) extensions. Berlin Districts supplies the sidebar, account menu and appearance setting.

## Quick Start

```bash
# 0. Install dependencies (Bun is the package manager & TS runtime)
bun install

# 1. Run all checks (no Docker needed; wants a civicrm-core checkout, see below)
npm run check

# 2. Start the CiviKitchen proxy and the Standalone 6.20.x dev stack
../../core/civikitchen/scaffold/ckup --wait --wait-timeout 900

# 3. Extract Riverlea base CSS (no Docker needed)
npm run extract:css

# 4. Install fixtures (demo Afform etc.), then extract HTML from ~25 CiviCRM pages
npm run fixtures
npm run extract

# 5. Generate standalone design pages
npm run design              # default: mitte-galerie
npm run design -- mitte     # or any other stream

# 6. Open the design pages through the dev stack
open http://berlindistricts.localhost/ext/berlindistricts/design/mitte-galerie/index.html
```

Tooling is TypeScript, executed directly with Bun (`bun <script>.ts`); Playwright specs run on the official Playwright runner. `npm run typecheck` runs `tsc --noEmit`.

## Architecture

### Activity feed with afreact

The optional afreact renderer can compile the feed’s existing AngularJS controller, data service and HTML template into a React custom element. The generated module and its source hashes ship under `js/afreact/`. The regular build checks those hashes. After editing a feed source, run the compiler from the Berlin Districts root with an afreact development checkout and its JavaScript dependencies installed:

```sh
node "$AFREACT/scripts/compile-component.mjs" js/afreact/berlin-feed.json
```

Set `AFREACT` to the path of that checkout. The installed extension uses the generated module with afreact’s React and the current user’s API permissions. The same source files supply the AngularJS feed.

### Riverlea Theming System

CiviCRM uses the **Riverlea** theme framework. Each "stream" is a CSS file that overrides Riverlea's CSS custom properties (variables; the current inventory is the committed snapshot `checks/snapshots/riverlea-vars.json`). The themes add CSS for components whose layout or behavior Riverlea does not expose through variables.

```
Riverlea Core (_variables.css)     → default variable values
  ↓ overridden by
Stream CSS (_main.css)             → stream-specific values
  ↓ overridden by
Riverlea Core (_dark.css)          → dark defaults
  ↓ overridden by
Stream Dark Mode (_dark.css)       → palette-specific dark values
```

Keep Riverlea defaults when they already give the intended result. Set a variable on the component when only that component needs it. See [upstream issues](upstream-issues.md) for selectors that require a workaround.

### File Structure

```
berlindistricts/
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
├── berlindistricts.php           # Extension entry point (font loading hook)
├── info.xml                    # CiviCRM extension metadata
└── .docker/docker-compose.yml  # CiviKitchen development stack
```

Berlin Districts is one CiviCRM extension. Each of its three themes has three color choices. Riverlea lists each combination as a stream, using a label such as `Mitte · Red`. The extension key `berlindistricts` and the following stream names identify existing installations and saved selections.

| Theme | Riverlea color and stream name |
| --- | --- |
| Mitte | Sage (`mitte-galerie`), Navy (`mitte`), Red (`mitte-bauhaus`) |
| Prenzlauer Berg | Emerald (`prenzlauerberg`), Violet (`prenzlauerberg-atelier`), Blue (`prenzlauerberg-nordic`) |
| Neukölln | Orange (`neukoelln`), Magenta (`neukoelln-club`), Lime (`neukoelln-digital`) |

Edit `scripts/lib/stream-definitions.ts` and run `npm run build` to regenerate `streams/` and `managed/`. Each theme base owns its typography, layout, and effects. Each palette supplies light and dark colors.

## Development Workflow

### 1. Design a new stream

```bash
# Check which variables Riverlea has and what your stream covers
bun scripts/dump-all-variables.ts neukoelln

# Audit all streams for redundant CSS and critical variables in the light and dark cascades
npm run check:custom-css
npm run check:coverage
```

### 2. Extract CiviCRM HTML for design reference

Requires the dev stack at `http://berlindistricts.localhost` (see “Docker Setup”).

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
npm run design              # generates design/mitte-galerie/
npm run design -- mitte     # generates design/mitte/

# The dev stack serves the generated HTML, CSS and fonts.
open http://berlindistricts.localhost/ext/berlindistricts/design/mitte-galerie/index.html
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

# Set the active backend stream
../../core/civikitchen/scaffold/ckx cv ev 'Civi::settings()->set("theme_backend", "neukoelln");'
open 'http://berlindistricts.localhost/civicrm/dashboard?reset=1'
```

### 5. Run checks & tests

```bash
npm run check               # All static checks (see "Checks" below)
npm run test:a11y           # axe on the static mockups
playwright test tests/accessibility-live.spec.ts   # axe, keyboard focus, icon-only contrast, phone-width menubar, forced-colors buttons, checked checkboxes, active tab counts (axe skips them as too short), placeholders and the datepicker on the live instance (needs Docker)
npm run test:visual         # Screenshot all streams (needs Docker)
```

## Generating screenshots

From the repository root, install the development dependencies and browser.

```sh
bun install --frozen-lockfile
bun playwright install chromium
```

### Local fixture previews

To compare the district styles without starting CiviCRM, render the local membership types fixture. Set `RIVERLEA_SRC` to the `ext/riverlea` directory of a CiviCRM 6.20 checkout, or run `bun run sync:riverlea` against the local demo. The first command below updates the thumbnails in `docs/images/`. The second creates a separate dark preview of Mitte · Sage.

```sh
bun run screenshots:gallery
bun run screenshots:gallery --palette mitte-galerie --mode dark --output screenshots/previews
```

### English handbook gallery

Start the CiviKitchen proxy and make the development stack’s Docker images available locally. Install `cwebp` from libwebp for the export and use Git LFS for the resulting WebP files.

```sh
bun run screenshots:english /tmp/berlin-districts-english
bun run screenshots:handbook /tmp/berlin-districts-english
```

Choose a new directory for the first command. It starts a separate English demo, seeds synthetic records, captures the palette and mode combinations, then removes the temporary stack. The second command reads the capture manifest and generates full-resolution lossless images and Markdown in the [handbook gallery](handbook/gallery/index.md). The README and handbook compare the directory, contact summary, dashboard and FormBuilder contact form across all three themes. Staff captures use the desktop viewport so the fixed sidebar appears alongside the visible content. Public forms retain their full page height.

### Local development catalog

Use a dedicated demo since the capture suite switches its active theme.

```sh
bun run fixtures
bun run screenshots
bun run screenshots:index
```

Open `screenshots/index.html` to browse the local captures. The demo dates are relative to the day of capture. The catalog stays in the ignored `screenshots/` directory.

## Checks

`npm run check` runs all static checks (`checks/run.ts`); findings have
severities **error** (breaks `check`, exit 1), **warn** and **info**.
`--json` gives machine-readable output for CI. Individual checks:

| Check | What it finds |
|-------|---------------|
| `check:consistency` | definitions ↔ streams/ ↔ managed/ ↔ `$fontMap` in berlindistricts.php out of sync |
| `check:coverage` | reports explicit and inherited Core values in both modes, checks critical variables and font files |
| `check:references` | reports missing required variables and flags component references whose inheritance depends on the DOM or a conditional rule |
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
| `bun run screenshots:english <new-directory>` | Capture the full English catalog on a fresh synthetic demo | Yes |
| `bun run screenshots:handbook <capture-directory>` | Build the public handbook gallery from the verified English capture | No |
| `npm run extract:css` | Extract Riverlea core CSS + variable map | No |
| `npm run extract` | Extract HTML from ~25 CiviCRM pages (incl. public/anonymous) | Yes |
| `npm run design` | Generate standalone design pages | No* |
| `npm run design -- [stream]` | Design pages for specific stream | No* |
| `npm run preview` | Start HTTP server for preview system | No |
| `npm run test:a11y` | axe accessibility tests on mockups | No |
| `npm run test:visual` | Visual regression screenshots (incl. SearchKit, FormBuilder, Afform, DressCode, public pages) | Yes |

*Generating design pages uses the extracted HTML. Viewing them also requires the running CiviCRM instance for its stylesheets and fonts.

## Docker Setup

`.docker/docker-compose.yml` mounts this repository. It enables Riverlea, AdminUI and Berlin Districts on CiviCRM Standalone 6.20.x. From the extension root, start the stack with CiviKitchen’s `scaffold/ckup`. The command also starts the shared proxy.

```bash
../../core/civikitchen/scaffold/ckup --wait --wait-timeout 900
open http://berlindistricts.localhost/civicrm/login
bun run fixtures
```

The development login is `admin`/`admin`. The `dev` profile defines no seed records. `npm run fixtures` layers the theme-specific fixtures on top (idempotent):
demo Afform, contribution page + price set, public event, profile exposure
+ anonymous permissions, ~24 sample contacts with contributions, an
enriched demo contact (external_identifier `berlinstreams-demo` — the
visual spec resolves it for the contact-summary page), and a SearchKit
saved search + table display + Afform route at
`/civicrm/berlindistricts-searchkit`.

`cv` inside the container runs as www-data automatically. All scripts and
specs talk to the instance via `scripts/lib/civi.ts` — overridable with
`BASE_URL`, `CK_COMPOSE_PROJECT`, `CIVI_ADMIN_USER`/`CIVI_ADMIN_PASS`.
Berlin Districts places the backend menu in a collapsible left sidebar from 768 px. Smaller
screens use the mobile drawer. The Account menu groups My Account, Log out and the System, Light and Dark
appearance options. The choice follows the account across browsers. System follows
the device color scheme. The sidebar width preference stays in the browser. Run `bun run test:sidebar`
against this stack to check keyboard order, short windows, the mobile drawer,
and the controls when the browser stops accepting preferences.
DressCode (component gallery, optional) is not in the standard extension
feed; install with:
`cv ext:download 'dresscode@https://lab.civicrm.org/extensions/dresscode/-/archive/main/dresscode-main.zip'`

### Comparing the themes with afreact

To try the React renderer on the same fixtures, build a neighboring afreact checkout with `bun install --frozen-lockfile` and `bun run build` in that checkout. If it lives elsewhere, set `AFREACT_DIR` to its absolute path. From the Berlin Districts root, start the comparison site:

```bash
COMPOSE_PROJECT_NAME=berlindistricts-afreact \
  COMPOSE_FILE="$PWD/.docker/docker-compose.yml:$PWD/.docker/compose.preview.yml:$PWD/.docker/compose.afreact.yml" \
  ../../core/civikitchen/scaffold/ckup --wait --wait-timeout 900
```

Open [the contact directory](http://berlindistricts-afreact.localhost/civicrm/berlindistricts-searchkit) or [the contact form](http://berlindistricts-afreact.localhost/civicrm/berlindistricts-demo) and sign in with `admin` / `admin`. The comparison profile enables afreact’s automatic rendering of supported forms and both editors. Choose a palette in **Theme Settings** and use **Account → Color mode** to compare light and dark. The regular preview has its own database and theme selection.

Run `bun run screenshots:afreact` to refresh the [local comparison gallery](http://berlindistricts-afreact.localhost/ext/berlindistricts/design/afreact-comparison/). It shows the contact form and directory filters in each theme’s default palette, in light and dark mode. The same command checks both screens, SearchKit and FormBuilder at desktop and phone widths.

To stop the comparison site and keep its data, run `docker compose -p berlindistricts-afreact -f .docker/docker-compose.yml stop`.

## Upstream issues

The [upstream issue notes](upstream-issues.md) describe Riverlea and CiviCRM core behavior that the themes work around.

## Stream CSS Variables

The palettes inherit their starting values from Riverlea. These are the most frequently customized categories.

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

Fonts are loaded via the `hook_civicrm_coreResourceList` hook in `berlindistricts.php`.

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
| Link focus outline | Riverlea uses `-webkit-focus-ring-color` (blue) | Override `.crm-container a:focus { outline: none }` |
| CiviCRM menubar | No Riverlea variables for menubar | Style `#civicrm-menu-nav` directly |

### Key Gotchas

- **`--crm-tab-bg-active`**: Used for BOTH tab header AND tab panel content. Set to white, use Custom CSS for orange tab header.
- **`--crm-tab-color`**: Applies to ALL tabs globally. Don't set to white unless all tab bars are dark.
- **`a.button` elements**: Riverlea's button selector doesn't include `a.button`. Add it explicitly.
- **Button margin**: Hard shadows need `margin-right: 6px; margin-bottom: 6px` to prevent overlap.

### CiviCRM Version Differences

The Riverlea variable set changes between CiviCRM versions. The committed
snapshot `checks/snapshots/riverlea-vars.json` records the version it was
captured from; `npm run check:drift` reports the difference to the local
Riverlea source.
