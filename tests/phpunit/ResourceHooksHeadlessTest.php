<?php

declare(strict_types = 1);

use Civi\Test\CiviEnvBuilder;
use Civi\Test\HeadlessInterface;
use Civi\Test\TransactionalInterface;
use PHPUnit\Framework\TestCase;

/**
 * Sidebar resources follow the core menu and dark styles follow the page theme.
 *
 * @group headless
 */
final class ResourceHooksHeadlessTest extends TestCase implements HeadlessInterface, TransactionalInterface {

  public function setUpHeadless(): CiviEnvBuilder {
    return ck_headless()->apply();
  }

  protected function setUp(): void {
    parent::setUp();
    $this->activateTheme('thames');
  }

  /**
   * Regions are process statics and Themes caches the theme key, so switching
   * themes needs a fresh container (which also empties html-header).
   */
  private function activateTheme(string $themeKey): void {
    \Civi::settings()->set('theme_backend', $themeKey);
    \Civi::reset();
    \CRM_Core_Config::singleton()->userFrameworkFrontend = FALSE;
  }

  /**
   * @return array<string, array<string, mixed>>
   */
  private function headerSnippets(): array {
    $all = [];
    foreach (\CRM_Core_Region::instance('html-header')->getAll() as $name => $snippet) {
      // Every region is constructed with an empty 'default' placeholder.
      if ($name === 'default') {
        continue;
      }

      $all[$name] = $snippet;
    }
    return $all;
  }

  /** @param list<string> $list */
  private function callHook(string $region = 'html-header', array $list = ['js/crm.menubar.js']): void {
    berlindistricts_civicrm_coreResourceList($list, $region);
  }

  public function testOnlyTheHeadRegionIsTouched(): void {
    $this->callHook('page-header');
    self::assertSame([], $this->headerSnippets());
  }

  public function testPublicPageWithoutMenuAddsNoResources(): void {
    \CRM_Core_Config::singleton()->userFrameworkFrontend = TRUE;
    $this->callHook(list: []);
    self::assertSame([], $this->headerSnippets());
  }

  public function testPublicPageWithMenuKeepsTheFrontendColorMode(): void {
    \CRM_Core_Config::singleton()->userFrameworkFrontend = TRUE;
    $this->callHook();
    $snippets = $this->headerSnippets();
    self::assertArrayHasKey('berlindistricts:css/navigation.css', $snippets);
    self::assertArrayHasKey('berlindistricts:js/navigation.js', $snippets);
    self::assertNull($this->findSnippet($snippets, 'id="berlinnav-dark"'));
  }

  public function testBackendWithoutMenuOnlyAddsDarkStyles(): void {
    $this->callHook(list: []);
    $snippets = $this->headerSnippets();
    self::assertArrayNotHasKey('berlindistricts:css/navigation.css', $snippets);
    self::assertNotNull($this->findSnippet($snippets, 'id="berlinnav-dark"'));
  }

  public function testTheBackendGetsTheStylesheetAndTheScript(): void {
    $this->callHook();
    $names = array_keys($this->headerSnippets());
    self::assertContains('berlindistricts:css/navigation.css', $names);
    self::assertContains('berlindistricts:js/navigation.js', $names);
  }

  public function testTheDistrictThemeAndSidebarLoadTogether(): void {
    $this->activateTheme('prenzlauerberg-atelier');
    $this->callHook();
    $snippets = $this->headerSnippets();
    self::assertArrayHasKey('berlindistricts:css/navigation.css', $snippets);
    self::assertArrayHasKey('berlindistricts:js/navigation.js', $snippets);
    self::assertContains(
      \Civi::resources()->getUrl('berlindistricts', 'streams/prenzlauerberg/fonts.css'),
      array_column($snippets, 'styleUrl'),
    );
    self::assertNotNull($this->findSnippet($snippets, 'id="berlinnav-dark"'));
  }

  /**
   * Ordered after the stylesheet, the navigation would flash the horizontal
   * layout on every page load.
   */
  public function testThePrePaintScriptIsOrderedBeforeTheStylesheet(): void {
    $this->callHook();
    $snippets = $this->headerSnippets();
    $prePaint = $this->findSnippet($snippets, 'berlinnav-vertical');
    self::assertNotNull($prePaint, 'no snippet sets the berlinnav-vertical class');
    self::assertLessThan(
      $snippets['berlindistricts:css/navigation.css']['weight'],
      $prePaint['weight'],
    );
    // Collapsed state is restored pre-paint too, so it does not expand-then-collapse.
    self::assertStringContainsString('berlinnav.collapsed', $prePaint['script']);
  }

  /**
   * Below 768px core's mobile menu stays in charge.
   */
  public function testTheVerticalLayoutIsGatedOnDesktopWidth(): void {
    $this->callHook();
    $prePaint = $this->findSnippet($this->headerSnippets(), 'berlinnav-vertical');
    self::assertNotNull($prePaint);
    self::assertStringContainsString('min-width: 768px', $prePaint['script']);
  }

  public function testTheDarkStylesheetFollowsTheSystemForANewAccount(): void {
    $this->callHook();
    $link = $this->findSnippet($this->headerSnippets(), 'id="berlinnav-dark"');
    self::assertNotNull($link);
    self::assertStringContainsString('media="(prefers-color-scheme: dark)"', $link['markup']);
    self::assertStringContainsString('data-color-mode="auto"', $link['markup']);
  }

  public function testTheHeaderIncludesTheSavedMediaBeforeRendering(): void {
    $id = \Civi\Api4\Contact::create(FALSE)
      ->addValue('contact_type', 'Individual')
      ->addValue('last_name', 'Color preference fixture')
      ->execute()
      ->single()['id'];
    $user = \CRM_Core_Session::getLoggedInContactID();
    try {
      \CRM_Core_Session::singleton()->set('userID', $id);
      \Civi\Api4\BerlindistrictsPreference::setColorMode(FALSE)->setMode('dark')->execute();
      $this->callHook();
      $link = $this->findSnippet($this->headerSnippets(), 'id="berlinnav-dark"');
      self::assertNotNull($link);
      self::assertStringContainsString('media="all" data-color-mode="dark"', $link['markup']);
    }
    finally {
      \CRM_Core_Session::singleton()->set('userID', $user);
    }
  }

  public function testOnlyBackendRiverleaAssetsUseTheLightBase(): void {
    foreach ([FALSE => 'light', TRUE => 'inherit'] as $frontend => $expected) {
      $asset = 'river.css';
      $params = ['is_frontend' => (bool) $frontend, 'dark_mode' => 'inherit'];
      \CRM_Utils_Hook::getAssetUrl($asset, $params);
      self::assertSame($expected, $params['dark_mode']);
    }
    $asset = 'other.css';
    $params = ['is_frontend' => FALSE, 'dark_mode' => 'dark'];
    \CRM_Utils_Hook::getAssetUrl($asset, $params);
    self::assertSame('dark', $params['dark_mode']);
  }

  public function testOptionalRiverleaControlsDoNotOverrideTheAccountPreference(): void {
    \Civi::settings()->set('riverlea_user_controls_backend', ['dark-mode']);
    $bundle = new \CRM_Core_Resources_Bundle('coreResources');
    $bundle->addScriptFile('berlindistricts', 'js/navigation.js');
    $event = \Civi\Core\Event\GenericHookEvent::create(['bundle' => $bundle]);
    $dispatcher = new \Civi\Core\CiviEventDispatcher();
    $dispatcher->addSubscriberServiceMap('riverlea.style_loader', \Civi\Riverlea\StyleLoader::getSubscribedEvents());
    $dispatcher->dispatch('hook_civicrm_alterBundle', $event);
    self::assertContains(
      ['riverlea', 'elements/civi-riverlea-user-controls.js'],
      array_column($bundle->getAll(), 'scriptFile'),
    );
    $dispatcher->addSubscriberServiceMap(
      'berlindistricts.color_resources',
      \Civi\Berlindistricts\ColorResources::getSubscribedEvents(),
    );
    $dispatcher->dispatch('hook_civicrm_alterBundle', $event);
    $resources = $bundle->getAll();
    self::assertContains(['berlindistricts', 'js/navigation.js'], array_column($resources, 'scriptFile'));
    self::assertNotContains(
      ['riverlea', 'elements/civi-riverlea-user-controls.js'],
      array_column($resources, 'scriptFile'),
    );
    self::assertNotContains(
      ['riverlea', 'elements/civi-riverlea-user-controls.css'],
      array_column($resources, 'styleFile'),
    );
  }

  /**
   * modified_date does not move when a mounted CSS file is edited, so the URL
   * must carry the real file mtimes.
   */
  public function testTheDarkAssetUrlIsKeyedOnTheRealFileMtimes(): void {
    $stream = \Civi\Api4\RiverleaStream::get(FALSE)
      ->addWhere('name', '=', 'thames')
      ->addSelect('modified_date')
      ->execute()
      ->single();
    $expected = \Civi::service('asset_builder')->getUrl('berlindistricts-dark.css', [
      'stream' => 'thames',
      'm' => implode('-', [
        (string) ($stream['modified_date'] ?? ''),
        (string) filemtime(\Civi::resources()->getPath('riverlea', 'core/css/_dark.css')),
        (string) filemtime(\Civi::resources()->getPath('riverlea', 'streams/thames/_dark.css')),
      ]),
    ]);

    $this->callHook();
    $link = $this->findSnippet($this->headerSnippets(), 'id="berlinnav-dark"');
    self::assertNotNull($link);
    self::assertStringContainsString('href="' . htmlspecialchars($expected) . '"', $link['markup']);
  }

  /**
   * Switching the theme must not leave the previous stream's URL cached.
   */
  public function testTheDarkAssetUrlIsPerStream(): void {
    $this->callHook();
    $thames = $this->findSnippet($this->headerSnippets(), 'id="berlinnav-dark"');

    $this->activateTheme('walbrook');
    $this->callHook();
    $walbrook = $this->findSnippet($this->headerSnippets(), 'id="berlinnav-dark"');

    self::assertNotNull($thames);
    self::assertNotNull($walbrook);
    self::assertNotSame($thames['markup'], $walbrook['markup']);
  }

  /**
   * Greenwich is a theme but not a riverlea stream: no dark layer to manage.
   */
  public function testANonRiverleaThemeGetsTheSidebarButNoDarkLayer(): void {
    $this->activateTheme('greenwich');
    $this->callHook();
    $snippets = $this->headerSnippets();
    self::assertArrayHasKey('berlindistricts:css/navigation.css', $snippets);
    self::assertNull($this->findSnippet($snippets, 'id="berlinnav-dark"'));
  }

  /**
   * @param array<string, array<string, mixed>> $snippets
   *
   * @return array<string, mixed>|null
   */
  private function findSnippet(array $snippets, string $needle): ?array {
    foreach ($snippets as $snippet) {
      $haystack = ($snippet['script'] ?? '') . ($snippet['markup'] ?? '');
      if (is_string($haystack) && $haystack !== '' && str_contains($haystack, $needle)) {
        return $snippet;
      }
    }
    return NULL;
  }

}
