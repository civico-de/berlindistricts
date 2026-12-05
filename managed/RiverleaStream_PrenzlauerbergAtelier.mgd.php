<?php

declare(strict_types = 1);

use CRM_Berlindistricts_ExtensionUtil as E;

return [
  [
    'name' => 'RiverleaStream_PrenzlauerbergAtelier',
    'entity' => 'RiverleaStream',
    'update' => 'always',
    'cleanup' => 'always',
    'params' => [
      'version' => 4,
      'values' => [
        'name' => 'prenzlauerberg-atelier',
        'label' => E::ts('Prenzlauer Berg · Violet'),
        'description' => E::ts('The Prenzlauer Berg theme in violet, with light and dark modes.'),
        'is_reserved' => TRUE,
        'extension' => E::SHORT_NAME,
        'file_prefix' => 'streams/prenzlauerberg-atelier/',
        'css_file' => '_main.css',
        'css_file_dark' => '_dark.css',
        'vars' => [],
      ],
      'match' => ['name'],
    ],
  ],
];
