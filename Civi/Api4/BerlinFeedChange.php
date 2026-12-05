<?php

declare(strict_types = 1);

namespace Civi\Api4;

use Civi\Api4\Action\BerlinFeedChange\Get;

final class BerlinFeedChange extends Generic\AbstractEntity {

  public static function getFields(bool $checkPermissions = TRUE): Generic\BasicGetFieldsAction {
    $fields = static fn (): array => [
      ['name' => 'id', 'data_type' => 'String'],
      ['name' => 'modified_date', 'data_type' => 'Timestamp'],
      ['name' => 'actor_id', 'data_type' => 'Integer', 'fk_entity' => 'Contact'],
      ['name' => 'contact_id', 'data_type' => 'Integer', 'fk_entity' => 'Contact'],
      ['name' => 'kind', 'data_type' => 'String'],
      ['name' => 'action', 'data_type' => 'String'],
    ];
    return (new Generic\BasicGetFieldsAction(self::getEntityName(), __FUNCTION__, $fields))
      ->setCheckPermissions($checkPermissions);
  }

  public static function get(bool $checkPermissions = TRUE): Get {
    return (new Get(self::getEntityName(), __FUNCTION__))->setCheckPermissions($checkPermissions);
  }

  /** @return array<mixed> */
  public static function permissions(): array {
    return ['get' => ['access CiviCRM', 'administer CiviCRM', 'view all contacts']] + parent::permissions();
  }

}
