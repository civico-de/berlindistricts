<?php

declare(strict_types = 1);

use Civi\Api4\BerlindistrictsPreference;
use Civi\Api4\Contact;
use Civi\Berlindistricts\ColorResources;
use Civi\Test\CiviEnvBuilder;
use Civi\Test\HeadlessInterface;
use Civi\Test\TransactionalInterface;
use PHPUnit\Framework\TestCase;

/**
 * @group headless
 */
final class ColorPreferenceHeadlessTest extends TestCase implements HeadlessInterface, TransactionalInterface {

  private ?int $user;

  public function setUpHeadless(): CiviEnvBuilder {
    return ck_headless()->apply();
  }

  protected function setUp(): void {
    parent::setUp();
    $this->user = CRM_Core_Session::getLoggedInContactID();
  }

  protected function tearDown(): void {
    CRM_Core_Session::singleton()->set('userID', $this->user);
    Civi::service('settings_manager')->flush();
    parent::tearDown();
  }

  private function signInAsFixture(): int {
    $id = (int) Contact::create(FALSE)
      ->addValue('contact_type', 'Individual')
      ->addValue('last_name', 'Preference fixture')
      ->execute()
      ->single()['id'];
    CRM_Core_Session::singleton()->set('userID', $id);
    return $id;
  }

  public function testApiMetadataDescribesTheRestrictedAction(): void {
    self::assertSame(['access CiviCRM'], BerlindistrictsPreference::permissions()['setColorMode']);
    self::assertContains('setColorMode', BerlindistrictsPreference::getActions(FALSE)->execute()->column('name'));
    self::assertCount(0, BerlindistrictsPreference::getFields(FALSE)->setAction('setColorMode')->execute());
    $setting = \Civi\Core\SettingsMetadata::getMetadata(['name' => ColorResources::SETTING])[ColorResources::SETTING];
    self::assertEquals(1, $setting['is_contact']);
    self::assertEquals(0, $setting['is_domain']);
    self::assertSame(['auto', 'light', 'dark'], array_keys($setting['options']));
  }

  public function testTwoAccountsKeepIndependentPreferences(): void {
    $id = $this->signInAsFixture();
    self::assertSame('auto', ColorResources::currentColorMode());
    foreach (['dark' => 'all', 'light' => 'not all', 'auto' => '(prefers-color-scheme: dark)'] as $mode => $media) {
      $result = BerlindistrictsPreference::setColorMode(FALSE)->setMode($mode)->execute()->single();
      self::assertSame(['mode' => $mode, 'media' => $media], $result);
    }
    BerlindistrictsPreference::setColorMode(FALSE)->setMode('dark')->execute();
    $this->signInAsFixture();
    self::assertSame('auto', ColorResources::currentColorMode());
    Civi::service('settings_manager')->flush();
    CRM_Core_Session::singleton()->set('userID', $id);
    self::assertSame('dark', ColorResources::currentColorMode());
  }

  public function testTheAccountMenuReadsAnExistingBerlinNavPreference(): void {
    $id = $this->signInAsFixture();
    \Civi::contactSettings($id)->set('berlinnav_color_mode', 'dark');
    \Civi::service('settings_manager')->flush();
    self::assertSame('dark', ColorResources::currentColorMode());
  }

  public function testUnsupportedModesAreRejected(): void {
    $this->signInAsFixture();
    $this->expectException(CRM_Core_Exception::class);
    $this->expectExceptionMessage('Choose auto, light or dark');
    BerlindistrictsPreference::setColorMode(FALSE)->setMode('unknown')->execute();
  }

  public function testAnonymousVisitorsUseSystemAndCannotWrite(): void {
    CRM_Core_Session::singleton()->set('userID', NULL);
    self::assertSame('auto', ColorResources::currentColorMode());
    $this->expectException(CRM_Core_Exception::class);
    $this->expectExceptionMessage('A signed-in account is required');
    BerlindistrictsPreference::setColorMode(FALSE)->setMode('dark')->execute();
  }

  public function testCallerCannotChooseAContact(): void {
    $other = $this->signInAsFixture();
    $this->signInAsFixture();
    $this->expectException(CRM_Core_Exception::class);
    $this->expectExceptionMessage('Unknown api parameter: contactId');
    civicrm_api4('BerlindistrictsPreference', 'setColorMode', ['mode' => 'dark', 'contactId' => $other]);
  }

}
