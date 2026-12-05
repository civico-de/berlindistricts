<?php

declare(strict_types = 1);

use CRM_Berlindistricts_ExtensionUtil as E;

return [
  [
    'name' => 'RiverleaStream_MitteGalerie',
    'entity' => 'RiverleaStream',
    'update' => 'always',
    'cleanup' => 'always',
    'params' => [
      'version' => 4,
      'values' => [
        'name' => 'mitte-galerie',
        'label' => E::ts('Mitte · Sage'),
        'description' => E::ts('The Mitte theme in sage, with light and dark modes.'),
        'is_reserved' => TRUE,
        'extension' => E::SHORT_NAME,
        'file_prefix' => 'streams/mitte-galerie/',
        'css_file' => '_main.css',
        'css_file_dark' => '_dark.css',
        'vars' => [],
      ],
      'match' => ['name'],
    ],
  ],
];
