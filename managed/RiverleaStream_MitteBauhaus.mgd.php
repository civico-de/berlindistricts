<?php

declare(strict_types = 1);

use CRM_Berlindistricts_ExtensionUtil as E;

return [
  [
    'name' => 'RiverleaStream_MitteBauhaus',
    'entity' => 'RiverleaStream',
    'update' => 'always',
    'cleanup' => 'always',
    'params' => [
      'version' => 4,
      'values' => [
        'name' => 'mitte-bauhaus',
        'label' => E::ts('Mitte · Red'),
        'description' => E::ts('The Mitte theme in red, with light and dark modes.'),
        'is_reserved' => TRUE,
        'extension' => E::SHORT_NAME,
        'file_prefix' => 'streams/mitte-bauhaus/',
        'css_file' => '_main.css',
        'css_file_dark' => '_dark.css',
        'vars' => [],
      ],
      'match' => ['name'],
    ],
  ],
];
