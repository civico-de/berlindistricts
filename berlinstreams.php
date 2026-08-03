<?php

declare(strict_types = 1);

require_once 'berlinstreams.civix.php';

use CRM_Berlinstreams_ExtensionUtil as E;

/**
 * Implements hook_civicrm_coreResourceList().
 *
 * Adds font CSS for Berlin Streams themes. We use coreResourceList instead
 * of alterBundle because it fires reliably when CiviCRM resources are assembled.
 * The stream => fonts.css map is generated into streams/fontmap.php by
 * scripts/build.ts, so it can never drift from the stream definitions.
 *
 * @param array<string, mixed> $list
 */
function berlinstreams_civicrm_coreResourceList(array &$list, string $region): void {
  if ($region !== 'html-header') {
    return;
  }

  // Get the theme setting directly
  $config = CRM_Core_Config::singleton();
  $isFrontend = $config->userSystem->isFrontEndPage();
  $themeKey = Civi::settings()->get($isFrontend ? 'theme_frontend' : 'theme_backend');

  $fontMapFile = E::path('streams/fontmap.php');
  /** @var array<string, string> $fontMap */
  $fontMap = is_string($fontMapFile) && file_exists($fontMapFile) ? (include $fontMapFile) : [];

  if (is_string($themeKey) && isset($fontMap[$themeKey])) {
    $url = E::url($fontMap[$themeKey]);
    CRM_Core_Resources::singleton()->addStyleUrl($url, -90, $region);
  }
}
