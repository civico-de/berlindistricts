<?php

declare(strict_types = 1);

use PHPUnit\Framework\TestCase;

/**
 * Each of the four dark-layer sources (core dark file, stream dark file, its
 * variables, its custom CSS) may be absent; the output ships to every backend page.
 */
final class DarkCssTest extends TestCase {

  public function testTheStreamNameIsRecordedInTheHeaderComment(): void {
    $css = _berlindistricts_compose_dark_css('thames', '', NULL);
    self::assertStringStartsWith('/* Berlin Districts dark layer: thames */', $css);
  }

  public function testAnUnknownStreamStillProducesAValidHeader(): void {
    $css = _berlindistricts_compose_dark_css('', '', NULL);
    self::assertStringStartsWith('/* Berlin Districts dark layer: ? */', $css);
  }

  /**
   * The color-scheme hint makes form controls and scrollbars dark; it must
   * survive every empty-input combination.
   */
  public function testTheColorSchemeHintIsAlwaysLast(): void {
    foreach ([NULL, [], ['css_file_dark_content' => 'body{}']] as $stream) {
      $css = _berlindistricts_compose_dark_css('thames', '', $stream);
      self::assertStringEndsWith(':root { color-scheme: dark; }', $css);
    }
  }

  public function testCorePiecesAppearInCascadeOrder(): void {
    $css = _berlindistricts_compose_dark_css('thames', '/*core*/', [
      'css_file_dark_content' => '/*stream*/',
      'custom_css_dark' => '/*custom*/',
    ]);
    self::assertLessThan(strpos($css, '/*stream*/'), strpos($css, '/*core*/'));
    self::assertLessThan(strpos($css, '/*custom*/'), strpos($css, '/*stream*/'));
  }

  public function testVariablesAreEmittedAsARootBlock(): void {
    $css = _berlindistricts_compose_dark_css('thames', '', [
      'vars_dark' => ['--crm-c-page-background' => '#111', '--crm-c-text' => '#eee'],
    ]);
    self::assertStringContainsString(":root {\n  --crm-c-page-background: #111;\n  --crm-c-text: #eee;\n}", $css);
  }

  public function testAnEmptyVariableSetEmitsNoRootBlock(): void {
    $css = _berlindistricts_compose_dark_css('thames', '', ['vars_dark' => []]);
    self::assertStringNotContainsString(':root {' . "\n", $css);
  }

  /**
   * vars_dark is a JSON column; interpolating an array would emit "Array".
   */
  public function testANonScalarVariableValueIsDroppedEntirely(): void {
    $css = _berlindistricts_compose_dark_css('thames', '', [
      'vars_dark' => ['--broken' => ['nested'], '--fine' => '#fff'],
    ]);
    self::assertStringNotContainsString('Array', $css);
    // Not "--broken: ;" either: an empty declaration is invalid CSS.
    self::assertStringNotContainsString('--broken', $css);
    self::assertStringContainsString('--fine: #fff;', $css);
  }

  /**
   * No usable variable means no ":root {}" block at all.
   */
  public function testAVariableSetWithNoUsableValuesEmitsNoRootBlock(): void {
    $css = _berlindistricts_compose_dark_css('thames', '', [
      'vars_dark' => ['--a' => ['x'], '--b' => (object) [], '--c' => FALSE, '--d' => TRUE],
    ]);
    self::assertStringNotContainsString(':root {' . "\n", $css);
    self::assertSame("/* Berlin Districts dark layer: thames */\n:root { color-scheme: dark; }", $css);
  }

  public function testNullPiecesDoNotLeaveBlankLines(): void {
    $css = _berlindistricts_compose_dark_css('thames', '', [
      'css_file_dark_content' => NULL,
      'custom_css_dark' => NULL,
    ]);
    self::assertStringNotContainsString("\n\n", $css);
  }

  public function testAStreamWithNothingDarkYieldsHeaderAndHintOnly(): void {
    $css = _berlindistricts_compose_dark_css('thames', '', []);
    self::assertSame("/* Berlin Districts dark layer: thames */\n:root { color-scheme: dark; }", $css);
  }

}
