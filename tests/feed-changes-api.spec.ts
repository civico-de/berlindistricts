import { expect, test } from '@playwright/test';
import { cv } from '../scripts/lib/civi';

type Change = { id: string; modified_date: string };

function page(params: Record<string, unknown>): Change[] {
  const rows: unknown = JSON.parse(
    cv('--user=admin api4 BerlinFeedChange.get --in=json', {
      input: JSON.stringify(params),
    }),
  );
  function isChange(value: unknown): value is Change {
    return (
      typeof value === 'object' &&
      value !== null &&
      'id' in value &&
      typeof value.id === 'string' &&
      'modified_date' in value &&
      typeof value.modified_date === 'string'
    );
  }
  if (!Array.isArray(rows) || !rows.every(isChange))
    throw new Error('Invalid audit feed response.');
  return rows;
}

test('audit cursor returns the next change with only the permitted metadata', () => {
  const changes = page({ limit: 50 });
  expect(
    changes.length,
    'Run the demo fixtures to populate the contact change log',
  ).toBeGreaterThan(1);
  // A page boundary inside a timestamp exercises both parts of the cursor.
  const tie = changes.findIndex(
    (change, i) => change.modified_date === changes[i + 1]?.modified_date,
  );
  const index = Math.max(0, tie);
  const cursor = changes[index];
  const next = page({ limit: 1, beforeDate: cursor.modified_date, beforeId: cursor.id });
  expect(next.map((change) => change.id)).toEqual([changes[index + 1].id]);
  expect(Object.keys(cursor).sort()).toEqual([
    'action',
    'actor_id',
    'contact_id',
    'id',
    'kind',
    'modified_date',
  ]);
});

test('anonymous sessions cannot read the audit feed', () => {
  const status = cv(
    String.raw`ev 'try { civicrm_api4("BerlinFeedChange", "get", ["limit" => 1]); echo "allowed"; } catch (\Civi\API\Exception\UnauthorizedException) { echo "denied"; }'`,
  );
  expect(status.trim()).toBe('denied');
});
