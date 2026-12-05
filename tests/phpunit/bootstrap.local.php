<?php

/**
 * DarkCssTest calls _berlindistricts_compose_dark_css() without a booted CiviCRM,
 * so berlindistricts.php must be loaded here regardless of test order.
 */

declare(strict_types = 1);

require_once __DIR__ . '/../../berlindistricts.php';
