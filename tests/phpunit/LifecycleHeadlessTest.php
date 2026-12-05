<?php

declare(strict_types = 1);

use Civi\Test\CiviEnvBuilder;
use Civi\Test\HeadlessInterface;
use Civi\Test\TransactionalInterface;
use PHPUnit\Framework\TestCase;

/**
 * Extension lifecycle and Riverlea configuration ownership.
 *
 * @group headless
 */
final class LifecycleHeadlessTest extends TestCase implements HeadlessInterface, TransactionalInterface {

  private const SETTING = 'riverlea_dark_mode_backend';

  public function setUpHeadless(): CiviEnvBuilder {
    return ck_headless()->apply();
  }

  protected function setUp(): void {
    parent::setUp();
    // The settings bag caches per process; the rollback between tests only
    // undoes the DB rows.
    \Civi::service('settings_manager')->flush();
  }

  public function testInstallSelectsSageForTheBackendAndKeepsTheExplicitFrontendTheme(): void {
    \Civi::settings()->set('theme_backend', 'minetta');
    \Civi::settings()->set('theme_frontend', 'walbrook');
    berlindistricts_civicrm_postInstall();
    self::assertSame('mitte-galerie', \Civi::settings()->get('theme_backend'));
    self::assertSame('walbrook', \Civi::settings()->get('theme_frontend'));
  }

  public function testTheAdministratorKeepsTheirRiverleaSettingsAcrossEnableAndDisable(): void {
    \Civi::settings()->set(self::SETTING, 'dark');
    \Civi::settings()->set('riverlea_user_controls_backend', ['dark-mode']);
    $mapper = \CRM_Extension_System::singleton()->getMapper();
    $manager = new \CRM_Extension_Manager_Module($mapper);
    $info = $mapper->keyToInfo('berlindistricts');
    $manager->onPreEnable($info);
    $manager->onPreDisable($info);
    self::assertSame('dark', \Civi::settings()->get(self::SETTING));
    self::assertSame(['dark-mode'], \Civi::settings()->get('riverlea_user_controls_backend'));
  }

}
