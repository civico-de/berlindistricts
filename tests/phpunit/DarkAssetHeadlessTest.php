<?php

declare(strict_types = 1);

use Civi\Test\CiviEnvBuilder;
use Civi\Test\HeadlessInterface;
use Civi\Test\TransactionalInterface;
use PHPUnit\Framework\TestCase;

/**
 * Real-site half of the dark asset: the pieces fed into the assembly are the
 * ones riverlea ships for the active stream (DarkCssTest covers the assembly).
 *
 * @group headless
 */
final class DarkAssetHeadlessTest extends TestCase implements HeadlessInterface, TransactionalInterface {

  public function setUpHeadless(): CiviEnvBuilder {
    return ck_headless()->apply();
  }

  /**
   * Through core's AssetBuilder, which hands the hook unset (NULL) variables.
   *
   * @return array{string, string}
   *   The mime type and content the hook produced.
   */
  private function build(string $asset, string $stream): array {
    /** @var \Civi\Core\AssetBuilder $assetBuilder */
    $assetBuilder = \Civi::service('asset_builder');
    $rendered = $assetBuilder->render($asset, ['stream' => $stream]);
    return [$rendered['mimeType'], $rendered['content']];
  }

  /**
   * AssetBuilder invokes this hook for every asset in the system.
   */
  public function testAnotherExtensionsAssetIsNotTouched(): void {
    $mimeType = NULL;
    $content = NULL;
    berlindistricts_civicrm_buildAsset('crm-l10n.js', ['stream' => 'thames'], $mimeType, $content);
    self::assertSame([NULL, NULL], [$mimeType, $content]);
  }

  public function testTheAssetIsServedAsCssForTheRequestedStream(): void {
    [$mimeType, $content] = $this->build('berlindistricts-dark.css', 'thames');
    self::assertSame('text/css', $mimeType);
    self::assertStringStartsWith('/* Berlin Districts dark layer: thames */', $content);
    self::assertStringEndsWith(':root { color-scheme: dark; }', $content);
  }

  /**
   * Fails if riverlea moves or renames the file the hook reads.
   */
  public function testItCarriesRiverleasCoreDarkVariables(): void {
    [, $content] = $this->build('berlindistricts-dark.css', 'thames');
    $coreDark = file_get_contents(\Civi::resources()->getPath('riverlea', 'core/css/_dark.css'));
    self::assertNotFalse($coreDark);
    self::assertStringContainsString(trim($coreDark), $content);
  }

  /**
   * One stream's dark CSS must never be served under another stream's key.
   */
  public function testEachStreamGetsItsOwnDarkCss(): void {
    [, $thames] = $this->build('berlindistricts-dark.css', 'thames');
    [, $walbrook] = $this->build('berlindistricts-dark.css', 'walbrook');
    self::assertNotSame($thames, $walbrook);
    self::assertStringContainsString(
      trim((string) file_get_contents(\Civi::resources()->getPath('riverlea', 'streams/walbrook/_dark.css'))),
      $walbrook,
    );
  }

  /**
   * A stale URL can outlive its stream; core's dark layer alone keeps the page
   * readable instead of a 500 served as a stylesheet.
   */
  public function testAnUnknownStreamStillYieldsUsableCss(): void {
    [$mimeType, $content] = $this->build('berlindistricts-dark.css', 'no-such-stream');
    self::assertSame('text/css', $mimeType);
    self::assertStringStartsWith('/* Berlin Districts dark layer: no-such-stream */', $content);
    self::assertStringEndsWith(':root { color-scheme: dark; }', $content);
  }

}
