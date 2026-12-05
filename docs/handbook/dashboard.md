---
order: 30
---

# Dashboard and activity feed

CiviCRM calls a dashboard widget a *dashlet*. Berlin Districts keeps the editing controls at the bottom of the dashboard so the widgets have the space when you are reading them.

## Give a dashlet more room

1. Open the CiviCRM dashboard and select **Edit dashboard** beneath the widgets.
2. Find the dashlet you want to resize. In its **Height** control, choose **300 px**, **500 px** or **700 px**. Choose **Automatic** to return to its usual height.
3. Select **Finish editing**. The widget keeps the height you chose and its editing controls disappear.

Each dashlet has its own height. For example, give **Recent activity** 700 px and a shorter task list 300 px. Height choices are saved for your account in the browser you are using. In edit mode you can also filter the available dashlets, show or hide them, and arrange the dashboard.

[![The demo dashboard in Prenzlauer Berg · Emerald with the Recent activity dashlet](gallery/images/prenzlauer-berg-emerald/light/dashboard.webp)](gallery/images/prenzlauer-berg-emerald/light/dashboard.webp)

## Read the demo activity feed

The optional demo adds **Recent activity** as a dashboard widget and a full page at `civicrm/berlindistricts-feed`. On a demo site, use **Edit dashboard** to find the widget if it is hidden. Installing the themes alone gives you the dashboard controls and leaves your site's choice of dashlets in place.

Each entry gives a short sentence and a date. Select a linked person to open their record, or **View activity** when available to inspect the underlying activity. **Load more** shows earlier entries.

Start with **All**, or narrow the feed to **Donations and payments**, **Memberships**, **Events**, **Communication** or **Other**. In a narrow widget, choose the category from the **Filter** list. The feed respects your CiviCRM access permissions.

The **Changes** filter requires permission to administer CiviCRM and view all contacts. It includes contact edits from CiviCRM's log. Sites using detailed logging can also see changes to site settings, option groups and values, and custom groups and fields.

<link rel="stylesheet" href="viewer/screenshot.css">
<script defer src="viewer/screenshot.js"></script>
