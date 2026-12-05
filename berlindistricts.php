<?php

declare(strict_types = 1);

require_once 'berlindistricts.civix.php';

use CRM_Berlindistricts_ExtensionUtil as E;

/**
 * Existing installations must transfer ownership of their managed streams.
 */
// ckconform-ignore hook-dispatch-name -- CRM_Extension_Manager_Module dispatches preInstall directly in CiviCRM 6.20.
function berlindistricts_civicrm_preInstall(): void {
  $cms = CRM_Core_Config::singleton()->userSystem;
  if (!($cms instanceof CRM_Utils_System_Standalone || $cms instanceof CRM_Utils_System_UnitTests)) {
    throw new CRM_Core_Exception(E::ts('Berlin Districts requires CiviCRM Standalone.'));
  }
  $legacy = CRM_Utils_SQL_Select::from('civicrm_extension')
    ->select('id')
    ->where('full_name = @key', ['key' => 'berlinstreams'])
    ->execute()
    ->fetchValue();
  if ($legacy) {
    throw new CRM_Core_Exception(E::ts('A conflicting extension registration was found. Check it with %1 before installing Berlin Districts.', [
      1 => 'cv scr ext/berlindistricts/upgrade/migrate-extension-key.php check',
    ]));
  }
}

/**
 * Select the default palette after Riverlea registers the managed streams.
 */
function berlindistricts_civicrm_postInstall(): void {
  /** @var non-empty-list<string> $paletteOrder */
  $paletteOrder = require __DIR__ . '/streams/palette-order.php';
  $settings = Civi::settings();
  foreach (['backend', 'frontend'] as $side) {
    $key = 'theme_' . $side;
    // Standalone 6.20 writes Minetta explicitly during initial setup.
    if ($settings->getMandatory($key) === NULL && in_array($settings->get($key), ['default', 'minetta'], TRUE)) {
      civicrm_api4('RiverleaStream', 'activate', [
        'checkPermissions' => FALSE,
        'where' => [['name', '=', $paletteOrder[0]]],
        'backOrFront' => $side,
      ])->single();
    }
  }
}

/**
 * Implements hook_civicrm_coreResourceList().
 *
 * Loads stream fonts and enhances Standalone backend breadcrumb navigation.
 *
 * @param array<string, mixed> $list
 */
function berlindistricts_civicrm_coreResourceList(array &$list, string $region): void {
  if ($region !== 'html-header') {
    return;
  }

  $config = CRM_Core_Config::singleton();
  $isFrontend = $config->userSystem->isFrontEndPage();
  // Keep the installed navigation provider in control until CiviCRM retires it during an upgrade.
  if (!CRM_Extension_System::singleton()->getMapper()->isActiveModule('berlinnav')) {
    if (in_array('js/crm.menubar.js', $list, TRUE)) {
      _berlindistricts_add_sidebar_resources();
    }
    if (!$isFrontend) {
      _berlindistricts_add_dark_asset();
    }
  }
  $themeKey = Civi::settings()->get($isFrontend ? 'theme_frontend' : 'theme_backend');

  /** @var \Civi\Core\Themes $themes */
  $themes = Civi::service('themes');
  if (
    !$isFrontend
    && CRM_Core_Session::getLoggedInContactID()
    && is_string($themeKey)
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
function berlindistricts_civicrm_pageRun(CRM_Core_Page $page): void {
  if ($page instanceof CRM_Contact_Page_DashBoard) {
    /** @var \Civi\Angular\AngularLoader $loader */
    $loader = Civi::service('angularjs.loader');
    $loader->addModules('berlinDashletHeight');
  }
}

/**
 * Implements hook_civicrm_alterAngular().
 */
function berlindistricts_civicrm_alterAngular(\Civi\Angular\Manager $angular): void {
  // SearchKit loads IDs asynchronously. Keep both header controls in sync with the row checkboxes.
  $angular->add(\Civi\Angular\ChangeSet::create('berlindistricts-search-selection')
    ->alterHtml('~/crmSearchDisplayTable/crmSearchDisplayTaskHeader.html', static function (\phpQueryObject $doc): void {
      $disabled = '$ctrl.loading || !$ctrl.results.length';
      /** @var \phpQueryObject $buttons */
      $buttons = $doc->find('button[ng-disabled="' . $disabled . '"]');
      $buttons->attr('ng-disabled', $disabled . ' || $ctrl.loadingAllRows');
    }));
  $angular->add(
    \Civi\Angular\ChangeSet::create('berlindistricts-dashlet-height')
      ->requires('crmDashboard', 'berlinDashletHeight')
      ->alterHtml('~/crmDashboard/Dashboard.html', static function (\phpQueryObject $doc): void {
        /** @var \phpQueryObject $dashboard */
        $dashboard = $doc->find('#civicrm-dashboard');
        /** @var \phpQueryObject $panel */
        $panel = $dashboard->children('.crm-inactive-dashlet-fieldset');
        $dashboard->append($panel);
        /** @var \phpQueryObject $summary */
        $summary = $panel->children('summary');
        /** @var \phpQueryObject $body */
        $body = $panel->children('.crm-accordion-body');
        /** @var \phpQueryObject $filter */
        $filter = $summary->find('input');
        $filter->removeAttr('onclick');
        $filter->attr('aria-label', E::ts('Filter available dashlets'));
        $body->prepend($summary->children('span[ng-if="$ctrl.inactive"], input'));
        $summary->attr('ng-attr-aria-disabled', '{{!$ctrl.inactive}}');
        $summary->append(
          '<span ng-if="!$ctrl.showInactive">'
          . E::ts('Edit dashboard')
          . '</span>'
          . '<span ng-if="$ctrl.showInactive">'
          . E::ts('Finish editing')
          . '</span>',
        );
      })
      ->alterHtml('~/crmDashboard/Dashlet.html', static function (\phpQueryObject $doc): void {
        /** @var \phpQueryObject $title */
        $title = $doc->find('.crm-dashlet-header h3');
        /** @var \phpQueryObject $header */
        $header = $doc->find('.crm-dashlet-header');
        $header->before(<<<'HTML'
          <h2 class="berlin-dashlet-title" ng-if="!$ctrl.isFullscreen">
            <button type="button" ng-click="$ctrl.toggleCollapse()" ng-attr-aria-expanded="{{!$ctrl.collapsed}}"
              title="{{ $ctrl.collapsed ? ts('Expand') : ts('Collapse') }}">
              <i ng-if="$ctrl.collapsed" class="crm-i fa-caret-right" aria-hidden="true"></i> {{:: $ctrl.dashlet.label }}
            </button>
          </h2>
          HTML);
        $title->before(
          '<berlin-dashlet-height dashlet="$ctrl.dashlet"></berlin-dashlet-height>',
        );
      }),
  );
}

function _berlindistricts_add_sidebar_resources(): void {
  // Sets the <html> classes before first paint so navigation never flashes
  // the horizontal layout; js/navigation.js only keeps them in sync on resize.
  $prePaint = <<<'JS'
    (function() {
      try {
        var cls = document.documentElement.classList;
        if (window.matchMedia('(min-width: 768px)').matches) {
          cls.add('berlinnav-vertical');
          if (window.localStorage.getItem('berlinnav.collapsed') === '1') {
            cls.add('berlinnav-collapsed');
          }
        }
      } catch (e) {}
    })();
    JS;
  Civi::resources()
    ->addScript($prePaint, ['region' => 'html-header', 'weight' => -200])
    ->addStyleFile(E::SHORT_NAME, 'css/navigation.css', 200, 'html-header')
    ->addScriptFile(E::SHORT_NAME, 'js/navigation.js', 200, 'html-header');
}

/**
 * Serves the dark block (core _dark.css + stream dark layer) as its own
 * stylesheet whose media attribute follows the current account's preference.
 */
// @mago-expect lint:cyclomatic-complexity — one linear asset-assembly path.
function _berlindistricts_add_dark_asset(): void {
  /** @var \Civi\Core\Themes $themes */
  $themes = Civi::service('themes');
  $streamKey = $themes->getActiveThemeKey();
  try {
    /** @var array{modified_date?: string|null, extension?: string|null, file_prefix?: string|null, css_file_dark?: string|null}|null $stream */
    $stream = \Civi\Api4\RiverleaStream::get(FALSE)
      ->addWhere('name', '=', $streamKey)
      ->addSelect('modified_date', 'extension', 'file_prefix', 'css_file_dark')
      ->execute()
      ->first();
  }
  catch (Exception $e) {
    return;
  }
  if (!$stream) {
    return;
  }
  // Cache buster from file mtimes: modified_date does not move when a mounted
  // css file is edited, and browsers would keep the stale layer.
  $mtimes = [$stream['modified_date'] ?? ''];
  $coreDark = Civi::resources()->getPath('riverlea', 'core/css/_dark.css');
  if (is_string($coreDark) && $coreDark !== '' && is_file($coreDark)) {
    $mtimes[] = (string) filemtime($coreDark);
  }
  $extension = $stream['extension'] ?? NULL;
  $cssFileDark = $stream['css_file_dark'] ?? NULL;
  if (is_string($cssFileDark) && $cssFileDark !== '' && is_string($extension) && $extension !== '') {
    $filePrefix = $stream['file_prefix'] ?? NULL;
    $path = is_string($filePrefix) && $filePrefix !== '' ? $filePrefix . '/' . $cssFileDark : $cssFileDark;
    $file = Civi::resources()->getPath($extension, str_replace('//', '/', $path));
    if (is_string($file) && $file !== '' && is_file($file)) {
      $mtimes[] = (string) filemtime($file);
    }
  }
  /** @var \Civi\Core\AssetBuilder $assetBuilder */
  $assetBuilder = Civi::service('asset_builder');
  $url = $assetBuilder->getUrl('berlindistricts-dark.css', [
    'stream' => $streamKey,
    'm' => implode('-', $mtimes),
  ]);
  $mode = \Civi\Berlindistricts\ColorResources::currentColorMode();
  $media = \Civi\Berlindistricts\ColorResources::MEDIA[$mode];
  Civi::resources()->addMarkup(
    '<link rel="stylesheet" id="berlinnav-dark" href="'
    . htmlspecialchars($url)
    . '" media="'
    . $media
    . '" data-color-mode="'
    . $mode
    . '">',
    ['region' => 'html-header', 'weight' => 210],
  );
}

/**
 * Implements hook_civicrm_buildAsset().
 *
 * Mirrors what Riverlea's Render action appends in dark mode.
 *
 * @param string $asset
 * @param array<string, mixed> $params
 * @param string|null $mimeType
 *   NULL on entry: AssetBuilder passes unset variables.
 * @param string|null $content
 */
function berlindistricts_civicrm_buildAsset(string $asset, array $params, ?string &$mimeType, ?string &$content): void {
  if ($asset !== 'berlindistricts-dark.css') {
    return;
  }
  $streamName = $params['stream'] ?? '';
  $streamName = is_string($streamName) ? $streamName : '';
  $coreDark = \Civi\Api4\Action\RiverleaStream\GetWithFileContent::getFileContent(
    'core/css/_dark.css',
    'riverlea',
    NULL,
  );
  // Not getWithFileContent: its _run() drops the where clause, so every stream
  // would get whichever stream comes back first.
  /** @var array{extension?: string|null, file_prefix?: string|null, css_file_dark?: string|null, vars_dark?: array<string, mixed>|null, custom_css_dark?: string|null}|null $stream */
  $stream = civicrm_api4('RiverleaStream', 'get', [
    'checkPermissions' => FALSE,
    'where' => [['name', '=', $streamName]],
  ])->first();
  $dark = $stream === NULL
    ? NULL
    : [
      'css_file_dark_content' => \Civi\Api4\Action\RiverleaStream\GetWithFileContent::getFileContent(
        $stream['css_file_dark'] ?? NULL,
        $stream['extension'] ?? NULL,
        $stream['file_prefix'] ?? NULL,
      ),
      'vars_dark' => $stream['vars_dark'] ?? NULL,
      'custom_css_dark' => $stream['custom_css_dark'] ?? NULL,
    ];
  $mimeType = 'text/css';
  $content = _berlindistricts_compose_dark_css($streamName, $coreDark, $dark);
}

/**
 * Assemble the dark stylesheet from already-fetched pieces (testable without
 * a booted CiviCRM).
 *
 * @param string $streamName
 * @param string $coreDark Contents of Riverlea's core/css/_dark.css.
 * @param array{css_file_dark_content?: string|null, vars_dark?: array<string, mixed>|null, custom_css_dark?: string|null}|null $stream
 *
 * @return string
 */
function _berlindistricts_compose_dark_css(string $streamName, string $coreDark, ?array $stream): string {
  $parts = ['/* Berlin Districts dark layer: ' . ($streamName !== '' ? $streamName : '?') . ' */'];
  $parts[] = $coreDark;
  if ($stream) {
    $parts[] = $stream['css_file_dark_content'] ?? '';
    $varsDark = $stream['vars_dark'] ?? NULL;
    if (!empty($varsDark)) {
      $lines = [];
      foreach ($varsDark as $name => $value) {
        // vars_dark is a JSON column; only strings and numbers have a CSS form
        // ("--x: ;" from FALSE would be invalid), so Riverlea's default stands.
        if (!is_string($value) && !is_int($value) && !is_float($value)) {
          continue;
        }
        $lines[] = "  {$name}: " . $value . ';';
      }
      $parts[] = $lines === [] ? '' : ":root {\n" . implode("\n", $lines) . "\n}";
    }
    $parts[] = $stream['custom_css_dark'] ?? '';
  }
  $parts[] = ':root { color-scheme: dark; }';

  return implode("\n", array_filter($parts));
}
