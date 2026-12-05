(function (angular, CRM) {
  'use strict';

  const ts = CRM.ts('berlindistricts');
  const groups = {
    money: [
      'Contribution',
      'Payment',
      'Refund',
      'Failed Payment',
      'Cancel Recurring Contribution',
      'Update Recurring Contribution',
      'Update Recurring Contribution Billing Details',
      'Export Accounting Batch',
      'Pledge Acknowledgment',
      'Pledge Reminder',
      'Pledge write-off',
      'Downloaded Invoice',
      'Emailed Invoice',
    ],
    membership: [
      'Membership Signup',
      'Membership Renewal',
      'Membership Renewal Reminder',
      'Change Membership Status',
      'Change Membership Type',
    ],
    event: ['Event Registration', 'Change Registration'],
    communication: [
      'Meeting',
      'Phone Call',
      'Email',
      'Inbound Email',
      'SMS',
      'Mass SMS',
      'Inbound SMS',
      'SMS delivery',
      'Bulk Email',
      'Print PDF Letter',
      'Tell a Friend',
      'Reminder Sent',
      'PhoneBank',
    ],
  };
  const classified = Object.values(groups).flat();
  const typeName = (row) => row['activity_type_id:name'];
  const unique = (values) => [...new Set(values.filter(Boolean))];
  const byId = (rows) => new Map(rows.map((row) => [Number(row.id), row]));
  const text = (value) => ({ text: value });

  angular.module('berlinActivityFeed').factory('berlinFeedData', [
    'crmApi4',
    function (api) {
      const permissions = new Map();
      const searches = new Map();

      function canRead(entity) {
        if (!permissions.has(entity)) {
          const grant = api(entity, 'getActions', {
            select: ['name'],
            where: [['name', '=', 'get']],
          })
            .then((actions) => actions.some((action) => action.name === 'get'))
            .catch((error) => {
              permissions.delete(entity);
              throw error;
            });
          permissions.set(entity, grant);
        }
        return permissions.get(entity);
      }

      async function records(entity, ids, fields) {
        const keys = unique(ids);
        if (!keys.length || !(await canRead(entity))) return new Map();
        const rows = await api(entity, 'get', {
          select: ['id', ...fields],
          where: [['id', 'IN', keys]],
          limit: keys.length,
        });
        return byId(rows);
      }

      function activityPage(filter, completed, before, limit) {
        const date = completed ? 'activity_date_time' : 'created_date';
        const where = [
          ['is_deleted', '=', false],
          ['is_current_revision', '=', true],
          ['is_test', '=', false],
          ['status_id:name', completed ? '=' : '!=', 'Completed'],
        ];
        if (before)
          where.push([
            'OR',
            [
              [date, '<', before.date],
              [
                'AND',
                [
                  [date, '=', before.date],
                  ['id', '<', before.activityId],
                ],
              ],
            ],
          ]);
        if (filter !== 'all') {
          where.push([
            'activity_type_id:name',
            filter === 'other' ? 'NOT IN' : 'IN',
            groups[filter] || classified,
          ]);
        }
        return api('Activity', 'get', {
          select: [
            'id',
            'subject',
            'activity_type_id:name',
            'activity_type_id:label',
            'activity_date_time',
            'created_date',
            'status_id:name',
            'status_id:label',
            'source_record_id',
            'source_contact_id',
            'target_contact_id',
          ],
          where,
          orderBy: { [date]: 'DESC', id: 'DESC' },
          limit,
        }).then((rows) =>
          rows.map((row) => ({
            key: 'activity-' + row.id,
            date: row[date],
            dateLabel: completed ? ts('Activity') : ts('Created'),
            activityId: row.id,
            row,
            category:
              Object.keys(groups).find((group) => groups[group].includes(typeName(row))) || 'other',
          })),
        );
      }

      function changesPage(before, limit) {
        const cursor = before ? { beforeDate: before.date, beforeId: before.row.id } : {};
        return api('BerlinFeedChange', 'get', { ...cursor, limit }).then((rows) =>
          rows.map((row) => ({
            key: 'change-' + row.id,
            date: row.modified_date,
            dateLabel: ts('Logged'),
            category: 'changes',
            row,
          })),
        );
      }

      // Merge ordered sources in bounded batches so paging through a long timeline only reads new rows.
      function timeline(filter, size) {
        async function* walk(read) {
          let before = null;
          while (true) {
            const rows = await read(before, size);
            yield* rows;
            if (rows.length < size) return;
            before = rows[rows.length - 1];
          }
        }
        async function* merged() {
          const streams = [];
          if (filter !== 'changes') {
            for (const completed of [true, false]) {
              streams.push(walk((before, limit) => activityPage(filter, completed, before, limit)));
            }
          }
          if ((filter === 'all' || filter === 'changes') && (await canRead('BerlinFeedChange'))) {
            streams.push(walk(changesPage));
          }
          const heads = await Promise.all(streams.map((stream) => stream.next()));
          while (heads.some((head) => !head.done)) {
            let next = -1;
            heads.forEach((head, index) => {
              if (!head.done && (next < 0 || head.value.date > heads[next].value.date))
                next = index;
            });
            yield heads[next].value;
            heads[next] = await streams[next].next();
          }
        }
        return { iterator: merged(), rows: [] };
      }

      function person(contacts, id) {
        const c = contacts.get(Number(id));
        return c ? { text: c.display_name, contactId: c.id } : null;
      }

      // Keep contact links intact when a translation changes the order of the placeholders.
      function sentence(pattern, ...values) {
        return pattern
          .split(/(%[1-9]\d*)/)
          .filter(Boolean)
          .flatMap((part) => {
            if (!/^%\d+$/.test(part)) return text(part);
            const value = values[Number(part.slice(1)) - 1];
            return typeof value === 'string' ? text(value) : value;
          });
      }

      function auditSentence(row, contacts) {
        const actor = person(contacts, row.actor_id);
        const target = person(contacts, row.contact_id);
        const objects = {
          contact: ts('Contact'),
          settings: ts('Administrative setting'),
          option: ts('Option value'),
          optionGroup: ts('Option group'),
          customField: ts('Custom field'),
          customGroup: ts('Custom field set'),
        };
        const object =
          row.kind === 'contact' && target ? sentence(ts('contact %1'), target) : objects[row.kind];
        const patterns = {
          insert: [ts('%1 created %2.'), ts('Created: %1.')],
          update: [ts('%1 updated %2.'), ts('Updated: %1.')],
          delete: [ts('%1 deleted %2.'), ts('Deleted: %1.')],
          change: [ts('%1 edited %2.'), ts('Edited: %1.')],
        };
        const [active, passive] = patterns[row.action];
        return actor ? sentence(active, actor, object) : sentence(passive, object);
      }

      function donationSentence(payment, contacts) {
        if (!payment || payment.is_test) return [text(ts('A financial transaction was recorded.'))];
        const donor = person(contacts, payment.contact_id);
        const amount = new Intl.NumberFormat(CRM.config.locale.replace('_', '-'), {
          style: 'currency',
          currency: payment.currency,
          currencyDisplay: 'name',
          minimumFractionDigits: Number.isInteger(Number(payment.total_amount)) ? 0 : undefined,
        }).format(payment.total_amount);
        const donated =
          payment['financial_type_id.name'] === 'Donation' &&
          payment['contribution_status_id:name'] === 'Completed' &&
          Number(payment.total_amount) > 0;
        if (donated)
          return donor
            ? sentence(ts('%1 donated %2.'), donor, amount)
            : sentence(ts('A donation of %1 was received.'), amount);
        const status = payment['contribution_status_id:label'];
        return donor
          ? sentence(ts('A transaction of %1 was recorded for %2 (%3).'), amount, donor, status)
          : sentence(ts('A transaction of %1 was recorded (%2).'), amount, status);
      }

      function activitySentence(entry, contacts, donations, participants, memberships) {
        const row = entry.row;
        const type = typeName(row);
        const done = row['status_id:name'] === 'Completed';
        const source = person(contacts, row.source_contact_id);
        if (type === 'Contribution')
          return donationSentence(donations.get(row.source_record_id), contacts);
        if (['Payment', 'Refund', 'Failed Payment'].includes(type)) {
          const who = person(contacts, donations.get(row.source_record_id)?.contact_id);
          return who
            ? sentence(ts('%1 was recorded for %2.'), row['activity_type_id:label'], who)
            : sentence(ts('%1 was recorded.'), row['activity_type_id:label']);
        }
        if (type === 'Event Registration') {
          const registration = participants.get(row.source_record_id);
          const who = person(contacts, registration?.contact_id);
          const title = registration?.['event_id.title'];
          if (title)
            return who
              ? sentence(ts('%1 registered for “%2”.'), who, title)
              : sentence(ts('A registration for “%1” was recorded.'), title);
          return who
            ? sentence(ts('%1 registered for an event.'), who)
            : [text(ts('An event registration was recorded.'))];
        }
        if (type === 'Membership Signup' || type === 'Membership Renewal') {
          const who = person(contacts, memberships.get(row.source_record_id)?.contact_id);
          const action =
            type === 'Membership Signup' ? ts('Membership signup') : ts('Membership renewal');
          if (who)
            return done
              ? sentence(ts('%1 was recorded for %2.'), action, who)
              : sentence(ts('%1 is scheduled for %2.'), action, who);
          return done
            ? sentence(ts('%1 was recorded.'), action)
            : sentence(ts('%1 is scheduled.'), action);
        }
        const scheduled = row['status_id:name'] === 'Scheduled';
        const targets = unique([].concat(row.target_contact_id || []))
          .filter((id) => id !== row.source_contact_id)
          .map((id) => person(contacts, id))
          .filter(Boolean);
        let activity = row['activity_type_id:label'];
        if (row.subject && entry.category !== 'money')
          activity = sentence(ts('%1 “%2”'), activity, row.subject);
        if (targets.length) {
          const names = targets.reduce((list, target, i) =>
            sentence(i === targets.length - 1 ? ts('%1 and %2') : ts('%1, %2'), list, target),
          );
          activity = sentence(ts('%1 with %2'), activity, names);
        }
        const parts = source
          ? sentence(scheduled ? ts('%1 scheduled %2.') : ts('%1 recorded %2.'), source, activity)
          : sentence(scheduled ? ts('%1 is scheduled.') : ts('%1 was recorded.'), activity);
        if (!done && !scheduled) parts.push(text(' (' + row['status_id:label'] + ')'));
        return parts;
      }

      async function describe(entries) {
        const idsFor = (...names) =>
          entries.filter((e) => names.includes(typeName(e.row))).map((e) => e.row.source_record_id);
        const [donations, participants, memberships] = await Promise.all([
          records('Contribution', idsFor('Contribution', 'Payment', 'Refund', 'Failed Payment'), [
            'contact_id',
            'currency',
            'total_amount',
            'financial_type_id.name',
            'contribution_status_id:name',
            'contribution_status_id:label',
            'is_test',
          ]),
          records('Participant', idsFor('Event Registration'), ['contact_id', 'event_id.title']),
          records('Membership', idsFor('Membership Signup', 'Membership Renewal'), ['contact_id']),
        ]);
        const people = entries.flatMap(({ row }) =>
          [row.source_contact_id, row.actor_id, row.contact_id].concat(row.target_contact_id || []),
        );
        for (const map of [donations, participants, memberships]) {
          for (const item of map.values()) people.push(item.contact_id);
        }
        const contacts = await records('Contact', people, ['display_name']);
        return entries.map(({ row, ...entry }) => ({
          ...entry,
          parts:
            entry.category === 'changes'
              ? auditSentence(row, contacts)
              : activitySentence({ ...entry, row }, contacts, donations, participants, memberships),
        }));
      }

      return {
        canReadChanges: () => canRead('BerlinFeedChange'),
        async load(filter, offset, limit) {
          if (!offset || !searches.has(filter)) searches.set(filter, timeline(filter, limit));
          const state = searches.get(filter);
          try {
            while (state.rows.length < offset + limit) {
              const next = await state.iterator.next();
              if (next.done) break;
              state.rows.push(next.value);
            }
            return await describe(state.rows.slice(offset, offset + limit));
          } catch (error) {
            if (searches.get(filter) === state) searches.delete(filter);
            throw error;
          }
        },
      };
    },
  ]);
})(angular, CRM);
