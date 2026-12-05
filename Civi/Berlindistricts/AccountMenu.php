<?php

declare(strict_types = 1);

namespace Civi\Berlindistricts;

use Civi\Core\Service\AutoService;
use CRM_Berlindistricts_ExtensionUtil as E;
use Symfony\Component\EventDispatcher\EventSubscriberInterface;

/**
 * @service berlindistricts.account_menu
 */
final class AccountMenu extends AutoService implements EventSubscriberInterface {

  public static function getSubscribedEvents(): array {
    // Standalone Users supplies the current user's account link in its navigation hook.
    return ['&hook_civicrm_navigationMenu' => ['moveAccountLinks', -1000]];
  }

  /**
   * @param array<int, array{attributes: array<string, mixed>, child?: array<int, array{attributes: array<string, mixed>}>}> $menu
   */
  public function moveAccountLinks(array &$menu): void {
    foreach ($menu as $key => $home) {
      if (($home['attributes']['name'] ?? NULL) !== 'Home') {
        continue;
      }
      $actions = [];
      foreach ($home['child'] ?? [] as $id => $child) {
        $name = $child['attributes']['name'] ?? NULL;
        if ($name === 'My Account' || $name === 'Log out') {
          $actions[$name] = $child;
          unset($actions[$name]['attributes']['parentID'], $home['child'][$id]);
        }
      }
      if (!isset($actions['My Account'])) {
        return;
      }
      $menu[$key] = $home;
      $menu[] = [
        'attributes' =>
          [
            'name' => 'berlinnavAccount',
            'label' => E::ts('Account'),
            'icon' => 'crm-i fa-user-circle',
          ] + array_intersect_key($home['attributes'], array_flip(['active', 'permission', 'operator'])),
        'child' => array_values($actions),
      ];
      return;
    }
  }

}
