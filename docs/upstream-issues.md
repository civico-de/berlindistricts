# Upstream-Befunde — Issue-Kandidaten für Riverlea / CiviCRM Core

Beim Theming und Testen der Berlin Districts gefundene Upstream-Probleme.
Jeder Eintrag hat lokal einen Workaround; Ziel ist, sie zu melden (Riverlea:
https://lab.civicrm.org/extensions/riverlea / Core: lab.civicrm.org/dev/core)
und die Workarounds nach dem Fix zurückzubauen.

Gefunden auf: CiviCRM 6.16.0 / Riverlea 6.16.0 (civikitchen-standalone).
Zuletzt geprüft: CiviCRM 6.19.2 (2026-10-27) — alle Einträge bestehen weiter.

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
| 11 | offen | Riverlea `_accordion.css` | `summary` erbt die Schriftfarbe getönter Boxen nicht |
| 12 | offen | Riverlea `_base.css` | Link-Fokus ignoriert `--crm-focus-color` und gilt auch für Mausklicks |
| 13 | offen | systopia `gdprx` (Testumgebung) | PHP-Notices füllen die Kontaktseite |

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

**Workaround:** Dark-Template setzt für alle vier Alert-Typen Hintergrund
(dunkle Status-Tönung), Rand (Statusfarbe) und Text (Seiten-Ink) explizit
(`scripts/lib/generate-css.ts`, Dark-Sektion).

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
Kontakt-Tabs malen den aktiven Anker zusätzlich mit
`--crm-contact-tab-hover-bg-color` über den Tab-Hintergrund; die
Prenzlauer-Berg-Familie setzt dort eigens die Primärfarbe (sonst weiß auf
grau, 1,9:1).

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
**Workaround:** Berlin Districts zeichnet den dekorativen Pfeil mit CSS-Rahmen. Flex-Abstände trennen ihn von den Einträgen und halten ihn beim Umbruch beim zugehörigen Eintrag.

## 9. Riverlea StyleLoader: Cache-Buster ignoriert Datei-mtimes

Die river.css-Asset-URL wird nur mit `modified_date` des Stream-Entities
gebustet. Bei dateibasierten Streams (Entwicklung, gemountete Extension)
ändert ein CSS-Edit die URL nicht — Browser servieren nach `cv flush`
weiter den alten Stand aus dem HTTP-Cache, was wie „Änderung wirkt nicht"
aussieht.

**Vorschlag upstream:** `filemtime()` der Stream-Dateien in die
Asset-Params einbeziehen (wie AssetBuilder-üblich).
**Workaround:** `npm run flush` (scripts/flush.ts) bumpt zusätzlich die
`modified_date` aller Streams; Berlin Districts versioniert sein Dark-Asset selbst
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
**Workaround:** Berlin Districts liest den Stream über `RiverleaStream::get` und
holt den Dateiinhalt über den öffentlichen Helper
`GetWithFileContent::getFileContent()`.
Tracking: civico-de/berlinnav#2

## 11. Riverlea `_accordion.css`: `summary` erbt die Box-Schriftfarbe nicht

`.crm-container summary { color: var(--crm-text-color) }` setzt jedes
`<summary>` auf die Seiten-Schriftfarbe, auch innerhalb von Help-, Alert- und
Message-Boxen mit eigener Schriftfarbe (`--crm-alert-*-text-color`). Sobald ein
Theme Box-Schrift und Seiten-Schrift unterschiedlich setzt, wird das Summary
unlesbar — z.B. die Community-Messages-Box im Dashboard (`details > summary`
im `.messages.help`-Block) im Dark-Mode: `#ececec` auf `#66bb6a` = **2,0:1**.
Die Riverlea-Streams fallen nicht auf, weil dort beide Farben im Dark-Mode weiß sind.

**Vorschlag upstream:** `summary` in getönten Boxen `color: inherit` geben
(oder die Regel auf Accordions beschränken).
**Workaround:** Shared-Block im Generator — `summary` in `.help`, `.messages`,
`.alert` erbt die Box-Ink (`scripts/lib/generate-css.ts`).

## 12. Riverlea `_base.css`: Link-Fokus ignoriert `--crm-focus-color`

`.crm-container a:focus { outline: 5px auto -webkit-focus-ring-color }` nutzt die
Browser-Fokusfarbe statt `--crm-focus-color` und greift über `:focus` auch bei
Mausklicks. Themes, die den Ring bei Klicks vermeiden wollen, müssen ihn
überschreiben und verlieren dabei leicht den Tastaturfokus ganz (WCAG 2.4.7).

**Vorschlag upstream:** `:focus-visible` mit `outline: … var(--crm-focus-color)`.
**Workaround:** Neukölln- und Prenzlauer-Berg-Familie setzen den Ring selbst über
`:focus-visible` in `--crm-focus-color`; der Live-Spec prüft sichtbaren
Tastaturfokus (`tests/accessibility-live.spec.ts`, „keyboard focus is visible").

## 13. systopia `gdprx`: PHP-Notices auf der Kontaktseite (Testumgebung)

Kein Theme-Problem, betrifft aber die Screenshots: Das civikitchen-Profil
`verein` installiert `de.systopia.gdprx` (1.1.0-dev). Dessen
`gdprx_civicrm_tabset()` läuft mit `for ($i = 0; $i < count($tabs); $i++)` über
das Tab-Array, dessen Schlüssel nicht fortlaufend sind — jede Lücke erzeugt
„Undefined array key" plus „Trying to access array offset on null". Auf
CiviCRM 6.19.2 stehen damit gut 20 Notices über der Kontaktansicht
(`screenshots/*/contact.png`).

**Vorschlag upstream:** `foreach ($tabs as $key => $tab)` mit `unset($tabs[$key])`.
**Workaround:** keiner — die Seite wird trotzdem vollständig gerendert;
Kontaktansicht-Screenshots unterhalb der Notices auswerten.

## 14. Riverlea `_front.css`: Afform-Legend überdeckt den Fieldset-Rand nur teilweise

`af-form > fieldset > legend` bekommt `width: 100%` und `position: relative;
top: …`. Mit dem Riverlea-Standard `--crm-form-fieldset-border-width: 1px 0 0 0`
schneidet die Legend-Aussparung fast den ganzen Oberrand weg; links und rechts
bleiben nur wenige Pixel als Striche stehen (sichtbar in der
Prenzlauer-Berg-Familie, `screenshots/prenzlauerberg*/*/afform-demo.png`, und
genauso in Minetta).

**Vorschlag upstream:** Afform-Legend als Überschrift ohne Aussparung rendern
(`float: left` plus `legend + * { clear: both }` wie bei `.crm-public`) oder den
Fieldset-Rand für `af-form > fieldset` abschalten.
**Workaround:** keiner — rein kosmetisch, betrifft nur Afform-Fieldsets.

## 15. Riverlea `_front.css`: „empowered by CiviCRM"-Logo ohne Dark-Variante

`.crm-container a.empowered-by-link` setzt das Logo als SVG-Data-URI mit fest
eingebautem Wortmarken-Blau `#086287`. Weder `_dark.css` noch eine Variable
tauschen es aus, deshalb steht der Schriftzug im Dark-Mode fast unsichtbar auf
dunklem Grund (alle Streams, `screenshots/*/dark/public-*.png`; Riverlea-Standard
genauso). WCAG nimmt Logos von der Kontrastpflicht aus, also kein a11y-Fehler,
aber unschön.

**Vorschlag upstream:** Logo-URL als Variable (`--crm-f-logo-image`) mit
Dark-Variante, oder die Wortmarke per `currentColor`/Maske einfärben.
**Workaround:** keiner — ein Theme-Override müsste die ganze SVG duplizieren.

## 16. SearchKit `crmSearchDisplayTable.css`: Select-all-Button ignoriert die Tabellenkopf-Farbe

`#bootstrap-theme th.crm-search-result-select button.btn` (und eigens
`… button.btn i.crm-i`) färbt Icon und Hintergrund mit `--crm-text-color`. Auf dunklen Tabellenköpfen
(`--crm-table-header-bg-color` dunkel, Kopfschrift hell) verschwindet der Button
komplett — gemessen 1:1 in allen Neukölln-Varianten im Light-Mode. axe meldet es
nicht, weil der Button nur ein Icon plus `sr-only`-Text enthält.

**Vorschlag upstream:** `--crm-table-header-color` statt `--crm-text-color`.
**Workaround:** gemeinsamer Generator-Block setzt Button-Werte auf
`--crm-table-header-color`, das Icon erbt; der Live-Spec misst das Icon ≥ 3:1
(`tests/accessibility-live.spec.ts`, „icon-only controls reach 3:1").

## 17. Riverlea `_tables.css`: Hover-Statuszeilen nutzen die Alert-Rahmenfarbe als Hintergrund

`tr.crm-row-ok:hover > td`, `tr.crm-row-error:hover > td` und die
`.table-hover`-Varianten von `.success/.warning/.danger/.info` setzen
`background-color: var(--crm-alert-*-border-color)`, behalten aber
`--crm-alert-*-text-color`. Ein Theme, das Alerts einen kräftigen Rahmen in
Textfarbe gibt, macht gehoverte Zeilen damit unlesbar (gemessen 1:1 im Light-
Mode der Neukölln- und Prenzlauer-Berg-Familie; betrifft u. a. das
Kontakt-Zusammenführen).

**Vorschlag upstream:** eigene Variable `--crm-alert-*-row-hover-color`, Default
wie bisher.
**Workaround:** eigene Variablen `--crm-alert-*-row-hover-color` (Alert-Hintergrund
60 % mit `--crm-paper`); der gemeinsame Generator-Block überschreibt genau
Riverleas Hover-Selektoren damit, Alert-Rahmen bleiben unverändert.
`checks/contrast.ts` prüft „hovered … table row".

## 18. Handy-Breite (390 px): Backend-Formulare laufen über, Standalone-Seiten ohne Seitenrand

Gemessen mit Riverleas minetta als Referenz, unsere Streams weichen höchstens
±4 % ab:

| Seite | `scrollWidth` minetta |
|---|---|
| Neuer Kontakt (QuickForm-Tabellen, `crm-submit-buttons`) | 798 |
| SearchKit-Tabelle | 817 |
| Beitragssuche | 1015 |
| Kontaktansicht | 501 |

Öffentliche Seiten (Spende, Veranstaltungsanmeldung, Afform) bleiben bei
390 px, haben aber keinen seitlichen Abstand: `#crm-container` beginnt bei
x = 0, Text und Radio-Buttons kleben am Bildschirmrand.

**Vorschlag upstream:** Standalone-Seitenhülle mit `--crm-page-padding` auch
unter dem Menubar-Breakpoint; Formular-Tabellen unter 768 px stapeln.
**Workaround:** keiner, das ist Layout von Core. Eigene Korrektur in diesem
Zusammenhang: Die Neukölln- und Prenzlauer-Berg-Familie färbt die Menüleiste
erst ab 768 px; darunter ist sie in Core ein transparentes Overlay und hätte
sonst den Seitentitel verdeckt (Live-Spec „phone width: menubar overlay stays
unpainted"). Unter WordPress liegt der Breakpoint bei 783 px; zwischen 768 und
782 px bleibt die Leiste dort gefärbt.

## 19. Riverlea-Buttons ohne Rahmen verschwinden im Kontrastmodus (`forced-colors`)

`core/css/_variables.css` setzt `--crm-btn-border: 0 solid transparent`;
Walbrook, Minetta und Thames erben das (nur Hackney Brook hat einen Rahmen). Im
Windows-Kontrastmodus entfernt der Browser Hintergründe und Schatten; „Save“,
„Save and New“ und „Cancel“ auf „Neuer Kontakt“ sowie SearchKit-Buttons stehen
dann als nackter Text ohne Button-Grenze da (Playwright `forcedColors: 'active'`).

**Vorschlag upstream:** Default `1px solid transparent` — unsichtbar im
Normalmodus, im Kontrastmodus vom Browser eingefärbt.
**Workaround:** die Prenzlauer-Berg-Familie nutzt genau diesen Token; Neukölln
und Mitte haben sichtbare Rahmen. Live-Spec „forced colors: text buttons keep
a border".

## 20. Riverlea-Dark-Mode gilt auch beim Drucken

Mit Dark-Mode `dark` bleiben unter `@media print` alle Farben dunkel-modig
(gemessen bei minetta und unseren Streams: Schrift `#ececec`/`#fff`). Browser
drucken ohne Hintergründe; Chrome dunkelt die helle Schrift ab, sie kommt grau,
aber lesbar aufs Papier.

**Vorschlag upstream:** Dark-Variablen nur für `screen` laden.
**Workaround:** keiner — der Schaden ist gering und betrifft alle Riverlea-Streams.

## 21. Riverlea `_tables.css`: Kopfzellen kompakter Formular-Tabellen ohne passenden Hintergrund

`.crm-container th` setzt Schrift `--crm-table-header-color` und Hintergrund
`--crm-table-header-bg-color`; `table.form-layout-compressed th` nimmt nur den
Hintergrund zurück (`transparent`). Bei dunklem Tabellenkopf steht helle
Kopfschrift auf dem hellen Tabellengrund — gemessen in der Beitragssuche
(Summenzeile „Total"): weiß auf `#f5f5f0`, 1,09:1.

**Vorschlag upstream:** in derselben Regel auch `color: inherit`.
**Workaround:** gemeinsamer Generator-Block setzt genau das; Live-Spec
„axe: contribution-search".

## 22. Riverlea `_alerts.css`: Listenpunkte in Fehlerkästen in Erfolgsfarbe

`.crm-container .status li` (und `.help li`, `.messages li`) färbt
Listenpunkte immer mit `--crm-alert-success-text-color`, auch in
`.status.error`. Fehlerlisten erscheinen grün auf rosa (minetta wie unsere
Streams; axe 4,26:1 in neukoelln-digital).

**Vorschlag upstream:** `color: inherit`, die Box setzt die Farbe ohnehin.
**Workaround:** gemeinsamer Generator-Block lässt diese `li` die Kastenfarbe
erben.

## 23. Riverlea `--crm-link-decoration: none`: Links im Fließtext nur an der Farbe erkennbar

Der Default unterstreicht Links erst beim Hover. In der Fußzeile der
Kontaktansicht (`#crm-record-log`, „Last Change by: …") hebt sich der Link in
17 von 18 Stream/Modus-Kombinationen mit weniger als 3:1 vom umgebenden Text
ab (axe `link-in-text-block`).

**Vorschlag upstream:** Links in Fließtext-Kontexten unterstreichen.
**Workaround:** `.crm-container .crm-footer a` in der gemeinsamen
Unterstreichungs-Liste; Live-Spec „axe: contact-view".

## 24. Riverlea setzt keine Platzhalterfarbe

Riverlea färbt `::placeholder` nicht; es bleibt beim Browser-Grau
`#757575`, auch im Dark Mode. Auf dunklen Eingabefeldern ergibt das rund
3,6:1 (gemessen im Kontaktformular, Feld „Website"). axe prüft
Platzhalter nicht.

**Vorschlag upstream:** Variable für die Platzhalterfarbe, im Dark Mode
aus der Textfarbe abgeleitet.
**Workaround:** `--crm-input-placeholder-color` (Textfarbe zu 75 % über dem
Feldgrund) im gemeinsamen Generator-Block; Kontrastpaar „input placeholder"
und Live-Spec „placeholders reach 4.5:1".

## 25. „empowered by CiviCRM"-Logo im Dark Mode kaum sichtbar

`_front.css` zeichnet das Logo als Hintergrund-SVG mit fester Füllung
`#086287`; im Dark Mode steht der Schriftzug dunkelblau auf fast schwarzem
Grund (öffentliche Seiten, Fußzeile). Logos sind von 1.4.3 ausgenommen, es ist
also ein Gestaltungs-, kein Konformitätsproblem.

**Vorschlag upstream:** Dark-Variante des SVG oder `fill: currentColor`
über eine Maske.
**Workaround:** keiner; eine eigene Logo-Variante wäre Markenpflege im Theme.
