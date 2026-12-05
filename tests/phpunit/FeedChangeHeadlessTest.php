<?php

declare(strict_types = 1);

use Civi\Api4\BerlinFeedChange;
use Civi\Test\CiviEnvBuilder;
use Civi\Test\HeadlessInterface;
use PHPUnit\Framework\TestCase;

/**
 * @group headless
 */
final class FeedChangeHeadlessTest extends TestCase implements HeadlessInterface {

  public function setUpHeadless(): CiviEnvBuilder {
    return ck_headless()->apply();
  }

  public function testTheFeedExposesOnlyChangeMetadata(): void {
    $fields = BerlinFeedChange::getFields(FALSE)->setAction('get')->execute()->indexBy('name');
    self::assertEqualsCanonicalizing(
      ['id', 'modified_date', 'actor_id', 'contact_id', 'kind', 'action'],
      $fields->column('name'),
    );
    self::assertSame('String', $fields['id']['data_type']);
    self::assertSame('Timestamp', $fields['modified_date']['data_type']);
    self::assertSame('Contact', $fields['actor_id']['fk_entity']);
    self::assertSame('Contact', $fields['contact_id']['fk_entity']);
  }

  /**
   * @dataProvider incompleteCursors
   */
  public function testRejectsAnIncompleteCursor(?string $date, ?string $id): void {
    $this->expectException(InvalidArgumentException::class);
    $this->expectExceptionMessage('Provide both beforeDate and beforeId');
    BerlinFeedChange::get(FALSE)->setBeforeDate($date)->setBeforeId($id)->execute();
  }

  public static function incompleteCursors(): array {
    return [['2026-01-01 10:00:00', NULL], [NULL, 'basic-1']];
  }

}
