<?php

declare(strict_types = 1);

use CRM_Berlinstreams_ExtensionUtil as E;

return [
  [
    'name' => 'RiverleaStream_NeukoellnClub',
    'entity' => 'RiverleaStream',
    'update' => 'always',
    'cleanup' => 'always',
    'params' => [
      'version' => 4,
      'values' => [
        'name' => 'neukoelln-club',
        'label' => E::ts('Neukölln Club'),
        'description' => E::ts('Neo-brutalist theme (Club variant). Hot magenta accent, Berlin nightlife energy.'),
        'is_reserved' => TRUE,
        'extension' => E::SHORT_NAME,
        'file_prefix' => 'streams/neukoelln-club/',
        'css_file' => '_main.css',
        'css_file_dark' => '_dark.css',
        'vars' => [],
      ],
      'match' => ['name'],
    ],
  ],
];
