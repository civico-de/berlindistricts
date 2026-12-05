<?php

declare(strict_types = 1);

// Run with "cv scr" so only the selected CiviCRM site's database is updated.
if (PHP_SAPI !== 'cli' || !class_exists('Civi')) {
  throw new RuntimeException('Run this script with cv scr.');
}
$mode = $argv[1] ?? 'check';
if (!in_array($mode, ['check', 'apply'], TRUE) || count($argv) > 2) {
  throw new InvalidArgumentException('Expected check or apply.');
}

$oldKey = 'berlinstreams';
$newKey = 'berlindistricts';
$container = CRM_Extension_System::singleton()->getFullContainer();
$container->refresh();
$location = $container->getPath($newKey);
$package = dirname(__DIR__);
if (!is_string($location) || realpath($location) !== $package || !is_readable($package . '/' . $newKey . '.php')) {
  throw new RuntimeException('Stage the complete Berlin Districts package in the extension directory first.');
}
$info = CRM_Extension_Info::loadFromFile($package . '/info.xml');
if ($info->key !== $newKey || $info->file !== $newKey) {
  throw new RuntimeException('The staged package has an unexpected extension key or entry point.');
}

CRM_Core_Transaction::create()->run(static function () use ($oldKey, $newKey, $info, $mode): void {
  $keys = [1 => [$oldKey, 'String'], 2 => [$newKey, 'String']];
  /** @var CRM_Core_DAO $registrations */
  $registrations = CRM_Core_DAO::executeQuery( // ckconform-ignore raw-sql -- FOR UPDATE locks both keys across preflight and transfer.
    'SELECT full_name FROM civicrm_extension WHERE full_name IN (%1, %2) FOR UPDATE',
    $keys,
  );
  $registry = array_column($registrations->fetchAll(), 'full_name');
  $counts = [];
  foreach ([$oldKey, $newKey] as $key) {
    /** @var int|numeric-string $managed */
    $managed = CRM_Utils_SQL_Select::from('civicrm_managed')
      ->select('COUNT(*)')
      ->where('module = @key', ['key' => $key])
      ->execute()
      ->fetchValue();
    /** @var int|numeric-string $streams */
    $streams = CRM_Utils_SQL_Select::from('civicrm_riverlea_stream')
      ->select('COUNT(*)')
      ->where('extension = @key', ['key' => $key])
      ->execute()
      ->fetchValue();
    $counts[$key] = $managed + $streams;
    printf(
      "%s: registrations=%d, managed=%d, streams=%d\n",
      $key,
      (int) in_array($key, $registry, TRUE),
      $managed,
      $streams,
    );
  }
  if (count($registry) !== 1) {
    throw new RuntimeException('Expected exactly one installed registration across both keys.');
  }
  // Every managed palette must still identify its own Riverlea stream.
  $invalidLinks = CRM_Core_DAO::singleValueQuery( // ckconform-ignore raw-sql -- Managed entity IDs are polymorphic and have no foreign key to Riverlea.
    "SELECT COUNT(*) FROM civicrm_managed m
     LEFT JOIN civicrm_riverlea_stream s ON s.id = m.entity_id
     WHERE m.module IN (%1, %2) AND m.entity_type = 'RiverleaStream' AND (
       s.id IS NULL OR NOT (s.extension <=> m.module) OR
       (LEFT(m.name, 15) = 'RiverleaStream_' AND NOT (LOWER(m.name) <=> CONCAT('riverleastream_', LOWER(REPLACE(s.name, '-', '')))))
     )",
    $keys,
  );
  if ($invalidLinks) {
    throw new RuntimeException(
      "Invalid managed palette links: {$invalidLinks}. Check their stream IDs, names and owning extension.",
    );
  }
  // An administrator may have added unmanaged streams that use this package's assets.
  /** @var CRM_Core_DAO $links */
  $links = CRM_Core_DAO::executeQuery( // ckconform-ignore raw-sql -- The inverse managed link distinguishes user-added streams from damaged ownership.
    "SELECT s.name, s.extension, m.module FROM civicrm_riverlea_stream s
     LEFT JOIN civicrm_managed m ON m.entity_id = s.id AND m.entity_type = 'RiverleaStream'
     WHERE s.extension IN (%1, %2)",
    $keys,
  );
  /** @var list<string> $packagePalettes */
  $packagePalettes = require dirname(__DIR__) . '/streams/palette-order.php';
  /** @var list<array{name: ?string, extension: string, module: ?string}> $streams */
  $streams = $links->fetchAll();
  foreach ($streams as $link) {
    if (
      $link['module'] !== $link['extension']
      && (
        $link['module'] !== NULL
        || in_array($link['name'], $packagePalettes, TRUE)
      )
    ) {
      throw new RuntimeException('An installed stream is missing its expected managed owner.');
    }
  }
  if ($registry[0] === $newKey && !$counts[$oldKey]) {
    echo "Berlin Districts is already registered.\n";
    return;
  }
  if ($registry[0] !== $oldKey || $counts[$newKey]) {
    throw new RuntimeException('Mixed ownership. Resolve the conflicting records before applying the migration.');
  }
  if ($mode === 'check') {
    echo "Ready to migrate.\n";
    return;
  }
  CRM_Core_DAO::executeQuery('UPDATE civicrm_managed SET module = %2 WHERE module = %1', $keys); // ckconform-ignore raw-sql -- Reconciliation would replace managed IDs during transfer.
  CRM_Core_DAO::executeQuery('UPDATE civicrm_riverlea_stream SET extension = %2 WHERE extension = %1', $keys); // ckconform-ignore raw-sql -- Transfer stream ownership together with its managed record.
  CRM_Core_DAO::executeQuery( // ckconform-ignore raw-sql -- The extension lifecycle API cannot rename an installed registration.
    'UPDATE civicrm_extension SET full_name = %2, file = %2, name = %3, label = %4 WHERE full_name = %1',
    $keys + [3 => [$info->name, 'String'], 4 => [$info->label, 'String']],
  );
});
if ($mode === 'apply') {
  echo "Run cv flush before resuming the site.\n";
}
