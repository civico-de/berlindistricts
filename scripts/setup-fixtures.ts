#!/usr/bin/env bun
/**
 * Install test fixtures in the Docker CiviCRM instance so that the
 * extraction and screenshot suites can cover Afform and public pages.
 *
 * Note: demo/seed.php is a PHP port of these fixtures, runnable via
 * `cv scr demo/seed.php` inside a bootstrapped CiviCRM (no Docker/cv
 * shelling) — it is the CANONICAL version for hosted demo installs.
 * Keep both in sync when changing fixture logic.
 *
 * Installs (idempotent):
 *   - a demo Afform ("berlinstreams-demo") with common field types,
 *     reachable at /civicrm/berlinstreams-demo (also anonymously)
 *   - a contribution page and a public event with online registration,
 *     if the instance has none (fresh standalone installs are empty)
 *
 * Usage: npm run fixtures
 */

import { assertInstanceUp, cv } from './lib/civi';
import { errorSummary } from './lib/errors';

const AFFORM_LAYOUT = `<af-form ctrl="afform">
  <af-entity data="{contact_type: 'Individual', source: 'berlinstreams-demo'}" type="Contact" name="Individual1" label="Individual 1" actions="{create: true, update: false}" security="RBAC" />
  <fieldset af-fieldset="Individual1" class="af-container" af-title="Berlin Streams Demo Form">
    <af-field name="first_name" />
    <af-field name="last_name" />
    <af-field name="email_primary.email" defn="{required: true}" />
    <af-field name="gender_id" />
    <af-field name="birth_date" />
    <af-field name="do_not_email" />
    <af-field name="preferred_communication_method" />
  </fieldset>
  <button class="af-button btn btn-primary" crm-icon="fa-check" ng-click="afform.submit()">Submit</button>
</af-form>`;

type Row = Record<string, unknown>;

function isRow(value: unknown): value is Row {
  return typeof value === 'object' && value !== null;
}

/** APIv4 through cv. The result is checked, not asserted: cv can also print an error. */
function api4(entityAction: string, params: object): Row[] {
  const out = cv(`api4 ${entityAction} --in=json`, { input: JSON.stringify(params) });
  const parsed: unknown = JSON.parse(out);
  if (!Array.isArray(parsed)) {
    throw new Error(`api4 ${entityAction}: expected an array of rows, got: ${out.slice(0, 200)}`);
  }
  return parsed.filter(isRow);
}

function rowId(row: Row | undefined, entityAction: string): number {
  const id = row?.id;
  if (typeof id !== 'number') {
    throw new Error(`api4 ${entityAction}: result row has no numeric id`);
  }
  return id;
}

function installAfform(): void {
  api4('Afform.save', {
    records: [
      {
        name: 'berlinstreamsDemo',
        title: 'Berlin Streams Demo',
        description: 'Fixture form with common field types for theme testing',
        type: 'form',
        server_route: 'civicrm/berlinstreams-demo',
        permission: ['*always allow*'],
        layout: AFFORM_LAYOUT,
      },
    ],
    layoutFormat: 'html',
  });
  console.log('✅ Afform fixture "berlinstreams-demo" installed');
}

function ensureContributionPage(): void {
  let pageId: number;
  const rows = api4('ContributionPage.get', { select: ['id', 'title'], limit: 1 });
  if (rows.length > 0) {
    pageId = rowId(rows[0], 'ContributionPage.get');
    console.log(`✅ Contribution page exists: ${JSON.stringify(rows[0])}`);
  } else {
    const created = api4('ContributionPage.create', {
      values: {
        title: 'Berlin Streams Demo Spende',
        financial_type_id: 1,
        is_active: true,
        is_monetary: true,
        is_pay_later: true,
        pay_later_text: 'Ich überweise den Betrag',
        pay_later_receipt: 'Bitte überweisen Sie den Betrag.',
        is_email_receipt: false,
        intro_text: '<p>Fixture page for theme testing — public contribution form.</p>',
      },
    });
    pageId = rowId(created[0], 'ContributionPage.create');
    console.log(`✅ Contribution page created: id ${pageId} (page lists assume id 1)`);
  }

  // Without a price set the public form fatals (isMembershipPriceSet() on null)
  const linked = api4('PriceSetEntity.get', {
    where: [
      ['entity_table', '=', 'civicrm_contribution_page'],
      ['entity_id', '=', pageId],
    ],
    limit: 1,
  });
  if (linked.length > 0) {
    console.log('✅ Price set already attached to the contribution page');
    return;
  }
  const priceSet = api4('PriceSet.create', {
    values: {
      name: 'berlinstreams_demo_amounts',
      title: 'Berlin Streams Demo Amounts',
      extends: [2], // CiviContribute
      financial_type_id: 1,
      is_active: true,
      is_quick_config: true,
    },
  });
  const priceField = api4('PriceField.create', {
    values: {
      price_set_id: rowId(priceSet[0], 'PriceSet.create'),
      name: 'contribution_amount',
      label: 'Spendenbetrag',
      html_type: 'Radio',
      is_active: true,
      is_required: true,
    },
  });
  for (const [amount, label, isDefault] of [
    [10, '10 €', false],
    [25, '25 €', true],
    [50, '50 €', false],
  ] as const) {
    api4('PriceFieldValue.create', {
      values: {
        price_field_id: rowId(priceField[0], 'PriceField.create'),
        name: `amount_${amount}`,
        label,
        amount,
        financial_type_id: 1,
        is_active: true,
        is_default: isDefault,
      },
    });
  }
  api4('PriceSetEntity.create', {
    values: {
      entity_table: 'civicrm_contribution_page',
      entity_id: pageId,
      price_set_id: rowId(priceSet[0], 'PriceSet.create'),
    },
  });
  console.log(`✅ Price set attached to contribution page ${pageId} (10/25/50 €)`);
}

function ensureProfilePage(): void {
  // /civicrm/profile/create?gid=1 needs the profile exposed as standalone
  // form (UFJoin module "Profile") …
  const joins = api4('UFJoin.get', {
    where: [
      ['module', '=', 'Profile'],
      ['uf_group_id', '=', 1],
    ],
    limit: 1,
  });
  if (joins.length === 0) {
    api4('UFJoin.create', {
      values: { module: 'Profile', uf_group_id: 1, is_active: true, weight: 1 },
    });
    console.log('✅ Profile 1 exposed as standalone form (UFJoin module Profile)');
  } else {
    console.log('✅ Profile 1 already exposed as standalone form');
  }

  // … and anonymous visitors need the profile permissions.
  const roles = api4('Role.get', {
    select: ['id', 'permissions'],
    where: [['name', '=', 'everyone']],
  });
  if (roles.length > 0) {
    const granted = roles[0].permissions;
    const permissions = Array.isArray(granted) ? granted.filter((p) => typeof p === 'string') : [];
    const needed = ['profile create', 'profile listings and forms'];
    const missing = needed.filter((p) => !permissions.includes(p));
    if (missing.length > 0) {
      api4('Role.update', {
        where: [['id', '=', rowId(roles[0], 'Role.get')]],
        values: { permissions: [...permissions, ...missing] },
      });
      console.log(`✅ Granted to everyone role: ${missing.join(', ')}`);
    } else {
      console.log('✅ everyone role already has profile permissions');
    }
  }
}

function ensureEvent(): void {
  const rows = api4('Event.get', { select: ['id', 'title'], limit: 1 });
  if (rows.length > 0) {
    console.log(`✅ Event exists: ${JSON.stringify(rows[0])}`);
    return;
  }
  const start = new Date();
  start.setMonth(start.getMonth() + 1);
  const created = api4('Event.create', {
    values: {
      title: 'Berlin Streams Demo Event',
      event_type_id: 1,
      start_date: start.toISOString().slice(0, 10) + ' 18:00:00',
      is_active: true,
      is_public: true,
      is_online_registration: true,
      is_monetary: false,
      summary: 'Fixture event for theme testing — public info + registration pages.',
    },
  });
  console.log(`✅ Event created: id ${rowId(created[0], 'Event.create')} (page lists assume id 1)`);
}

/** ASCII slug for fixture e-mail addresses (Ayşe → ayse). */
function slug(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ß/g, 'ss')
    .toLowerCase();
}

const SAMPLE_SOURCE = 'berlinstreams-sample';

/**
 * Seed ~24 sample contacts (with e-mail, city, contributions) so result
 * tables — SearchKit, contact/contribution search — show real rows
 * instead of empty states. One contact ("Bertha Beispiel") is enriched
 * with phone, activities and contributions for a populated contact summary
 * (external_identifier "berlinstreams-demo", resolved by the visual spec).
 */
function ensureSampleData(): void {
  const existing = api4('Contact.get', {
    select: ['id'],
    where: [['source', '=', SAMPLE_SOURCE]],
    limit: 1,
  });
  if (existing.length > 0) {
    console.log('✅ Sample contacts already seeded');
    return;
  }

  const INDIVIDUALS: Array<[string, string, string]> = [
    ['Bertha', 'Beispiel', 'Berlin'],
    ['Ayşe', 'Demir', 'Berlin'],
    ['Jonas', 'Krüger', 'Berlin'],
    ['Fatima', 'Haddad', 'Berlin'],
    ['Ole', 'Petersen', 'Hamburg'],
    ['Marta', 'Kowalska', 'Berlin'],
    ['Deniz', 'Yılmaz', 'Berlin'],
    ['Clara', 'Schmidt', 'Potsdam'],
    ['Viktor', 'Iwanow', 'Leipzig'],
    ['Nguyen', 'Thi Lan', 'Berlin'],
    ['Karim', 'El-Sayed', 'Berlin'],
    ['Ida', 'Lindgren', 'Berlin'],
    ['Pavel', 'Novák', 'Dresden'],
    ['Sofia', 'Rossi', 'Berlin'],
    ['Tarek', 'Aziz', 'Berlin'],
    ['Helga', 'Brandt', 'Cottbus'],
    ['Milan', 'Petrović', 'Berlin'],
    ['Yuki', 'Tanaka', 'Berlin'],
    ['Amara', 'Okafor', 'Berlin'],
    ['Sven', 'Johansson', 'Rostock'],
  ];
  const ORGS: Array<[string, string]> = [
    ['Kiezbüro Neukölln e.V.', 'Berlin'],
    ['Kulturhaus Mitte gGmbH', 'Berlin'],
    ['Nachbarschaftsgarten Pankow', 'Berlin'],
    ['Stadtteilinitiative Wedding', 'Berlin'],
  ];

  const contacts = api4('Contact.save', {
    records: [
      ...INDIVIDUALS.map(([first, last]) => ({
        contact_type: 'Individual',
        first_name: first,
        last_name: last,
        source: SAMPLE_SOURCE,
      })),
      ...ORGS.map(([name]) => ({
        contact_type: 'Organization',
        organization_name: name,
        source: SAMPLE_SOURCE,
      })),
    ],
  });
  const cities = [...INDIVIDUALS.map((i) => i[2]), ...ORGS.map((o) => o[1])];

  api4('Email.save', {
    records: contacts.map((c, i) => ({
      contact_id: c.id,
      email:
        i < INDIVIDUALS.length
          ? `${slug(INDIVIDUALS[i][0])}.${slug(INDIVIDUALS[i][1]).replace(/ /g, '-')}@example.org`
          : `info@${slug(ORGS[i - INDIVIDUALS.length][0]).replace(/[^a-z0-9]+/g, '-')}.example.org`,
      is_primary: true,
    })),
  });
  api4('Address.save', {
    records: contacts.map((c, i) => ({
      contact_id: c.id,
      city: cities[i],
      location_type_id: 1,
      is_primary: true,
    })),
  });

  // Contributions spread over the past year, mixed statuses → contribution
  // search and the demo contact's contributions tab have real rows.
  const AMOUNTS = [10, 25, 50, 75, 120];
  const contributions: object[] = [];
  contacts.slice(0, INDIVIDUALS.length).forEach((c, i) => {
    const n = (i % 3) + 1; // 1–3 contributions each
    for (let k = 0; k < n; k++) {
      const d = new Date();
      d.setDate(d.getDate() - (i * 17 + k * 45));
      contributions.push({
        contact_id: c.id,
        financial_type_id: 1,
        total_amount: AMOUNTS[(i + k) % AMOUNTS.length],
        receive_date: d.toISOString().slice(0, 10),
        contribution_status_id: (i + k) % 6 === 5 ? 2 : 1, // mostly Completed, some Pending
        source: SAMPLE_SOURCE,
      });
    }
  });
  api4('Contribution.save', { records: contributions });

  // Enrich the demo contact for a populated contact summary.
  const demoId = rowId(contacts[0], 'Contact.save');
  api4('Contact.update', {
    where: [['id', '=', demoId]],
    values: {
      external_identifier: 'berlinstreams-demo',
      job_title: 'Quartiersmanagerin',
      birth_date: '1987-06-15',
    },
  });
  api4('Phone.save', {
    records: [
      {
        contact_id: demoId,
        phone: '030 12345678',
        location_type_id: 1,
        phone_type_id: 1,
        is_primary: true,
      },
    ],
  });
  api4('Activity.save', {
    records: [
      {
        activity_type_id: 1,
        subject: 'Kennenlernen im Kiezbüro',
        status_id: 2,
        source_contact_id: demoId,
        target_contact_id: [demoId],
      },
      {
        activity_type_id: 2,
        subject: 'Rückruf wegen Spendenquittung',
        status_id: 1,
        source_contact_id: demoId,
        target_contact_id: [demoId],
      },
      {
        activity_type_id: 3,
        subject: 'Einladung Sommerfest verschickt',
        status_id: 2,
        source_contact_id: demoId,
        target_contact_id: [demoId],
      },
    ],
  });
  console.log(
    `✅ Seeded ${contacts.length} sample contacts, ${contributions.length} contributions, demo contact id ${demoId}`,
  );
}

/**
 * SearchKit fixture: saved search + table display + Afform route, so the
 * catalog shows an actual SearchKit result table (sortable headers, row
 * actions, pager) at /civicrm/berlinstreams-searchkit.
 */
function ensureSearchkitDemo(): void {
  const search = api4('SavedSearch.save', {
    records: [
      {
        name: 'berlinstreams_contacts',
        label: 'Berlin Streams Kontakte',
        api_entity: 'Contact',
        api_params: {
          version: 4,
          select: [
            'id',
            'sort_name',
            'contact_type:label',
            'email_primary.email',
            'address_primary.city',
            'created_date',
          ],
          orderBy: {},
          where: [['is_deleted', '=', false]],
        },
      },
    ],
    match: ['name'],
  });

  api4('SearchDisplay.save', {
    records: [
      {
        name: 'berlinstreams_contacts_table',
        label: 'Berlin Streams Kontakte',
        saved_search_id: rowId(search[0], 'SavedSearch.save'),
        type: 'table',
        settings: {
          actions: true,
          limit: 15,
          classes: ['table', 'table-striped'],
          pager: { show_count: true, expose_limit: true },
          sort: [['sort_name', 'ASC']],
          columns: [
            {
              type: 'field',
              key: 'sort_name',
              label: 'Name',
              sortable: true,
              link: { entity: 'Contact', action: 'view', join: '', target: '' },
            },
            { type: 'field', key: 'contact_type:label', label: 'Typ', sortable: true },
            { type: 'field', key: 'email_primary.email', label: 'E-Mail', sortable: true },
            { type: 'field', key: 'address_primary.city', label: 'Stadt', sortable: true },
            { type: 'field', key: 'created_date', label: 'Erstellt', sortable: true },
          ],
        },
      },
    ],
    match: ['name'],
  });

  api4('Afform.save', {
    records: [
      {
        name: 'berlinstreamsSearchkit',
        title: 'Berlin Streams SearchKit Demo',
        description: 'Fixture: SearchKit table display for theme testing',
        type: 'search',
        server_route: 'civicrm/berlinstreams-searchkit',
        permission: ['access CiviCRM'],
        layout: `<div af-fieldset="">
  <crm-search-display-table search-name="berlinstreams_contacts" display-name="berlinstreams_contacts_table"></crm-search-display-table>
</div>`,
      },
    ],
    layoutFormat: 'html',
  });
  console.log('✅ SearchKit fixture installed (/civicrm/berlinstreams-searchkit)');
}

function reportDressCode(): void {
  try {
    const rows = api4('Extension.get', {
      select: ['key', 'status'],
      where: [['key', '=', 'dresscode']],
    });
    if (rows.length > 0 && rows[0].status === 'installed') {
      console.log('✅ DressCode extension installed (component gallery at /civicrm/dresscode)');
    } else {
      console.warn(
        '⚠️  DressCode not installed — component-gallery page will be skipped. Install: cv ext:download dresscode',
      );
    }
  } catch (e) {
    console.warn(`⚠️  DressCode check failed: ${errorSummary(e)}`);
  }
}

function main(): void {
  assertInstanceUp();
  installAfform();
  ensureContributionPage();
  ensureEvent();
  ensureProfilePage();
  ensureSampleData();
  ensureSearchkitDemo();
  reportDressCode();
  cv('flush');
  console.log('\nFixtures done. Re-run "npm run extract" / "npm run test:visual" to include them.');
}

main();
