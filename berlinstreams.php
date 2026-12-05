<?php

declare(strict_types = 1);

require_once 'berlinstreams.civix.php';

use CRM_Berlinstreams_ExtensionUtil as E;

/**
 * Implements hook_civicrm_coreResourceList().
 *
 * Loads stream fonts and enhances Standalone backend breadcrumb navigation.
 *
 * @param array<string, mixed> $list
 */
function berlinstreams_civicrm_coreResourceList(array &$list, string $region): void {
  if ($region !== 'html-header') {
    return;
  }

  $config = CRM_Core_Config::singleton();
  $isFrontend = $config->userSystem->isFrontEndPage();
  $themeKey = Civi::settings()->get($isFrontend ? 'theme_frontend' : 'theme_backend');

  /** @var \Civi\Core\Themes $themes */
  $themes = Civi::service('themes');
  if (!$isFrontend && CRM_Core_Session::getLoggedInContactID() && is_string($themeKey)
    && ($themes->get($themeKey)['ext'] ?? NULL) === E::SHORT_NAME
  ) {
    Civi::resources()->addScriptFile(E::SHORT_NAME, 'js/breadcrumb.js', ['region' => $region]);
  }

  $fontMapFile = E::path('streams/fontmap.php');
  /** @var array<string, string> $fontMap */
  $fontMap = is_string($fontMapFile) && file_exists($fontMapFile) ? (include $fontMapFile) : [];

  if (is_string($themeKey) && isset($fontMap[$themeKey])) {
    $url = E::url($fontMap[$themeKey]);
    CRM_Core_Resources::singleton()->addStyleUrl($url, -90, $region);
  }
}

/**
 * Implements hook_civicrm_pageRun().
 */
function berlinstreams_civicrm_pageRun(CRM_Core_Page $page): void {
  if ($page instanceof CRM_Contact_Page_DashBoard) {
    /** @var \Civi\Angular\AngularLoader $loader */
    $loader = Civi::service('angularjs.loader');
    $loader->addModules('berlinDashletHeight');
  }
}

/**
 * Implements hook_civicrm_alterAngular().
 */
function berlinstreams_civicrm_alterAngular(\Civi\Angular\Manager $angular): void {
  // SearchKit loads IDs asynchronously. Keep both header controls in sync with the row checkboxes.
  $angular->add(\Civi\Angular\ChangeSet::create('berlinstreams-search-selection')
    ->alterHtml('~/crmSearchDisplayTable/crmSearchDisplayTaskHeader.html', static function (\phpQueryObject $doc): void {
      $disabled = '$ctrl.loading || !$ctrl.results.length';
      /** @var \phpQueryObject $buttons */
      $buttons = $doc->find('button[ng-disabled="' . $disabled . '"]');
      $buttons->attr('ng-disabled', $disabled . ' || $ctrl.loadingAllRows');
    }));
  $angular->add(\Civi\Angular\ChangeSet::create('berlinstreams-dashlet-height')
    ->requires('crmDashboard', 'berlinDashletHeight')
    ->alterHtml('~/crmDashboard/Dashlet.html', static function (\phpQueryObject $doc): void {
      /** @var \phpQueryObject $title */
      $title = $doc->find('.crm-dashlet-header h3');
      $title->before(
        '<berlin-dashlet-height dashlet="$ctrl.dashlet"></berlin-dashlet-height>',
      );
    }));
}
