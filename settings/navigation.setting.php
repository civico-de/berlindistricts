<?php

declare(strict_types = 1);

use CRM_Berlindistricts_ExtensionUtil as E;

return [
  'berlinnav_color_mode' => [
    'group_name' => 'Berlin Districts',
    'group' => 'berlindistricts',
    'name' => 'berlinnav_color_mode',
    'type' => 'String',
    'default' => 'auto',
    'options' => ['auto' => E::ts('System'), 'light' => E::ts('Light'), 'dark' => E::ts('Dark')],
    'title' => E::ts('Backend color mode'),
    'is_domain' => 0,
    'is_contact' => 1,
  ],
];
