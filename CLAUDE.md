# Berlin Streams — CiviCRM Theme Development

Custom CiviCRM themes (Riverlea "streams") inspired by Berlin districts.

## Quick Start

```bash
# 1. Start Docker (CiviCRM on localhost:8080)
#    Container "civicrm-buildkit" must be running

# 2. Extract Riverlea base CSS (no Docker needed)
npm run extract:css

# 3. Extract HTML from 15 CiviCRM pages (needs Docker)
npm run extract

# 4. Generate standalone design pages
npm run design              # default: neukoelln
npm run design -- mitte     # or any other stream

# 5. Start local server + open design pages
python3 -m http.server 8789
# Open: http://localhost:8789/design/neukoelln/index.html
```

## Architecture

### Riverlea Theming System

CiviCRM uses the **Riverlea** theme framework. Each "stream" is a CSS file that overrides **438 CSS custom properties** (variables). No custom CSS needed — variables control everything.

```
Riverlea Core (_variables.css)     → 438 default variable values
  ↓ overridden by
Stream CSS (_main.css)             → 438 stream-specific values
  ↓ overridden by
Stream Dark Mode (_dark.css)       → ~20 color overrides for dark mode
```

**Key insight:** Define ALL 438 variables. Do NOT write custom CSS with `!important`. The Prenzlauer Berg stream proves this works — 271 lines, 0 `!important`, completely different visual design.

### File Structure

```
berlinstreams/
├── streams/                    # CiviCRM stream themes
│   ├── neukoelln/              # Each stream has:
│   │   ├── _main.css           #   438 CSS variables (light mode)
│   │   ├── _dark.css           #   ~20 color overrides (dark mode)
│   │   ├── fonts.css           #   @font-face declarations
│   │   └── fonts/              #   .woff2 font files
│   ├── neukoelln-club/
│   ├── neukoelln-digital/
│   ├── prenzlauerberg/
│   ├── ...
│   └── mitte-galerie/
├── managed/                    # CiviCRM managed entities (stream registration)
├── mockups/                    # Design mockups (pure HTML, no CiviCRM)
│   ├── districts/              #   10 split design variants (3 sub-variants each)
│   ├── codex/                  #   10+5 district theme mockups (2026 designs)
│   └── *.html                  #   Original combined mockup files
├── scripts/                    # Build & development tools
├── tests/                      # Playwright tests
├── extracted/                  # (gitignored) Extracted CSS + HTML
│   ├── css/                    #   Riverlea core CSS + variable map
│   └── html/                   #   15 CiviCRM page snapshots
├── design/                     # (gitignored) Standalone design pages
│   └── neukoelln/              #   15 pages with stream CSS applied
├── preview/                    # Preview system (iframe-based)
├── screenshots/                # Visual regression screenshots
├── berlinstreams.php           # Extension entry point (font loading hook)
├── info.xml                    # CiviCRM extension metadata
└── docker-compose.yml          # Simple Docker setup
```

## Development Workflow

### 1. Design a new stream

```bash
# Check which variables Riverlea has and what your stream covers
node scripts/dump-all-variables.js neukoelln

# Audit an existing stream for redundant !important overrides
npm run audit
npm run audit -- streams/prenzlauerberg/_main.css
```

### 2. Extract CiviCRM HTML for design reference

Requires Docker container `civicrm-buildkit` running on port 8080.

```bash
# Extract 15 CiviCRM pages as HTML snapshots
npm run extract

# Pages extracted: dashboard, contact, search, contributions, admin,
# settings, new-contact, event-search, event-manage, membership,
# cases, mailing, reports, api-explorer, profiles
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

### 4. Deploy to Docker for live testing

```bash
# Sync stream files to the Docker mount
rsync -av streams/neukoelln/ \
  /Users/user/code/civi/civikitchen/extensions/berlinstreams/streams/neukoelln/

# Flush CiviCRM cache
docker exec civicrm-buildkit bash -c \
  "cd /home/buildkit/buildkit/build/site/web && cv flush"

# Set the active theme
docker exec civicrm-buildkit bash -c \
  "cd /home/buildkit/buildkit/build/site/web && \
   cv ev 'Civi::settings()->set(\"theme_backend\", \"neukoelln\");'"

# Browse: http://localhost:8080/civicrm/dashboard?reset=1
```

### 5. Run tests

```bash
npm run lint                # Validate stream CSS variables
npm run test:a11y           # Accessibility tests on mockups
npm run test:visual         # Screenshot all streams (needs Docker)
```

## npm Scripts Reference

| Script | Description | Needs Docker? |
|--------|-------------|:---:|
| `npm run extract:css` | Extract Riverlea core CSS + variable map | No |
| `npm run extract` | Extract HTML from 15 CiviCRM pages | Yes |
| `npm run design` | Generate standalone design pages | No* |
| `npm run design -- [stream]` | Design pages for specific stream | No* |
| `npm run audit` | Audit stream CSS for redundant overrides | No |
| `npm run lint` | Validate stream variable coverage | No |
| `npm run generate` | Regenerate stream CSS from definitions | No |
| `npm run preview` | Start HTTP server for preview system | No |
| `npm run test:a11y` | Accessibility tests on mockups | No |
| `npm run test:visual` | Visual regression screenshots | Yes |

*Design pages need Docker running to load CSS/fonts from localhost:8080

## Docker Setup

The extension is volume-mounted from `civikitchen/extensions/berlinstreams/`. Changes to files in this mount are visible immediately after `cv flush`.

```bash
# Check Docker is running
docker ps | grep civicrm-buildkit

# Container path for the extension
/home/buildkit/extensions-mount/berlinstreams/  # symlinked to ext/

# Flush cache after CSS changes
docker exec civicrm-buildkit bash -c \
  "cd /home/buildkit/buildkit/build/site/web && cv flush"
```

Alternative simple setup (untested):
```bash
docker compose up -d   # uses docker-compose.yml with ghcr.io/jfilter/civicrm-eu-ngo
```

## Stream CSS Variables

Each stream defines all 438 Riverlea CSS variables. Key categories:

| Category | Count | Examples |
|----------|:-----:|---------|
| Colors | 166 | `--crm-primary-color`, `--crm-text-color`, `--crm-c-gray-*` |
| Layout | 113 | `--crm-l-radius`, `--crm-padding-*`, `--crm-btn-height` |
| Borders | 34 | `--crm-border`, `--crm-table-*-border` |
| Typography | 16 | `--crm-font`, `--crm-heading-*` |
| Shadows | 15 | `--crm-shadow-block`, `--crm-shadow-popup` |
| Buttons | 4+20 | `--crm-btn-*` (weight, radius, transform, etc.) |
| Tabs | 8+16 | `--crm-tab-*`, `--crm-contact-tab-*` |
| Tables | 20 | `--crm-table-header-*`, `--crm-table-row-*` |
| Forms | 30+ | `--crm-input-*`, `--crm-form-*` |

Full variable reference: `extracted/css/riverlea-variable-map.json`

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
| Button box-shadow | `--crm-btn-box-shadow` defined but never used in `_buttons.css` | Override with `!important` on matching selectors |
| Button font-weight/font | `--crm-btn-weight`/`--crm-btn-font` defined but never used | Same selector override |
| Label text-transform | No variable exists | Custom CSS on `.crm-container label` |
| Active tab bg color | `--crm-tab-bg-active` also applies to tab PANEL content | Custom CSS on `.ui-tabs-nav li.ui-tabs-active` |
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

| Version | Riverlea Variables | Notes |
|---------|-------------------|-------|
| 6.7.1 | 427 | Old Docker |
| 6.12.1 | 437 | Current Docker |
| 6.14-alpha | 438 | Local dev branch |
| GitLab master | 421 | Official repo |

All versions have the same button variable bug (defined but unused).
