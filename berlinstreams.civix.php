<?php

// AUTO-GENERATED FILE -- Civix may overwrite any changes made to this file

/**
 * The ExtensionUtil class provides small stubs for accessing resources of this
 * extension.
 */
class CRM_Berlinstreams_ExtensionUtil {
  const SHORT_NAME = 'berlinstreams';
  const LONG_NAME = 'berlinstreams';
  const CLASS_PREFIX = 'CRM_Berlinstreams';

  /**
   * Translate a string using the extension's domain.
   */
  public static function ts($text, $params = []): string {
    if (!array_key_exists('domain', $params)) {
      $params['domain'] = [self::LONG_NAME, NULL];
    }
    return ts($text, $params);
  }

  /**
   * Get the URL of a resource file (in this extension).
   */
  public static function url($file = NULL): string {
    if ($file === NULL) {
      return rtrim(CRM_Core_Resources::singleton()->getUrl(self::LONG_NAME), '/');
    }
    return CRM_Core_Resources::singleton()->getUrl(self::LONG_NAME, $file);
  }

  /**
   * Get the path of a resource file (in this extension).
   */
  public static function path($file = NULL) {
    return __DIR__ . ($file === NULL ? '' : (DIRECTORY_SEPARATOR . $file));
  }

  /**
   * Get the name of a class within this extension.
   */
  public static function findClass($suffix) {
    return self::CLASS_PREFIX . '_' . str_replace('\\', '_', $suffix);
  }

  /**
   * @return \CiviMix\Schema\SchemaHelperInterface
   */
  public static function schema() {
    if (!isset($GLOBALS['CiviMixSchema'])) {
      pathload()->loadPackage('civimix-schema@5', TRUE);
    }
    return $GLOBALS['CiviMixSchema']->getHelper(static::LONG_NAME);
  }

}

use CRM_Berlinstreams_ExtensionUtil as E;

pathload()->addSearchDir(__DIR__ . '/mixin/lib');
spl_autoload_register('_berlinstreams_civix_class_loader', TRUE, TRUE);

function _berlinstreams_civix_class_loader($class) {
  if ($class === 'CRM_Berlinstreams_DAO_Base') {
    if (version_compare(CRM_Utils_System::version(), '5.74.beta', '>=')) {
      class_alias('CRM_Core_DAO_Base', 'CRM_Berlinstreams_DAO_Base');
    }
    else {
      $realClass = 'CiviMix\\Schema\\Berlinstreams\\DAO';
      class_alias($realClass, $class);
    }
    return;
  }

  if (strpos($class, 'CiviMix\\Schema\\Berlinstreams\\') === 0) {
    pathload()->loadPackage('civimix-schema@5', TRUE);
    CiviMix\Schema\loadClass($class);
  }
}

/**
 * (Delegated) Implements hook_civicrm_config().
 */
function _berlinstreams_civix_civicrm_config($config = NULL) {
  static $configured = FALSE;
  if ($configured) {
    return;
  }
  $configured = TRUE;

  $extRoot = __DIR__ . DIRECTORY_SEPARATOR;
  $include_path = $extRoot . PATH_SEPARATOR . get_include_path();
  set_include_path($include_path);
}

/**
 * Implements hook_civicrm_install().
 */
function _berlinstreams_civix_civicrm_install() {
  _berlinstreams_civix_civicrm_config();
}

/**
 * (Delegated) Implements hook_civicrm_enable().
 */
function _berlinstreams_civix_civicrm_enable(): void {
  _berlinstreams_civix_civicrm_config();
}
