<?php
/**
 * Demo/fixture seed for hosted CiviCRM demos.
 *
 * PHP port of scripts/setup-fixtures.ts (helpers in scripts/lib/civi.ts),
 * which remains the version used by the local Docker dev workflow
 * (`npm run fixtures`). This file is CANONICAL for hosted demo installs —
 * run it directly inside a bootstrapped CiviCRM (no docker/cv shelling
 * involved):
 *
 *   cv scr demo/seed.php
 *
 * Installs (idempotent — safe to re-run):
 *   - a demo Afform ("berlinstreamsDemo") with common field types,
 *     reachable at /civicrm/berlinstreams-demo (also anonymously)
 *   - a contribution page + price set (10/25/50 €) and a public event
 *     with online registration
 *   - profile 1 exposed as a standalone form + anonymous permissions
 *   - ~24 sample contacts with emails/addresses/contributions/phones/
 *     activities (source "berlinstreams-sample"), incl. one enriched
 *     demo contact (external_identifier "berlinstreams-demo")
 *   - a SearchKit saved search + table display + Afform route at
 *     /civicrm/berlinstreams-searchkit
 *
 * Does NOT set the active theme (handled elsewhere) and does not check
 * for the optional DressCode extension (read-only info, not a fixture).
 *
 * Errors are not caught here — a failing seed should fail loudly.
 */

const SEED_AFFORM_LAYOUT = <<<'HTML'
<af-form ctrl="afform">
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
</af-form>
HTML;

const SEED_SAMPLE_SOURCE = 'berlinstreams-sample';

function seed_installAfform(): void {
  civicrm_api4('Afform', 'save', [
    'checkPermissions' => FALSE,
    'records' => [
      [
        'name' => 'berlinstreamsDemo',
        'title' => 'Berlin Streams Demo',
        'description' => 'Fixture form with common field types for theme testing',
        'type' => 'form',
        'server_route' => 'civicrm/berlinstreams-demo',
        'permission' => ['*always allow*'],
        'layout' => SEED_AFFORM_LAYOUT,
      ],
    ],
    'layoutFormat' => 'html',
  ]);
  echo "Afform fixture \"berlinstreams-demo\" installed\n";
}

function seed_ensureContributionPage(): void {
  $rows = civicrm_api4('ContributionPage', 'get', [
    'checkPermissions' => FALSE,
    'select' => ['id', 'title'],
    'limit' => 1,
  ]);
  if (count($rows) > 0) {
    $pageId = $rows[0]['id'];
    echo "Contribution page exists: id {$pageId}\n";
  }
  else {
    $created = civicrm_api4('ContributionPage', 'create', [
      'checkPermissions' => FALSE,
      'values' => [
        'title' => 'Berlin Streams Demo Spende',
        'financial_type_id' => 1,
        'is_active' => TRUE,
        'is_monetary' => TRUE,
        'is_pay_later' => TRUE,
        'pay_later_text' => 'Ich überweise den Betrag',
        'pay_later_receipt' => 'Bitte überweisen Sie den Betrag.',
        'is_email_receipt' => FALSE,
        'intro_text' => '<p>Fixture page for theme testing — public contribution form.</p>',
      ],
    ]);
    $pageId = $created[0]['id'];
    echo "Contribution page created: id {$pageId} (page lists assume id 1)\n";
  }

  // Without a price set the public form fatals (isMembershipPriceSet() on null)
  $linked = civicrm_api4('PriceSetEntity', 'get', [
    'checkPermissions' => FALSE,
    'where' => [['entity_table', '=', 'civicrm_contribution_page'], ['entity_id', '=', $pageId]],
    'limit' => 1,
  ]);
  if (count($linked) > 0) {
    echo "Price set already attached to the contribution page\n";
    return;
  }

  $priceSet = civicrm_api4('PriceSet', 'create', [
    'checkPermissions' => FALSE,
    'values' => [
      'name' => 'berlinstreams_demo_amounts',
      'title' => 'Berlin Streams Demo Amounts',
  // CiviContribute
      'extends' => [2],
      'financial_type_id' => 1,
      'is_active' => TRUE,
      'is_quick_config' => TRUE,
    ],
  ]);
  $priceField = civicrm_api4('PriceField', 'create', [
    'checkPermissions' => FALSE,
    'values' => [
      'price_set_id' => $priceSet[0]['id'],
      'name' => 'contribution_amount',
      'label' => 'Spendenbetrag',
      'html_type' => 'Radio',
      'is_active' => TRUE,
      'is_required' => TRUE,
    ],
  ]);
  $amounts = [
    [10, '10 €', FALSE],
    [25, '25 €', TRUE],
    [50, '50 €', FALSE],
  ];
  foreach ($amounts as [$amount, $label, $isDefault]) {
    civicrm_api4('PriceFieldValue', 'create', [
      'checkPermissions' => FALSE,
      'values' => [
        'price_field_id' => $priceField[0]['id'],
        'name' => "amount_{$amount}",
        'label' => $label,
        'amount' => $amount,
        'financial_type_id' => 1,
        'is_active' => TRUE,
        'is_default' => $isDefault,
      ],
    ]);
  }
  civicrm_api4('PriceSetEntity', 'create', [
    'checkPermissions' => FALSE,
    'values' => [
      'entity_table' => 'civicrm_contribution_page',
      'entity_id' => $pageId,
      'price_set_id' => $priceSet[0]['id'],
    ],
  ]);
  echo "Price set attached to contribution page {$pageId} (10/25/50 €)\n";
}

function seed_ensureProfilePage(): void {
  // /civicrm/profile/create?gid=1 needs the profile exposed as standalone
  // form (UFJoin module "Profile") …
  $joins = civicrm_api4('UFJoin', 'get', [
    'checkPermissions' => FALSE,
    'where' => [['module', '=', 'Profile'], ['uf_group_id', '=', 1]],
    'limit' => 1,
  ]);
  if (count($joins) === 0) {
    civicrm_api4('UFJoin', 'create', [
      'checkPermissions' => FALSE,
      'values' => ['module' => 'Profile', 'uf_group_id' => 1, 'is_active' => TRUE, 'weight' => 1],
    ]);
    echo "Profile 1 exposed as standalone form (UFJoin module Profile)\n";
  }
  else {
    echo "Profile 1 already exposed as standalone form\n";
  }

  // … and anonymous visitors need the profile permissions.
  $roles = civicrm_api4('Role', 'get', [
    'checkPermissions' => FALSE,
    'select' => ['id', 'permissions'],
    'where' => [['name', '=', 'everyone']],
  ]);
  if (count($roles) > 0) {
    $needed = ['profile create', 'profile listings and forms'];
    $missing = array_values(array_filter($needed, fn($p) => !in_array($p, $roles[0]['permissions'], TRUE)));
    if (count($missing) > 0) {
      civicrm_api4('Role', 'update', [
        'checkPermissions' => FALSE,
        'where' => [['id', '=', $roles[0]['id']]],
        'values' => ['permissions' => array_merge($roles[0]['permissions'], $missing)],
      ]);
      echo 'Granted to everyone role: ' . implode(', ', $missing) . "\n";
    }
    else {
      echo "everyone role already has profile permissions\n";
    }
  }
}

function seed_ensureEvent(): void {
  $rows = civicrm_api4('Event', 'get', [
    'checkPermissions' => FALSE,
    'select' => ['id', 'title'],
    'limit' => 1,
  ]);
  if (count($rows) > 0) {
    echo "Event exists: id {$rows[0]['id']}\n";
    return;
  }
  $start = new DateTime('now');
  $start->modify('+1 month');
  $created = civicrm_api4('Event', 'create', [
    'checkPermissions' => FALSE,
    'values' => [
      'title' => 'Berlin Streams Demo Event',
      'event_type_id' => 1,
      'start_date' => $start->format('Y-m-d') . ' 18:00:00',
      'is_active' => TRUE,
      'is_public' => TRUE,
      'is_online_registration' => TRUE,
      'is_monetary' => FALSE,
      'summary' => 'Fixture event for theme testing — public info + registration pages.',
    ],
  ]);
  echo "Event created: id {$created[0]['id']} (page lists assume id 1)\n";
}

/**
 * ASCII slug for fixture e-mail addresses (Ayşe → ayse). */
function seed_slug(string $s): string {
  $normalized = Normalizer::normalize($s, Normalizer::FORM_D);
  $noAccents = preg_replace('/\p{Mn}/u', '', $normalized);
  $noAccents = str_replace('ß', 'ss', $noAccents);
  return mb_strtolower($noAccents);
}

/**
 * Seed ~24 sample contacts (with e-mail, city, contributions) so result
 * tables — SearchKit, contact/contribution search — show real rows
 * instead of empty states. One contact ("Bertha Beispiel") is enriched
 * with phone, activities and contributions for a populated contact summary
 * (external_identifier "berlinstreams-demo", resolved by the visual spec).
 */
function seed_ensureSampleData(): void {
  $existing = civicrm_api4('Contact', 'get', [
    'checkPermissions' => FALSE,
    'select' => ['id'],
    'where' => [['source', '=', SEED_SAMPLE_SOURCE]],
    'limit' => 1,
  ]);
  if (count($existing) > 0) {
    echo "Sample contacts already seeded\n";
    return;
  }

  $individuals = [
    ['Bertha', 'Beispiel', 'Berlin'], ['Ayşe', 'Demir', 'Berlin'],
    ['Jonas', 'Krüger', 'Berlin'], ['Fatima', 'Haddad', 'Berlin'],
    ['Ole', 'Petersen', 'Hamburg'], ['Marta', 'Kowalska', 'Berlin'],
    ['Deniz', 'Yılmaz', 'Berlin'], ['Clara', 'Schmidt', 'Potsdam'],
    ['Viktor', 'Iwanow', 'Leipzig'], ['Nguyen', 'Thi Lan', 'Berlin'],
    ['Karim', 'El-Sayed', 'Berlin'], ['Ida', 'Lindgren', 'Berlin'],
    ['Pavel', 'Novák', 'Dresden'], ['Sofia', 'Rossi', 'Berlin'],
    ['Tarek', 'Aziz', 'Berlin'], ['Helga', 'Brandt', 'Cottbus'],
    ['Milan', 'Petrović', 'Berlin'], ['Yuki', 'Tanaka', 'Berlin'],
    ['Amara', 'Okafor', 'Berlin'], ['Sven', 'Johansson', 'Rostock'],
  ];
  $orgs = [
    ['Kiezbüro Neukölln e.V.', 'Berlin'], ['Kulturhaus Mitte gGmbH', 'Berlin'],
    ['Nachbarschaftsgarten Pankow', 'Berlin'], ['Stadtteilinitiative Wedding', 'Berlin'],
  ];

  $records = [];
  foreach ($individuals as [$first, $last, $city]) {
    $records[] = ['contact_type' => 'Individual', 'first_name' => $first, 'last_name' => $last, 'source' => SEED_SAMPLE_SOURCE];
  }
  foreach ($orgs as [$name, $city]) {
    $records[] = ['contact_type' => 'Organization', 'organization_name' => $name, 'source' => SEED_SAMPLE_SOURCE];
  }
  $contacts = civicrm_api4('Contact', 'save', [
    'checkPermissions' => FALSE,
    'records' => $records,
  ])->getArrayCopy();
  $cities = array_merge(
    array_map(fn($i) => $i[2], $individuals),
    array_map(fn($o) => $o[1], $orgs)
  );

  $individualsCount = count($individuals);
  $emailRecords = [];
  foreach ($contacts as $i => $c) {
    if ($i < $individualsCount) {
      $email = seed_slug($individuals[$i][0]) . '.' . str_replace(' ', '-', seed_slug($individuals[$i][1])) . '@example.org';
    }
    else {
      $orgName = $orgs[$i - $individualsCount][0];
      $email = 'info@' . preg_replace('/[^a-z0-9]+/', '-', seed_slug($orgName)) . '.example.org';
    }
    $emailRecords[] = ['contact_id' => $c['id'], 'email' => $email, 'is_primary' => TRUE];
  }
  civicrm_api4('Email', 'save', ['checkPermissions' => FALSE, 'records' => $emailRecords]);

  $addressRecords = [];
  foreach ($contacts as $i => $c) {
    $addressRecords[] = ['contact_id' => $c['id'], 'city' => $cities[$i], 'location_type_id' => 1, 'is_primary' => TRUE];
  }
  civicrm_api4('Address', 'save', ['checkPermissions' => FALSE, 'records' => $addressRecords]);

  // Contributions spread over the past year, mixed statuses → contribution
  // search and the demo contact's contributions tab have real rows.
  $amounts = [10, 25, 50, 75, 120];
  $contributions = [];
  foreach (array_slice($contacts, 0, $individualsCount) as $i => $c) {
    // 1-3 contributions each
    $n = ($i % 3) + 1;
    for ($k = 0; $k < $n; $k++) {
      $d = new DateTime('now');
      $d->modify('-' . ($i * 17 + $k * 45) . ' days');
      $contributions[] = [
        'contact_id' => $c['id'],
        'financial_type_id' => 1,
        'total_amount' => $amounts[($i + $k) % count($amounts)],
        'receive_date' => $d->format('Y-m-d'),
      // mostly Completed, some Pending
        'contribution_status_id' => (($i + $k) % 6 === 5) ? 2 : 1,
        'source' => SEED_SAMPLE_SOURCE,
      ];
    }
  }
  civicrm_api4('Contribution', 'save', ['checkPermissions' => FALSE, 'records' => $contributions]);

  // Enrich the demo contact for a populated contact summary.
  $demo = $contacts[0];
  civicrm_api4('Contact', 'update', [
    'checkPermissions' => FALSE,
    'where' => [['id', '=', $demo['id']]],
    'values' => ['external_identifier' => 'berlinstreams-demo', 'job_title' => 'Quartiersmanagerin', 'birth_date' => '1987-06-15'],
  ]);
  civicrm_api4('Phone', 'save', [
    'checkPermissions' => FALSE,
    'records' => [['contact_id' => $demo['id'], 'phone' => '030 12345678', 'location_type_id' => 1, 'phone_type_id' => 1, 'is_primary' => TRUE]],
  ]);
  civicrm_api4('Activity', 'save', [
    'checkPermissions' => FALSE,
    'records' => [
      ['activity_type_id' => 1, 'subject' => 'Kennenlernen im Kiezbüro', 'status_id' => 2, 'source_contact_id' => $demo['id'], 'target_contact_id' => [$demo['id']]],
      ['activity_type_id' => 2, 'subject' => 'Rückruf wegen Spendenquittung', 'status_id' => 1, 'source_contact_id' => $demo['id'], 'target_contact_id' => [$demo['id']]],
      ['activity_type_id' => 3, 'subject' => 'Einladung Sommerfest verschickt', 'status_id' => 2, 'source_contact_id' => $demo['id'], 'target_contact_id' => [$demo['id']]],
    ],
  ]);
  echo 'Seeded ' . count($contacts) . ' sample contacts, ' . count($contributions) . " contributions, demo contact id {$demo['id']}\n";
}

/**
 * SearchKit fixture: saved search + table display + Afform route, so the
 * catalog shows an actual SearchKit result table (sortable headers, row
 * actions, pager) at /civicrm/berlinstreams-searchkit.
 */
function seed_ensureSearchkitDemo(): void {
  $search = civicrm_api4('SavedSearch', 'save', [
    'checkPermissions' => FALSE,
    'records' => [[
      'name' => 'berlinstreams_contacts',
      'label' => 'Berlin Streams Kontakte',
      'api_entity' => 'Contact',
      'api_params' => [
        'version' => 4,
        'select' => ['id', 'sort_name', 'contact_type:label', 'email_primary.email', 'address_primary.city', 'created_date'],
        'orderBy' => new stdClass(),
        'where' => [['is_deleted', '=', FALSE]],
      ],
    ],
    ],
    'match' => ['name'],
  ]);

  civicrm_api4('SearchDisplay', 'save', [
    'checkPermissions' => FALSE,
    'records' => [[
      'name' => 'berlinstreams_contacts_table',
      'label' => 'Berlin Streams Kontakte',
      'saved_search_id' => $search[0]['id'],
      'type' => 'table',
      'settings' => [
        'actions' => TRUE,
        'limit' => 15,
        'classes' => ['table', 'table-striped'],
        'pager' => ['show_count' => TRUE, 'expose_limit' => TRUE],
        'sort' => [['sort_name', 'ASC']],
        'columns' => [
          ['type' => 'field', 'key' => 'sort_name', 'label' => 'Name', 'sortable' => TRUE, 'link' => ['entity' => 'Contact', 'action' => 'view', 'join' => '', 'target' => '']],
          ['type' => 'field', 'key' => 'contact_type:label', 'label' => 'Typ', 'sortable' => TRUE],
          ['type' => 'field', 'key' => 'email_primary.email', 'label' => 'E-Mail', 'sortable' => TRUE],
          ['type' => 'field', 'key' => 'address_primary.city', 'label' => 'Stadt', 'sortable' => TRUE],
          ['type' => 'field', 'key' => 'created_date', 'label' => 'Erstellt', 'sortable' => TRUE],
        ],
      ],
    ],
    ],
    'match' => ['name'],
  ]);

  civicrm_api4('Afform', 'save', [
    'checkPermissions' => FALSE,
    'records' => [[
      'name' => 'berlinstreamsSearchkit',
      'title' => 'Berlin Streams SearchKit Demo',
      'description' => 'Fixture: SearchKit table display for theme testing',
      'type' => 'search',
      'server_route' => 'civicrm/berlinstreams-searchkit',
      'permission' => ['access CiviCRM'],
      'layout' => <<<'HTML'
<div af-fieldset="">
  <crm-search-display-table search-name="berlinstreams_contacts" display-name="berlinstreams_contacts_table"></crm-search-display-table>
</div>
HTML,
    ],
    ],
    'layoutFormat' => 'html',
  ]);
  echo "SearchKit fixture installed (/civicrm/berlinstreams-searchkit)\n";
}

function seed_main(): void {
  seed_installAfform();
  seed_ensureContributionPage();
  seed_ensureEvent();
  seed_ensureProfilePage();
  seed_ensureSampleData();
  seed_ensureSearchkitDemo();
  echo "\nFixtures done.\n";
}

seed_main();
