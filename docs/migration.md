# Upgrading from Berlin Streams

The extension key changes from `berlinstreams` to `berlindistricts` on CiviCRM Standalone 6.20. The migration transfers the existing extension registration, managed records and Riverlea stream ownership in one transaction. Their IDs, enabled state, schema version, frontend and backend theme selections stay intact. On first install, each frontend or backend selection using the Standalone default (Minetta or Default) becomes Mitte · Sage. Other theme selections and mandatory configuration overrides are preserved.

1. Back up the database and extension files together. Pause web traffic, scheduled jobs and extension-management tasks for the upgrade.
2. Keep the existing extension directory in place. Unpack Berlin Districts in a new sibling directory named `berlindistricts`. Leave both copies on disk and the installed extension enabled or disabled as it was.
3. From the CiviCRM site directory, check the installed state. Use the actual extension directory if it differs from `ext/`.

   ```sh
   cv scr ext/berlindistricts/upgrade/migrate-extension-key.php check
   ```

4. Review the counts, then transfer ownership and rebuild CiviCRM's extension and theme caches.

   ```sh
   cv scr ext/berlindistricts/upgrade/migrate-extension-key.php apply
   cv flush
   cv scr ext/berlindistricts/upgrade/migrate-extension-key.php check
   ```

   The last check reports an existing Berlin Districts registration and zero legacy records. The script stops before writing if both keys are registered, ownership is mixed, or a managed palette points to a missing or incorrect stream. Resolve the reported conflict before applying.
5. Remove the old code directory, update deployment configuration to use the new key and run `cv flush`. If Berlin Nav is installed, complete the sidebar migration below before resuming traffic and jobs. Check the selected theme on a contact and a public page. If a Berlin palette is selected, its styles must load from Berlin Districts. On demo sites rerun the demo seed to refresh the Afform routes. The seed retains its internal fixture IDs, including existing dashboard placements.

To roll back, restore the matching database and extension-file backup together and run `cv flush`.

## Replacing the standalone Berlin Nav extension

Berlin Districts includes the sidebar, account menu and appearance setting. A fresh site can enable Berlin Districts directly. A site with `berlinnav` installed can retire that extension through CiviCRM. The stored per-account preference and the browser’s saved sidebar width use the same keys in both packages.

1. Back up the database and extension files together. Pause web traffic and jobs. Check which packages are installed:

   ```sh
   cv ext:list -L '/^berlin/'
   ```

2. Stage the combined Berlin Districts release. The package’s `info.xml` must identify `berlindistricts` and require only Riverlea and AdminUI. Keep the existing Berlin Nav files available for its disable and uninstall hooks.

   | Installed themes | How to stage the package |
   | --- | --- |
   | Berlin Streams (`berlinstreams`) | Follow the key migration above, including the final cache flush after removing the old theme files. |
   | Berlin Districts (`berlindistricts`) | Replace its extension files with the combined release and run `cv flush`. Its existing registration and selected palettes remain in place. |
   | Berlin Nav alone | Unpack the combined release under `berlindistricts/`, enable Riverlea and AdminUI, then run `cv ext:enable berlindistricts`. A first installation selects Mitte · Sage for sites using the default Riverlea theme. |

3. To keep the sidebar active, check that Berlin Districts is enabled. If it was disabled, enable it with `cv ext:enable berlindistricts`. Disable Berlin Nav. If CiviCRM already lists Berlin Nav as disabled, start with the uninstall command. A dependency error means an enabled extension still requires the separate Berlin Nav package. Inspect that dependency before proceeding.

   ```sh
   cv ext:disable berlinnav
   cv ext:uninstall berlinnav
   ```

4. Remove the old `berlinnav/` code directory or deployment mount, then rebuild the caches:

   ```sh
   cv flush
   cv ext:list -L '/^berlin/'
   ```

   The list should contain just `berlindistricts`. For sites that keep Berlin Districts enabled, open an administrative page and verify that the sidebar appears once and the account menu reflects the user’s saved appearance. Check a public page and resume traffic and jobs. To roll back, restore the matching database and extension files together.
