<?php

declare(strict_types = 1);

namespace Civi\Api4\Action\BerlindistrictsPreference;

use Civi\Berlindistricts\ColorResources;
use Civi\Api4\Generic\AbstractAction;
use Civi\Api4\Generic\Result;
use CRM_Berlindistricts_ExtensionUtil as E;

/**
 * Save the current account's backend color preference.
 *
 * @method $this setMode(string $mode)
 */
final class SetColorMode extends AbstractAction {

  /**
   * Color mode: auto, light or dark.
   * @var string
   */
  protected string $mode = '';

  public function _run(Result $result): void {
    $id = \CRM_Core_Session::getLoggedInContactID();
    if (!$id) {
      throw new \CRM_Core_Exception(E::ts('A signed-in account is required.'));
    }
    if (!isset(ColorResources::MEDIA[$this->mode])) {
      throw new \CRM_Core_Exception(E::ts('Choose auto, light or dark.'));
    }
    \Civi::contactSettings($id)->set(ColorResources::SETTING, $this->mode);
    $mode = ColorResources::currentColorMode();
    $result[] = ['mode' => $mode, 'media' => ColorResources::MEDIA[$mode]];
  }

}
