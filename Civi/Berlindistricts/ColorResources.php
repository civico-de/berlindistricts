<?php

declare(strict_types = 1);

namespace Civi\Berlindistricts;

use Civi\Core\Service\AutoService;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;

/**
 * @service berlindistricts.color_resources
 */
final class ColorResources extends AutoService implements EventSubscriberInterface {

  public const SETTING = 'berlinnav_color_mode';
  public const MEDIA = ['auto' => '(prefers-color-scheme: dark)', 'light' => 'not all', 'dark' => 'all'];

  public static function currentColorMode(): string {
    $id = \CRM_Core_Session::getLoggedInContactID();
    $mode = $id ? \Civi::contactSettings($id)->get(self::SETTING) : NULL;
    return is_string($mode) && isset(self::MEDIA[$mode]) ? $mode : 'auto';
  }

  public static function getSubscribedEvents(): array {
    return [
      '&hook_civicrm_alterBundle' => ['removeRiverleaControls', -100],
      '&hook_civicrm_getAssetUrl' => ['selectLightBase', 0],
    ];
  }

  /** @param array<string, mixed> $params */
  public function selectLightBase(string $asset, array &$params): void {
    // The account-controlled media query supplies the backend dark layer.
    if ($asset === 'river.css' && ($params['is_frontend'] ?? NULL) === FALSE) {
      $params['dark_mode'] = 'light';
    }
  }

  public function removeRiverleaControls(\CRM_Core_Resources_Bundle $bundle): void {
    if ($bundle->name === 'coreResources' && !\CRM_Core_Config::singleton()->userSystem->isFrontEndPage()) {
      $bundle->filter(
        static fn (array $snippet): bool => (
          ($snippet['scriptFile'] ?? NULL) !== ['riverlea', 'elements/civi-riverlea-user-controls.js']
          && ($snippet['styleFile'] ?? NULL) !== ['riverlea', 'elements/civi-riverlea-user-controls.css']
        ),
      );
    }
  }

}
