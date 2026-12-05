(function (angular, CRM) {
  'use strict';

  angular.module('berlinActivityFeed', CRM.angRequires('berlinActivityFeed'))
    .component('berlinActivityFeed', {
      templateUrl: '~/berlinActivityFeed/feed.html',
      controller: ['$q', '$element', '$timeout', 'berlinFeedData', function ($q, $element, $timeout, berlinFeedData) {
        const feed = this;
        const pageSize = 20;
        const seen = new Set();
        let request = 0;
        let offset = 0;
        let destroyed = false;

        const filters = [
          {key: 'all', label: 'Alle'},
          {key: 'money', label: 'Spenden & Zahlungen', icon: 'fa-credit-card'},
          {key: 'membership', label: 'Mitgliedschaften', icon: 'fa-id-card-o'},
          {key: 'event', label: 'Veranstaltungen', icon: 'fa-calendar'},
          {key: 'communication', label: 'Kommunikation', icon: 'fa-comments-o'},
          {key: 'changes', label: 'Änderungen', icon: 'fa-pencil'},
          {key: 'other', label: 'Sonstiges', icon: 'fa-circle-o'},
        ];
        const categories = Object.fromEntries(filters.map(item => [item.key, item]));
        feed.filters = filters.filter(filter => filter.key !== 'changes');

        feed.checkChangesAccess = function () {
          if (feed.checkingAccess) {
            return;
          }
          feed.checkingAccess = true;
          $q.when(berlinFeedData.canReadChanges()).then(function (allowed) {
            if (!destroyed) {
              feed.filters = allowed ? filters : filters.filter(filter => filter.key !== 'changes');
              feed.accessFailed = false;
            }
          }).catch(function () {
            if (!destroyed) {
              feed.accessFailed = true;
            }
          }).finally(function () {
            feed.checkingAccess = false;
          });
        };

        // API dates are local CRM wall times. Keep their calendar day and hour as supplied.
        function present(entry) {
          const [date, time] = entry.date.split(/[T ]/);
          const [year, month, day] = date.split('-');
          return {
            key: entry.key,
            category: categories[entry.category],
            dateContext: entry.dateLabel,
            dateTime: time ? date + 'T' + time : date,
            dateLabel: day + '.' + month + '.' + year + (time ? ' · ' + time.slice(0, 5) + ' Uhr' : ''),
            parts: entry.parts.map(part => ({
              text: part.text,
              url: part.contactId ? CRM.url('civicrm/contact/view', {reset: 1, cid: part.contactId}) : null,
            })),
            activityUrl: entry.activityId ? CRM.url('civicrm/activity', {reset: 1, action: 'view', id: entry.activityId}) : null,
          };
        }

        function load(event) {
          const currentRequest = ++request;
          const previousSize = feed.entries.length;
          const trigger = event && event.currentTarget;
          feed.actionPending = Boolean(event);
          feed.busy = true;
          feed.failed = false;
          $q.when(berlinFeedData.load(feed.filter, offset, pageSize + 1)).then(function (rows) {
            if (request !== currentRequest) {
              return;
            }
            const page = rows.slice(0, pageSize);
            page.forEach(function (row) {
              if (!seen.has(row.key)) {
                feed.entries.push(present(row));
                seen.add(row.key);
              }
            });
            offset += page.length;
            feed.hasMore = rows.length > pageSize;
            feed.busy = false;
            feed.actionPending = false;
            if (trigger && document.activeElement === trigger && feed.entries.length > previousSize) {
              $timeout(function () {
                if (request === currentRequest) {
                  $element[0].querySelectorAll('.berlin-feed-card')[previousSize].focus();
                }
              });
            }
          }).catch(function () {
            if (request === currentRequest) {
              feed.busy = false;
              feed.actionPending = false;
              feed.failed = true;
            }
          });
        }

        feed.select = function (key) {
          if (key === undefined || key === feed.filter) {
            return feed.filter;
          }
          feed.filter = key;
          feed.entries = [];
          seen.clear();
          offset = 0;
          feed.hasMore = false;
          load();
        };
        feed.more = function (event) {
          if (!feed.busy && (feed.failed || feed.hasMore)) {
            load(event);
          }
        };
        feed.$onInit = function () {
          feed.select('all');
          feed.checkChangesAccess();
        };
        feed.$onDestroy = function () {
          destroyed = true;
          request++;
        };
      }],
    });
})(angular, CRM);
