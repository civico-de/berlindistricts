<?php

declare(strict_types = 1);

use CRM_Berlindistricts_ExtensionUtil as E;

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
        'label' => E::ts('Neukölln · Magenta'),
        'description' => E::ts('The Neukölln theme in magenta, with light and dark modes.'),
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
