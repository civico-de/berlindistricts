---
order: 10
---

# Installation

Berlin Districts is one extension for **CiviCRM Standalone 6.20.x**, with PHP **8.3 or 8.4**. It uses CiviCRM's bundled Riverlea theme engine and AdminUI, which provides FormBuilder and SearchKit versions of supported administration screens.

## Try the themes locally

With Docker running and both repositories checked out, run this from the CiviKitchen checkout, using the path to Berlin Districts:

```sh
scaffold/ck preview ../berlindistricts
```

Open the printed link and sign in with `admin` / `admin` to explore a SearchKit directory filled with sample data. [Choose a theme and palette](appearance.md) to compare the same records across themes. Run `scaffold/ck preview --stop ../berlindistricts` to stop the site and keep your selections.

## Enable Berlin Districts

1. Enable the bundled Riverlea (`riverlea`) and AdminUI (`civicrm_admin_ui`) extensions.
2. Unpack Berlin Districts in a directory named `berlindistricts` inside your configured CiviCRM extensions directory. Its `info.xml` should sit directly inside that directory.
3. From the CiviCRM site directory, enable the extension.

   ```sh
   cv ext:enable berlindistricts
   ```

Open **Theme Settings** at `civicrm/admin/theme` to check the selected staff and public themes. Sites using the Standalone default start with **Mitte · Sage**. Open a staff page to check the vertical sidebar and a public event or donation page to check its palette. To change either selection, [choose a theme and palette](appearance.md#set-the-theme-for-staff-or-public-pages).
