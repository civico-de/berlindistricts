<?php

declare(strict_types = 1);

return [
  'js' => [
    'ang/berlinActivityFeed.js',
    'ang/berlinActivityFeed/*.js',
  ],
  'afreactFallback' => 'js/afreact/berlin-feed.json',
  'css' => ['ang/berlinActivityFeed/feed.css'],
  'partials' => ['ang/berlinActivityFeed'],
  'requires' => ['api4'],
  'exports' => ['berlin-activity-feed' => 'E'],
];
