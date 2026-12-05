<?php

declare(strict_types = 1);

namespace Civi\Api4;

use Civi\Api4\Action\BerlindistrictsPreference\SetColorMode;

final class BerlindistrictsPreference extends Generic\AbstractEntity {

  public static function getFields(bool $checkPermissions = TRUE): Generic\BasicGetFieldsAction {
    return (new Generic\BasicGetFieldsAction(self::getEntityName(), __FUNCTION__, static fn (): array => []))
      ->setCheckPermissions($checkPermissions);
  }

  public static function setColorMode(bool $checkPermissions = TRUE): SetColorMode {
    return (new SetColorMode(self::getEntityName(), __FUNCTION__))->setCheckPermissions($checkPermissions);
  }

  /** @return array<mixed> */
  public static function permissions(): array {
    return ['setColorMode' => ['access CiviCRM']] + parent::permissions();
  }

}
