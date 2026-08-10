# Upstream-Befunde — Issue-Kandidaten für Riverlea / CiviCRM Core

Beim Theming und Testen der Berlin Streams gefundene Upstream-Probleme.
Jeder Eintrag hat lokal einen Workaround; Ziel ist, sie zu melden (Riverlea:
https://lab.civicrm.org/extensions/riverlea / Core: lab.civicrm.org/dev/core)
und die Workarounds nach dem Fix zurückzubauen.

Gefunden auf: CiviCRM 6.16.0 / Riverlea 6.16.0 (civikitchen-standalone).

| # | Status | Komponente | Kurz |
|---|--------|-----------|------|
| 1 | offen | Riverlea `_buttons.css` | Keine Variablen für Button-Schatten/-Gewicht/-Font |
| 2 | offen | Riverlea | Menubar ohne Variablen |
| 3 | offen | Riverlea `_dark.css` | Alert-Textfarben-Aliase kaputt (inkl. Copy-Paste-Bug) |
| 4 | offen | Core `Blog.tpl` | Inline-`<style>` mit hartkodiertem Grau |
| 5 | offen | Core Dashboard | `nested-interactive` im News-Dashlet-Markup |
| 6 | offen | Riverlea `_tabs.css` | Active-Tab-Textfarbe für Themes kaum überschreibbar |
| 7 | offen | Core Kontaktformular | 2 Icon-Links ohne zugänglichen Namen (axe link-name) |
| 8 | offen | standaloneusers `standalone.css` | Breadcrumb-Separator klebt am Folge-Crumb |
| 9 | offen | Riverlea `StyleLoader` | Asset-Cache-Buster ignoriert Datei-mtimes |
| 10 | offen | Riverlea `GetWithFileContent` | `where`-Klausel wird still ignoriert |

## 1. Riverlea: keine Variablen für Button-Schatten/-Gewicht/-Font

Bis 6.14 definierte `_variables.css` `--crm-btn-box-shadow`,
`--crm-btn-weight`, `--crm-btn-font`, aber `_buttons.css` benutzte sie nie
(hardcodet u.a. `box-shadow: none`). In 6.16 wurden die toten Variablen
entfernt statt angebunden — Themes können Button-Schatten/-Gewicht/-Font
damit weiterhin nur per `!important`-Override stylen.

**Vorschlag upstream:** Variablen (wieder) einführen und in `_buttons.css`
konsumieren.
**Workaround:** Button-Block in `customCSS` beider Basen
(`scripts/lib/stream-definitions.ts`), `!important` auf `box-shadow`;
`--crm-btn-font` definieren wir selbst weiter (self-contained).

## 2. Riverlea: Menubar hat keine Variablen

`#civicrm-menu-nav` / `#civicrm-menu` sind nicht variablengeführt — Farben,
Hover, Dropdowns müssen Themes direkt stylen.

**Workaround:** Menubar-Blöcke in `customCSS` beider Basen.

## 3. Riverlea `core/css/_dark.css`: Alert-Text-Aliase kaputt

Zwei Probleme:
- `--crm-alert-info-text-color: var(--crm-success-text-color)` —
  offensichtlicher Copy-Paste-Bug (info ← success).
- Die Dark-Aliase koppeln Alert-*Text*farben an Variablen, die im Dark-Mode
  auf helle Tints/Pastelle zeigen, während die Alert-*Hintergründe* ebenfalls
  pastellig werden → z.B. Warning-Alert `#fff3e0` auf `#ffb74d` = **1,2:1**.

**Workaround:** Dark-Template setzt alle vier `--crm-alert-*-text-color`
explizit auf die dunkle Ink (`scripts/lib/generate-css.ts`, Dark-Sektion).

## 4. Core `templates/CRM/Dashlet/Page/Blog.tpl`: Inline-Style mit hartkodiertem Grau

Das Template injiziert einen `<style>`-Block mit
`#civicrm-news-feed .crm-news-feed-item-preview { color: #8d8d8d; }`.
Folgen: (a) unlesbar auf dunklen/getönten Akkordeon-Headern (bis 1,7:1 auf
violettem Header), (b) als ID-Selektor + nach dem Theme geladen überstimmt
er jede klassenbasierte Theme-Regel. Sollte `--crm-*`-Variablen nutzen
(bzw. gar kein Inline-CSS).

**Workaround:** ID-überbietende Regel `(1,2,x)` im Shared-Block des
Generators, gepaart mit `--crm-accordion-header-color`.

## 5. Core Dashboard: `nested-interactive` im News-Dashlet

Die jQuery-UI-Tabs des News-Dashlets nesten `<a class="ui-tabs-anchor">`
in `li[role="tab"][tabindex="0"]` → axe-core „nested-interactive"
(serious). Markup-Problem, per Theme-CSS nicht behebbar.

**Workaround:** Regel im Live-a11y-Spec dokumentiert deaktiviert
(`tests/accessibility-live.spec.ts`, `disableRules`).

## 6. Riverlea `_tabs.css`: Active-Tab-Textfarbe schwer überschreibbar

`.crm-container .ui-tabs ul.ui-tabs-nav a:not(.button)` (Spezifität 0,4,2)
setzt die Tab-Textfarbe; es gibt keine `--crm-tab-active-color`-Variable.
Themes, die aktive Tabs einfärben (dunkler Hintergrund), müssen die
Spezifität überbieten (0,5,3) statt eine Variable zu setzen.

**Vorschlag upstream:** `--crm-tab-active-color`-Variable einführen.
**Workaround:** Hochspezifischer Selektor in `customCSS` beider Basen.

## 7. Core Kontaktformular: Icon-Links ohne zugänglichen Namen

`/civicrm/contact/add` enthält 2 Links ohne erkennbaren Text (axe
`link-name`, serious) — in allen Themes/Modi identisch, also Markup, nicht
Theme. Beim Melden mit frischem axe-Lauf die konkreten Elemente ermitteln
(vermutlich Icon-Links ohne `aria-label`/`title`).

**Workaround:** keiner nötig/möglich per CSS — die Live-a11y-Suite blockt
nur auf CSS-beeinflussbare Regeln (Allowlist im Spec) und loggt
Markup-Befunde als `(upstream-markup)`.

## 8. standaloneusers: Breadcrumb-Separator klebt am nächsten Crumb

`ext/standaloneusers/css/standalone.css` trennt Breadcrumbs mit
`li:not(:first-child)::before { content: " \BB " }`. Das abschließende
Leerzeichen von generiertem Inline-Content kollabiert im Browser →
gerendert wird „Home »CiviCRM".

**Vorschlag upstream:** Abstände als `margin`/`padding` am `::before`
statt als Spaces im `content`-String.
**Workaround:** Shared-Block im Generator ersetzt den Separator
(`\203A` mit `margin: 0 0.5em`, mode-aware Text-Ink mit Opacity).

## 9. Riverlea StyleLoader: Cache-Buster ignoriert Datei-mtimes

Die river.css-Asset-URL wird nur mit `modified_date` des Stream-Entities
gebustet. Bei dateibasierten Streams (Entwicklung, gemountete Extension)
ändert ein CSS-Edit die URL nicht — Browser servieren nach `cv flush`
weiter den alten Stand aus dem HTTP-Cache, was wie „Änderung wirkt nicht"
aussieht.

**Vorschlag upstream:** `filemtime()` der Stream-Dateien in die
Asset-Params einbeziehen (wie AssetBuilder-üblich).
**Workaround:** `npm run flush` (scripts/flush.ts) bumpt zusätzlich die
`modified_date` aller Streams; berlinnav bustet sein Dark-Asset selbst
per filemtime.

## 10. Riverlea `GetWithFileContent`: `where`-Klausel wird still ignoriert

`Civi\Api4\Action\RiverleaStream\GetWithFileContent::_run()` baut die innere
Abfrage neu auf und reicht nur `select` und `limit` weiter — `where`,
`orderBy`, `offset`, `having` und `groupBy` fallen unter den Tisch. Die Action
erbt von `DAOGetAction`, nimmt die Parameter also entgegen, ohne dass sie
wirken: ein Filter auf `name` liefert kommentarlos alle Streams.

Gefunden auf Riverlea 6.17.2. Praktische Folge: berlinnav lieferte über
`->first()` jedem Stream das Dark-CSS von hackneybrook aus.

**Vorschlag upstream:** geerbte Parameter durchreichen (oder
`DAOGetAction::_run()` aufrufen und die Datei-Felder danach anreichern);
alternativ nicht unterstützte Parameter ablehnen statt ignorieren.
**Workaround:** berlinnav liest den Stream über `RiverleaStream::get` und
holt den Dateiinhalt über den öffentlichen Helper
`GetWithFileContent::getFileContent()`.
Tracking: civico-de/berlinnav#2
