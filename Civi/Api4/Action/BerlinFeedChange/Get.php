<?php

declare(strict_types = 1);

namespace Civi\Api4\Action\BerlinFeedChange;

use Civi\Api4\Generic\AbstractAction;
use Civi\Api4\Generic\Result;

/** Read the metadata of contact and site configuration changes, newest first. */
final class Get extends AbstractAction {

  /** @var int Number of changes to skip. */
  protected int $offset = 0;

  /** @var int Maximum number of changes to return. */
  protected int $limit = 20;

  /** @var string Date of the last entry in the preceding page. */
  protected ?string $beforeDate = NULL;

  /** @var string ID of that entry, for changes recorded in the same second. */
  protected ?string $beforeId = NULL;

  public function _run(Result $result): void {
    if ($this->limit < 1 || $this->offset < 0) {
      throw new \InvalidArgumentException('Expected a positive limit and a non-negative offset.');
    }
    if (($this->beforeDate === NULL) !== ($this->beforeId === NULL)) {
      throw new \InvalidArgumentException('Provide both beforeDate and beforeId for a feed cursor.');
    }
    $params = [1 => [$this->limit, 'Integer'], 2 => [$this->offset, 'Integer']];
    $cursor = '';
    if ($this->beforeDate !== NULL) {
      $cursor = 'AND (changes.modified_date < %3 OR (changes.modified_date = %3 AND changes.id < %4))';
      $params[3] = [$this->beforeDate, 'String'];
      $params[4] = [$this->beforeId, 'String'];
    }
    $history = implode(' UNION ALL ', History::sources());
    $targetAcl = self::contactAcl('target');
    $actorAcl = self::contactAcl('actor');
    $sql = "SELECT changes.id, changes.modified_date, actor.id AS actor_id, target.id AS contact_id, changes.kind, changes.action
      FROM ({$history}) changes
      LEFT JOIN civicrm_contact target ON target.id = changes.contact_id AND ({$targetAcl})
      LEFT JOIN civicrm_contact actor ON actor.id = changes.actor_id AND ({$actorAcl})
      WHERE (changes.contact_id IS NULL OR target.id IS NOT NULL) {$cursor}
      ORDER BY changes.modified_date DESC, changes.id DESC
      LIMIT %1 OFFSET %2";
    /** @var \CRM_Core_DAO $dao */
    $dao = \CRM_Core_DAO::executeQuery($sql, $params); // ckconform-ignore raw-sql -- APIv4 cannot page a UNION of history sources with shared contact ACLs.
    /** @var list<array{id: string, modified_date: string, actor_id: string|int|null, contact_id: string|int|null, kind: string, action: string}> $rows */
    $rows = $dao->fetchAll();
    foreach ($rows as $row) {
      $row['actor_id'] = is_numeric($row['actor_id']) ? (int) $row['actor_id'] : NULL;
      $row['contact_id'] = is_numeric($row['contact_id']) ? (int) $row['contact_id'] : NULL;
      $result[] = $row;
    }
  }

  private static function contactAcl(string $alias): string {
    $clauses = array_filter(\CRM_Contact_BAO_Contact::getSelectWhereClause($alias));
    return implode(' AND ', $clauses) ?: '1';
  }

}
