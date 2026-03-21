<?php

require_once 'berlinstreams.civix.php';

use CRM_Berlinstreams_ExtensionUtil as E;

/**
 * Implements hook_civicrm_coreResourceList().
 *
 * Adds font CSS for Berlin Streams themes. We use coreResourceList instead
 * of alterBundle because it fires reliably when CiviCRM resources are assembled.
 */
function berlinstreams_civicrm_coreResourceList(&$list, $region) {
  if ($region !== 'html-header') {
    return;
  }

  // Get the theme setting directly
  $config = CRM_Core_Config::singleton();
  $isFrontend = $config->userSystem->isFrontEndPage();
  $themeKey = Civi::settings()->get($isFrontend ? 'theme_frontend' : 'theme_backend');

  // Map stream names to font CSS files
  $fontMap = [
    'neukoelln' => 'streams/neukoelln/fonts.css',
    'neukoelln-club' => 'streams/neukoelln/fonts.css',
    'neukoelln-digital' => 'streams/neukoelln/fonts.css',
    'prenzlauerberg' => 'streams/prenzlauerberg/fonts.css',
    'prenzlauerberg-atelier' => 'streams/prenzlauerberg/fonts.css',
    'prenzlauerberg-nordic' => 'streams/prenzlauerberg/fonts.css',
  ];

  if (isset($fontMap[$themeKey])) {
    $url = E::url($fontMap[$themeKey]);
    CRM_Core_Resources::singleton()->addStyleUrl($url, -90, $region);
  }
}
