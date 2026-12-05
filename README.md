![Three district themes for CiviCRM Standalone. Appearance settings → Mitte, Prenzlauer Berg, Neukölln.](docs/handbook/images/cover.png)

# Berlin Districts

Berlin Districts is one extension with three themes for CiviCRM Standalone 6.20.x. **Mitte · Sage** is the default on a fresh installation. Each district has its own typography and layout. Its three palettes change the colors in both light and dark mode.

| District | Palettes |
| --- | --- |
| Mitte | **Sage**, Navy, Red |
| Prenzlauer Berg | **Emerald**, Violet, Blue |
| Neukölln | **Orange**, Magenta, Lime |

These previews show the same synthetic membership-types table in each district’s first palette. Select an image to view it at full size.

| Mitte · Sage | Prenzlauer Berg · Emerald | Neukölln · Orange |
| --- | --- | --- |
| [![Mitte in sage green](docs/images/mitte.png)](docs/images/mitte.png) | [![Prenzlauer Berg in emerald](docs/images/prenzlauerberg.png)](docs/images/prenzlauerberg.png) | [![Neukölln in orange](docs/images/neukoelln.png)](docs/images/neukoelln.png) |

## Install

If **Berlin Streams** (`berlinstreams`) or **Berlin Nav** (`berlinnav`) is already installed, follow the [upgrade instructions](docs/migration.md). They preserve managed records, theme selections and dashboard placements.

For a new installation:

1. Use CiviCRM Standalone 6.20.x with PHP 8.3 or 8.4. Enable the bundled Riverlea (`riverlea`) and AdminUI (`civicrm_admin_ui`) extensions.
2. Unpack Berlin Districts into the configured extensions directory as `berlindistricts/`. From the CiviCRM site directory, run:

   ```sh
   cv ext:enable berlindistricts
   ```

Open Riverlea at `civicrm/admin/theme` to choose another palette for the backend or public pages. Each choice is listed as **District · Color**. Berlin Districts provides the collapsible desktop sidebar and uses CiviCRM’s drawer on small screens. Signed-in users can choose System, Light or Dark in the account menu.

The [user handbook](docs/handbook/index.md) covers appearance, navigation and dashboard controls.

## Screenshots

The gallery renders a local fixture with the same Riverlea variables as the demo. Set `RIVERLEA_SRC` to the `ext/riverlea` directory of a CiviCRM 6.20 checkout, or run `bun run sync:riverlea` against the local demo. Generate the three previews with the following commands.

```sh
bun install --frozen-lockfile
bun playwright install chromium
bun run screenshots:gallery
```

To capture a single palette in dark mode into a separate directory:

```sh
bun run screenshots:gallery --palette mitte-galerie --mode dark --output screenshots/previews
```

For screenshots of real CiviCRM screens, use a dedicated local demo instance. The capture suite switches the site’s active theme while it runs. The resulting catalog stays under the ignored `screenshots/` directory.

```sh
bun run fixtures
bun run screenshots
bun run screenshots:index
```

Open `screenshots/index.html` to browse the captured screens. Each image shows its last update time in the enlarged view. The [theme reference](docs/ARCHITECTURE.md) lists the palette IDs, fixture routes and local instance settings.

## Development

The PHP extension ships generated styles and fonts. Bun is used to develop the themes and generate previews. Edit district definitions in `scripts/lib/stream-definitions.ts`, then regenerate the assets.

```sh
bun run build
bun run test:unit
bun run typecheck
```

To check Riverlea compatibility, point `RIVERLEA_SRC` at a 6.20 checkout’s `ext/riverlea` directory and run `bun run check`. With a running CiviKitchen instance, `bun run sync:riverlea` also provides that source.

The included CiviKitchen configuration mounts this checkout and enables its bundled CiviCRM dependencies. Start the stack with CiviKitchen’s `ckup --wait` and open `http://berlindistricts.localhost`. For an existing demo at `berlinstreams.localhost`, follow the [local demo move](docs/local-demo-move.md) before starting the new project.

## License

Copyright © 2026 civico GmbH. Berlin Districts is licensed under the [GNU Affero General Public License, version 3 or later](LICENSE.txt). The bundled fonts have their [own notices](licenses/). The mockup source tree carries the licenses alongside its third-party assets.
