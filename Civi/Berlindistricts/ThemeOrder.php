<?php

declare(strict_types = 1);

namespace Civi\Berlindistricts;

use Civi\Core\Service\AutoSubscriber;
use CRM_Berlindistricts_ExtensionUtil as E;

final class ThemeOrder extends AutoSubscriber {

  public static function getSubscribedEvents(): array {
    // Riverlea registers its streams at priority zero.
    return ['&hook_civicrm_themes' => ['orderPalettes', -10]];
  }

  /**
   * @param array<string, array<string, mixed>> $themes
   */
  public function orderPalettes(array &$themes): void {
    /** @var list<string> $paletteIds */
    $paletteIds = require dirname(__DIR__, 2) . '/streams/palette-order.php';
    foreach ($paletteIds as $id) {
      if (($themes[$id]['ext'] ?? NULL) !== E::SHORT_NAME) {
        continue;
      }
      $theme = $themes[$id];
      unset($themes[$id]);
      $themes[$id] = $theme;
    }
  }

}
