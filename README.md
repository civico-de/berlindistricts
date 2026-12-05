# Berlin Districts

Berlin Districts brings three modern themes to CiviCRM Standalone in one extension. Choose a theme for its typography, spacing and borders, then pick a color palette. All nine palettes support light and dark mode. **Mitte · Sage** is the default for a fresh Standalone site. The [collapsible sidebar](docs/handbook/sidebar.md) keeps contact search and account controls within reach while you work.

![Mitte, Prenzlauer Berg and Neukölln in CiviCRM Standalone](docs/handbook/images/cover.png)

<a id="contact-directory-in-mitte-sage"></a>

## Three themes in use

Compare the same screens in Mitte, Prenzlauer Berg and Neukölln. Select a screenshot to enlarge it.

### SearchKit contact directory

FormBuilder filters sit above the SearchKit results table.

| Mitte · Sage | Prenzlauer Berg · Emerald | Neukölln · Orange |
| --- | --- | --- |
| [![SearchKit contact directory in Mitte · Sage](docs/handbook/gallery/images/mitte-sage/light/searchkit-table.webp)](docs/handbook/gallery/images/mitte-sage/light/searchkit-table.webp) | [![SearchKit contact directory in Prenzlauer Berg · Emerald](docs/handbook/gallery/images/prenzlauer-berg-emerald/light/searchkit-table.webp)](docs/handbook/gallery/images/prenzlauer-berg-emerald/light/searchkit-table.webp) | [![SearchKit contact directory in Neukölln · Orange](docs/handbook/gallery/images/neukoelln-orange/light/searchkit-table.webp)](docs/handbook/gallery/images/neukoelln-orange/light/searchkit-table.webp) |

### Contact summary

The contact record brings details and activity tabs together.

| Mitte · Sage | Prenzlauer Berg · Emerald | Neukölln · Orange |
| --- | --- | --- |
| [![Contact summary in Mitte · Sage](docs/handbook/gallery/images/mitte-sage/light/contact.webp)](docs/handbook/gallery/images/mitte-sage/light/contact.webp) | [![Contact summary in Prenzlauer Berg · Emerald](docs/handbook/gallery/images/prenzlauer-berg-emerald/light/contact.webp)](docs/handbook/gallery/images/prenzlauer-berg-emerald/light/contact.webp) | [![Contact summary in Neukölln · Orange](docs/handbook/gallery/images/neukoelln-orange/light/contact.webp)](docs/handbook/gallery/images/neukoelln-orange/light/contact.webp) |

### Dashboard

The demo dashboard shows recent activity alongside other dashlets.

| Mitte · Sage | Prenzlauer Berg · Emerald | Neukölln · Orange |
| --- | --- | --- |
| [![Dashboard in Mitte · Sage](docs/handbook/gallery/images/mitte-sage/light/dashboard.webp)](docs/handbook/gallery/images/mitte-sage/light/dashboard.webp) | [![Dashboard in Prenzlauer Berg · Emerald](docs/handbook/gallery/images/prenzlauer-berg-emerald/light/dashboard.webp)](docs/handbook/gallery/images/prenzlauer-berg-emerald/light/dashboard.webp) | [![Dashboard in Neukölln · Orange](docs/handbook/gallery/images/neukoelln-orange/light/dashboard.webp)](docs/handbook/gallery/images/neukoelln-orange/light/dashboard.webp) |

<a id="compare-the-themes"></a>

## FormBuilder contact form

These previews show the same FormBuilder contact form. Select a preview to see it at full size, or open a palette below it to see the rest of the interface.

| Mitte | Prenzlauer Berg | Neukölln |
| --- | --- | --- |
| [![Contact form in Mitte · Sage](docs/handbook/gallery/images/mitte-sage/light/afform-demo.webp)](docs/handbook/gallery/images/mitte-sage/light/afform-demo.webp) | [![Contact form in Prenzlauer Berg · Emerald](docs/handbook/gallery/images/prenzlauer-berg-emerald/light/afform-demo.webp)](docs/handbook/gallery/images/prenzlauer-berg-emerald/light/afform-demo.webp) | [![Contact form in Neukölln · Orange](docs/handbook/gallery/images/neukoelln-orange/light/afform-demo.webp)](docs/handbook/gallery/images/neukoelln-orange/light/afform-demo.webp) |
| Inter, fine dividers and flat panels. | Serif page titles, rounded panels and soft shadows. | IBM Plex Sans, square corners and heavy borders. |
| [Sage](docs/handbook/gallery/mitte-sage.md) · [Navy](docs/handbook/gallery/mitte-navy.md) · [Red](docs/handbook/gallery/mitte-red.md) | [Emerald](docs/handbook/gallery/prenzlauer-berg-emerald.md) · [Violet](docs/handbook/gallery/prenzlauer-berg-violet.md) · [Blue](docs/handbook/gallery/prenzlauer-berg-blue.md) | [Orange](docs/handbook/gallery/neukoelln-orange.md) · [Magenta](docs/handbook/gallery/neukoelln-magenta.md) · [Lime](docs/handbook/gallery/neukoelln-lime.md) |

Compare contact records, SearchKit tables, FormBuilder, the dashboard and public pages in light and dark mode. The [full screenshot gallery](docs/handbook/gallery/index.md) uses an English demo with synthetic records.

## Try the themes locally

From a CiviKitchen checkout, start a preview of your Berlin Districts checkout:

```sh
scaffold/ck preview ../berlindistricts
```

Open the URL it prints and sign in with `admin` / `admin`. The preview opens the SearchKit contact directory with sample data. In **Theme Settings**, choose **Set for Backend** on another palette, then return to the directory to compare it. Stop the preview with `scaffold/ck preview --stop ../berlindistricts`. Its database is kept for your next visit.

## Install on CiviCRM Standalone

Berlin Districts requires **CiviCRM Standalone 6.20.x with PHP 8.3 or 8.4**.

1. Enable the bundled Riverlea (`riverlea`) and AdminUI (`civicrm_admin_ui`) extensions.
2. Unpack Berlin Districts into `berlindistricts/` inside your configured extensions directory.
3. From the CiviCRM site directory, enable the extension.

   ```sh
   cv ext:enable berlindistricts
   ```

Open **Theme Settings** at `civicrm/admin/theme` to choose a palette for staff pages and one for public pages. Installation selects Mitte · Sage wherever the site still uses the Standalone default. On staff pages, each signed-in user can choose **System**, **Light** or **Dark** in the [sidebar’s account menu](docs/handbook/sidebar.md#open-your-account).

## Using Berlin Districts

| I want to… | Read |
| --- | --- |
| Install Berlin Districts | [Installation](docs/handbook/installation.md) |
| Get oriented in the themed interface | [User handbook](docs/handbook/index.md) |
| Find a contact or menu item, collapse the menu or navigate on a phone | [Sidebar navigation](docs/handbook/sidebar.md) |
| Choose a theme and palette for staff or public pages | [Themes and palettes](docs/handbook/appearance.md) |
| Arrange dashboard widgets, change their height or explore the demo feed | [Dashboard](docs/handbook/dashboard.md) |

## Development

The extension ships its generated styles and fonts. To change a theme, edit the [district and palette definitions](scripts/lib/stream-definitions.ts) and run `bun run build`. The [architecture reference](docs/ARCHITECTURE.md) covers the local CiviKitchen demo, Riverlea compatibility checks and tests. Its [screenshot guide](docs/ARCHITECTURE.md#generating-screenshots) covers both the previews and the English handbook gallery.

## License

Copyright © 2026 civico GmbH. Berlin Districts uses the [GNU Affero General Public License, version 3 or later](LICENSE.txt). The bundled fonts have their [own notices](licenses/). The mockup source tree carries the licenses alongside its third-party assets.
