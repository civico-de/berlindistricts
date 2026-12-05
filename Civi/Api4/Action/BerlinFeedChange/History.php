<?php

declare(strict_types = 1);

namespace Civi\Api4\Action\BerlinFeedChange;

/** Project the native contact and detailed audit logs onto the feed's metadata fields. */
final class History {

  private const LOG_TABLES = [
    'log_civicrm_contact' => 'contact',
    'log_civicrm_setting' => 'settings',
    'log_civicrm_option_group' => 'optionGroup',
    'log_civicrm_option_value' => 'option',
    'log_civicrm_custom_group' => 'customGroup',
    'log_civicrm_custom_field' => 'customField',
  ];

  /** @return array<string,string> */
  public static function sources(): array {
    $sources = [
      'basic' => "SELECT CONCAT('basic-', id) AS id, modified_date,
      NULLIF(modified_id, entity_id) AS actor_id, entity_id AS contact_id, 'contact' AS kind, 'change' AS action
      FROM civicrm_log WHERE entity_table = 'civicrm_contact' AND modified_date IS NOT NULL",
    ];
    if (!\Civi::settings()->get('logging')) {
      return $sources;
    }
    $schema = new \CRM_Logging_Schema();
    if (!$schema->isEnabled()) {
      throw new \RuntimeException('Detailed logging is configured but its tables or triggers are unavailable.');
    }
    /** @var string $dsn */
    $dsn = constant(defined('CIVICRM_LOGGING_DSN') ? 'CIVICRM_LOGGING_DSN' : 'CIVICRM_DSN');
    /** @var array{database:string} $connection */
    $connection = \DB::parseDSN(\CRM_Utils_SQL::autoSwitchDSN($dsn));
    $database = str_replace('`', '``', $connection['database']);
    $tables = $schema->getLogTableNames();
    foreach (self::LOG_TABLES as $table => $kind) {
      if (!in_array($table, $tables, TRUE)) {
        continue;
      }
      $sources[$table] = self::detailedQuery($database, $table, $kind);
    }
    if (isset($sources['log_civicrm_contact'])) {
      // Preserve the basic history that predates the first detailed contact snapshot.
      $sources['basic'] .= " AND modified_date < (SELECT MIN(log_date) FROM `{$database}`.`log_civicrm_contact`)";
    }
    return $sources;
  }

  private static function detailedQuery(string $database, string $table, string $kind): string {
    $contact = $kind === 'contact' ? 'id' : 'NULL';
    $where = "log_action IN ('Insert', 'Update', 'Delete')";
    if ($table === 'log_civicrm_setting') {
      $domain = (int) \CRM_Core_Config::domainID();
      $where .= " AND contact_id IS NULL AND (domain_id IS NULL OR domain_id = {$domain})";
    }
    // Core's log has no primary key. Identical metadata in one request represents one feed entry.
    return "SELECT DISTINCT SHA2(CONCAT_WS('|', '{$table}', id, UNIX_TIMESTAMP(log_date), COALESCE(log_conn_id, ''), COALESCE(log_user_id, 0), log_action), 256) AS id,
      log_date AS modified_date, log_user_id AS actor_id, {$contact} AS contact_id, '{$kind}' AS kind, LOWER(log_action) AS action
      FROM `{$database}`.`{$table}` WHERE {$where}";
  }

}
