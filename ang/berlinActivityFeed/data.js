(function (angular) {
  'use strict';

  const groups = {
    money: ['Contribution', 'Payment', 'Refund', 'Failed Payment', 'Cancel Recurring Contribution',
      'Update Recurring Contribution', 'Update Recurring Contribution Billing Details', 'Export Accounting Batch',
      'Pledge Acknowledgment', 'Pledge Reminder', 'Pledge write-off', 'Downloaded Invoice', 'Emailed Invoice'],
    membership: ['Membership Signup', 'Membership Renewal', 'Membership Renewal Reminder', 'Change Membership Status', 'Change Membership Type'],
    event: ['Event Registration', 'Change Registration'],
    communication: ['Meeting', 'Phone Call', 'Email', 'Inbound Email', 'SMS', 'Mass SMS', 'Inbound SMS', 'SMS delivery',
      'Bulk Email', 'Print PDF Letter', 'Tell a Friend', 'Reminder Sent', 'PhoneBank'],
  };
  const classified = Object.values(groups).flat();
  const typeName = row => row['activity_type_id:name'];
  const unique = values => [...new Set(values.filter(Boolean))];
  const byId = rows => new Map(rows.map(row => [Number(row.id), row]));
  const text = value => ({text: value});

  angular.module('berlinActivityFeed').factory('berlinFeedData', ['crmApi4', function (api) {
    const permissions = new Map();
    const searches = new Map();

    function canRead(entity) {
      if (!permissions.has(entity)) {
        const grant = api(entity, 'getActions', {select: ['name'], where: [['name', '=', 'get']]})
          .then(actions => actions.some(action => action.name === 'get'))
          .catch(error => { permissions.delete(entity); throw error; });
        permissions.set(entity, grant);
      }
      return permissions.get(entity);
    }

    async function records(entity, ids, fields) {
      const keys = unique(ids);
      if (!keys.length || !await canRead(entity)) return new Map();
      const rows = await api(entity, 'get', {select: ['id', ...fields], where: [['id', 'IN', keys]], limit: keys.length});
      return byId(rows);
    }

    function activityPage(filter, completed, before, limit) {
      const date = completed ? 'activity_date_time' : 'created_date';
      const where = [['is_deleted', '=', false], ['is_current_revision', '=', true], ['is_test', '=', false],
        ['status_id:name', completed ? '=' : '!=', 'Completed']];
      if (before) where.push(['OR', [
        [date, '<', before.date], ['AND', [[date, '=', before.date], ['id', '<', before.activityId]]],
      ]]);
      if (filter !== 'all') {
        where.push(['activity_type_id:name', filter === 'other' ? 'NOT IN' : 'IN', groups[filter] || classified]);
      }
      return api('Activity', 'get', {
        select: ['id', 'subject', 'activity_type_id:name', 'activity_type_id:label', 'activity_date_time', 'created_date',
          'status_id:name', 'status_id:label', 'source_record_id', 'source_contact_id', 'target_contact_id'],
        where, orderBy: {[date]: 'DESC', id: 'DESC'}, limit,
      }).then(rows => rows.map(row => ({
        key: 'activity-' + row.id, date: row[date], dateLabel: completed ? 'Aktivität' : 'Erfasst', activityId: row.id, row,
        category: Object.keys(groups).find(group => groups[group].includes(typeName(row))) || 'other',
      })));
    }

    function changesPage(before, limit) {
      const cursor = before ? {beforeDate: before.date, beforeId: before.row.id} : {};
      return api('BerlinFeedChange', 'get', {...cursor, limit}).then(rows => rows.map(row => ({
        key: 'change-' + row.id, date: row.modified_date, dateLabel: 'Protokolliert', category: 'changes', row,
      })));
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
        if ((filter === 'all' || filter === 'changes') && await canRead('BerlinFeedChange')) {
          streams.push(walk(changesPage));
        }
        const heads = await Promise.all(streams.map(stream => stream.next()));
        while (heads.some(head => !head.done)) {
          let next = -1;
          heads.forEach((head, index) => {
            if (!head.done && (next < 0 || head.value.date > heads[next].value.date)) next = index;
          });
          yield heads[next].value;
          heads[next] = await streams[next].next();
        }
      }
      return {iterator: merged(), rows: []};
    }

    function person(contacts, id) {
      const c = contacts.get(Number(id));
      return c ? {text: c.display_name, contactId: c.id} : null;
    }

    function auditSentence(row, contacts) {
      const actor = person(contacts, row.actor_id);
      const target = person(contacts, row.contact_id);
      const verb = ({insert: 'angelegt', update: 'geändert', delete: 'gelöscht', change: 'bearbeitet'})[row.action];
      if (row.kind === 'contact' && target) {
        return actor ? [actor, text(' hat den Kontakt '), target, text(' ' + verb + '.')]
          : [text('Der Kontakt '), target, text(' wurde ' + verb + '.')];
      }
      const objects = {contact: ['einen Kontakt', 'Ein Kontakt'], settings: ['eine Verwaltungseinstellung', 'Eine Verwaltungseinstellung'],
        option: ['einen Auswahlwert', 'Ein Auswahlwert'], optionGroup: ['eine Optionsgruppe', 'Eine Optionsgruppe'],
        customField: ['ein benutzerdefiniertes Feld', 'Ein benutzerdefiniertes Feld'], customGroup: ['eine Feldgruppe', 'Eine Feldgruppe']};
      const [object, subject] = objects[row.kind];
      return actor ? [actor, text(' hat ' + object + ' ' + verb + '.')] : [text(subject + ' wurde ' + verb + '.')];
    }

    function donationSentence(payment, contacts) {
      if (!payment || payment.is_test) return [text('Ein finanzieller Vorgang wurde erfasst.')];
      const donor = person(contacts, payment.contact_id);
      const amount = new Intl.NumberFormat('de-DE', {style: 'currency', currency: payment.currency,
        currencyDisplay: 'name', minimumFractionDigits: Number.isInteger(Number(payment.total_amount)) ? 0 : undefined,
      }).format(payment.total_amount);
      const donated = payment['financial_type_id.name'] === 'Donation' && payment['contribution_status_id:name'] === 'Completed'
        && Number(payment.total_amount) > 0;
      if (donated) return donor ? [donor, text(' hat ' + amount + ' gespendet.')] : [text('Eine Spende über ' + amount + ' ist eingegangen.')];
      return [text('Eine Buchung über ' + amount), ...(donor ? [text(' für '), donor] : []),
        text(' wurde erfasst (Status: ' + payment['contribution_status_id:label'] + ').')];
    }

    function activitySentence(entry, contacts, donations, participants, memberships) {
      const row = entry.row;
      const type = typeName(row);
      const done = row['status_id:name'] === 'Completed';
      const source = person(contacts, row.source_contact_id);
      if (type === 'Contribution') return donationSentence(donations.get(row.source_record_id), contacts);
      const financialEvents = {Payment: 'ein Zahlungseingang', Refund: 'eine Rückerstattung', 'Failed Payment': 'ein fehlgeschlagener Zahlungsversuch'};
      if (financialEvents[type]) {
        const booking = donations.get(row.source_record_id);
        const who = person(contacts, booking?.contact_id);
        const event = financialEvents[type];
        return who ? [text('Für '), who, text(' wurde ' + event + ' erfasst.')]
          : [text(event[0].toUpperCase() + event.slice(1) + ' wurde erfasst.')];
      }
      if (type === 'Event Registration') {
        const registration = participants.get(row.source_record_id);
        if (!registration) return [text('Eine Veranstaltungsanmeldung wurde erfasst.')];
        const who = person(contacts, registration.contact_id);
        const title = registration['event_id.title'];
        const event = title ? ' für „' + title + '“' : ' für eine Veranstaltung';
        return who ? [who, text(' wurde' + event + ' angemeldet.')]
          : [text('Eine Anmeldung' + event + ' wurde erfasst.')];
      }
      if (type === 'Membership Signup' || type === 'Membership Renewal') {
        const membership = memberships.get(row.source_record_id);
        const who = person(contacts, membership?.contact_id);
        const action = type === 'Membership Signup' ? 'Beitritt' : 'Verlängerung der Mitgliedschaft';
        const article = type === 'Membership Signup' ? 'ein ' : 'eine ';
        if (who) return [text('Für '), who, text((done ? ' wurde ' : ' ist ') + article + action + (done ? ' erfasst.' : ' vorgemerkt.'))];
        return [text(article[0].toUpperCase() + article.slice(1) + action + (done ? ' wurde erfasst.' : ' ist vorgemerkt.'))];
      }
      const labels = {'Phone Call': 'ein Telefonat', Meeting: 'ein Treffen', Email: 'eine E-Mail',
        'Inbound Email': 'eine eingegangene E-Mail', SMS: 'eine SMS', Petition: 'eine Petitionsaktivität'};
      const what = labels[type] || 'eine Aktivität vom Typ „' + row['activity_type_id:label'] + '“';
      const targets = unique([].concat(row.target_contact_id || [])).filter(id => id !== row.source_contact_id)
        .map(id => person(contacts, id)).filter(Boolean);
      const parts = source ? [source, text(' hat ' + what)] : [text(what.charAt(0).toUpperCase() + what.slice(1))];
      targets.forEach((target, i) => parts.push(text(i === 0 ? ' mit ' : i === targets.length - 1 ? ' und ' : ', '), target));
      const verb = row['status_id:name'] === 'Scheduled' ? 'geplant' : 'dokumentiert';
      if (row.subject && entry.category !== 'money') parts.push(text(' zum Thema „' + row.subject + '“'));
      parts.push(text((source ? ' ' : ' wurde ') + verb));
      if (!done && row['status_id:name'] !== 'Scheduled') parts.push(text(' – ' + row['status_id:label']));
      parts.push(text('.'));
      return parts;
    }

    async function describe(entries) {
      const idsFor = (...names) => entries.filter(e => names.includes(typeName(e.row))).map(e => e.row.source_record_id);
      const [donations, participants, memberships] = await Promise.all([
        records('Contribution', idsFor('Contribution', 'Payment', 'Refund', 'Failed Payment'), ['contact_id', 'currency', 'total_amount', 'financial_type_id.name',
          'contribution_status_id:name', 'contribution_status_id:label', 'is_test']),
        records('Participant', idsFor('Event Registration'), ['contact_id', 'event_id.title']),
        records('Membership', idsFor('Membership Signup', 'Membership Renewal'), ['contact_id']),
      ]);
      const people = entries.flatMap(({row}) => [row.source_contact_id, row.actor_id, row.contact_id].concat(row.target_contact_id || []));
      for (const map of [donations, participants, memberships]) {
        for (const item of map.values()) people.push(item.contact_id);
      }
      const contacts = await records('Contact', people, ['display_name']);
      return entries.map(({row, ...entry}) => ({...entry, parts: entry.category === 'changes'
        ? auditSentence(row, contacts) : activitySentence({...entry, row}, contacts, donations, participants, memberships)}));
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
  }]);
})(angular);
