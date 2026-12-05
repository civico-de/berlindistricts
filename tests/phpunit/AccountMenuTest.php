<?php

declare(strict_types = 1);

use Civi\Berlindistricts\AccountMenu;
use Civi\Test\CiviEnvBuilder;
use Civi\Test\HeadlessInterface;
use PHPUnit\Framework\TestCase;

/**
 * @group headless
 */
final class AccountMenuTest extends TestCase implements HeadlessInterface {

  public function setUpHeadless(): CiviEnvBuilder {
    return ck_headless()->apply();
  }

  public function testMovesOnlyPersonalActionsAndKeepsRestrictions(): void {
    $profile = ['attributes' => [
      'name' => 'My Account',
      'parentID' => 3,
      'url' => 'civicrm/my-account',
      'permission' => 'access CiviCRM',
    ]];
    $logout = ['attributes' => ['name' => 'Log out', 'url' => 'civicrm/logout?reset=1']];
    $home = ['attributes' => ['name' => 'CiviCRM Home']];
    $menu = [
      ['attributes' => ['name' => 'Search']],
      [
        'attributes' => ['name' => 'Home', 'active' => TRUE, 'permission' => 'access CiviCRM'],
        'child' => [$home, $profile, $logout],
      ],
    ];
    $subscriber = new AccountMenu();
    $subscriber->moveAccountLinks($menu);
    $subscriber->moveAccountLinks($menu);
    self::assertCount(3, $menu);
    self::assertSame([$home], $menu[1]['child']);
    self::assertSame('berlinnavAccount', $menu[2]['attributes']['name']);
    self::assertTrue($menu[2]['attributes']['active']);
    self::assertSame('access CiviCRM', $menu[2]['attributes']['permission']);
    unset($profile['attributes']['parentID']);
    self::assertSame([$profile, $logout], array_values($menu[2]['child']));
  }

  public function testHomeWithoutAccountLinkKeepsItsActions(): void {
    $menu = [['attributes' => ['name' => 'Home'], 'child' => [['attributes' => ['name' => 'Log out']]]]];
    $original = $menu;
    (new AccountMenu())->moveAccountLinks($menu);
    self::assertSame($original, $menu);
  }

}
