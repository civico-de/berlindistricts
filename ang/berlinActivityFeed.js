(function (angular, CRM) {
  'use strict';

  angular
    .module('berlinActivityFeed', CRM.angRequires('berlinActivityFeed'))
    .component('berlinActivityFeed', {
      templateUrl: '~/berlinActivityFeed/feed.html',
      controller: [
        '$q',
        '$element',
        '$timeout',
        'berlinFeedData',
        function ($q, $element, $timeout, berlinFeedData) {
          const feed = this;
          const ts = (feed.ts = CRM.ts('berlindistricts'));
          const locale = CRM.config.locale.replace('_', '-');
          const dateFormat = new Intl.DateTimeFormat(locale, {
            dateStyle: 'medium',
            timeZone: 'UTC',
          });
          const dateTimeFormat = new Intl.DateTimeFormat(locale, {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'UTC',
          });
          const pageSize = 20;
          const seen = new Set();
          let request = 0;
          let offset = 0;
          let destroyed = false;

          const filters = [
            { key: 'all', label: ts('All') },
            { key: 'money', label: ts('Donations and payments'), icon: 'fa-credit-card' },
            { key: 'membership', label: ts('Memberships'), icon: 'fa-id-card-o' },
            { key: 'event', label: ts('Events'), icon: 'fa-calendar' },
            { key: 'communication', label: ts('Communication'), icon: 'fa-comments-o' },
            { key: 'changes', label: ts('Changes'), icon: 'fa-pencil' },
            { key: 'other', label: ts('Other'), icon: 'fa-circle-o' },
          ];
          const categories = Object.fromEntries(filters.map((item) => [item.key, item]));
          feed.filters = filters.filter((filter) => filter.key !== 'changes');

          feed.checkChangesAccess = function () {
            if (feed.checkingAccess) {
              return;
            }
            feed.checkingAccess = true;
            $q.when(berlinFeedData.canReadChanges())
              .then(function (allowed) {
                if (!destroyed) {
                  feed.filters = allowed
                    ? filters
                    : filters.filter((filter) => filter.key !== 'changes');
                  feed.accessFailed = false;
                }
              })
              .catch(function () {
                if (!destroyed) {
                  feed.accessFailed = true;
                }
              })
              .finally(function () {
                feed.checkingAccess = false;
              });
          };

          // API dates are local CRM wall times. Keep their calendar day and hour as supplied.
          function present(entry) {
            const [date, time] = entry.date.split(/[T ]/);
            const dateTime = time ? date + 'T' + time : date;
            const wallTime = new Date((time ? dateTime : date + 'T00:00:00') + 'Z');
            return {
              key: entry.key,
              category: categories[entry.category],
              dateContext: entry.dateLabel,
              dateTime,
              dateLabel: (time ? dateTimeFormat : dateFormat).format(wallTime),
              parts: entry.parts.map((part) => ({
                text: part.text,
                url: part.contactId
                  ? CRM.url('civicrm/contact/view', { reset: 1, cid: part.contactId })
                  : null,
              })),
              activityUrl: entry.activityId
                ? CRM.url('civicrm/activity', { reset: 1, action: 'view', id: entry.activityId })
                : null,
            };
          }

          function load(event) {
            const currentRequest = ++request;
            const previousSize = feed.entries.length;
            const trigger = event && event.currentTarget;
            feed.actionPending = Boolean(event);
            feed.busy = true;
            feed.failed = false;
            $q.when(berlinFeedData.load(feed.filter, offset, pageSize + 1))
              .then(function (rows) {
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
                if (
                  trigger &&
                  document.activeElement === trigger &&
                  feed.entries.length > previousSize
                ) {
                  $timeout(function () {
                    if (request === currentRequest) {
                      $element[0].querySelectorAll('.berlin-feed-card')[previousSize].focus();
                    }
                  });
                }
              })
              .catch(function () {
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
            return feed.filter;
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
        },
      ],
    });
})(angular, CRM);
