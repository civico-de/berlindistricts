import { expect, test } from 'bun:test';
import { runInNewContext } from 'node:vm';
import { readFileSync } from 'node:fs';

const code = readFileSync(new URL('../ang/berlinActivityFeed/data.js', import.meta.url), 'utf8');
const contribution = { id: 8, 'activity_type_id:name': 'Contribution', 'activity_type_id:label': 'Contribution',
  'status_id:name': 'Completed', source_record_id: 14, source_contact_id: 1, activity_date_time: '2026-12-01 10:00:00' };

function service(overrides, hidden = []) {
  let factory;
  const calls = [];
  runInNewContext(code, { angular: {module: () => ({factory: (_name, declaration) => { factory = declaration.at(-1); }})} });
  const reader = factory(async (entity, action, params) => {
    calls.push({entity, action, params});
    if (action === 'getActions') return hidden.includes(entity) ? [] : [{name: 'get'}];
    if (overrides[entity]) return overrides[entity](params);
    return [];
  });
  return {reader, calls};
}

test('financial sentences use the authorized contribution and beneficiary, independently of who entered it', async () => {
  const {reader} = service({
    Activity: p => p.where[3][1] === '=' ? [contribution] : [],
    Contribution: () => [{id: 14, contact_id: 2, total_amount: 70, currency: 'EUR', 'financial_type_id.name': 'Donation', 'contribution_status_id:name': 'Completed'}],
    Contact: () => [{id: 1, display_name: 'Erfassung'}, {id: 2, display_name: 'Beispiel'}],
  });
  const [entry] = await reader.load('money', 0, 20);
  expect(entry.parts).toEqual([{text: 'Beispiel', contactId: 2}, {text: ' hat 70 Euro gespendet.'}]);
});

test('missing financial or contact access never invents a donor or includes the financial subject', async () => {
  const {reader, calls} = service({Activity: p => p.where[3][1] === '=' ? [{...contribution, subject: 'internal amount'}] : []},
    ['Contribution', 'Contact', 'BerlinFeedChange']);
  const [entry] = await reader.load('all', 0, 20);
  expect(entry.parts).toEqual([{text: 'Ein finanzieller Vorgang wurde erfasst.'}]);
  expect(calls.filter(c => c.action === 'get').map(c => c.entity)).toEqual(['Activity', 'Activity']);
});

test('an audit row without an identified editor links only the visible contact', async () => {
  const {reader} = service({
    BerlinFeedChange: () => [{id: 'basic-2', modified_date: '2026-12-01 11:00:00', contact_id: 3, actor_id: null, kind: 'contact', action: 'change'}],
    Contact: () => [{id: 3, display_name: 'Beispiel'}],
  });
  const [entry] = await reader.load('changes', 0, 20);
  expect(entry.parts).toEqual([{text: 'Der Kontakt '}, {text: 'Beispiel', contactId: 3}, {text: ' wurde bearbeitet.'}]);
});

test('pending donations and membership fees are presented as bookings', async () => {
  for (const [type, status, amount] of [['Donation', 'Pending', 70], ['Member Dues', 'Completed', 70], ['Donation', 'Completed', -70]]) {
    const {reader} = service({
      Activity: p => p.where[3][1] === '=' ? [contribution] : [],
      Contribution: () => [{id: 14, total_amount: amount, currency: 'EUR', contact_id: 2,
        'financial_type_id.name': type, 'contribution_status_id:name': status, 'contribution_status_id:label': status}],
      Contact: () => [{id: 2, display_name: 'Beispiel'}],
    });
    const [entry] = await reader.load('money', 0, 20);
    const sentence = entry.parts.map(part => part.text).join('');
    expect(sentence).toContain('Eine Buchung');
    expect(sentence).not.toContain('gespendet');
  }
});
