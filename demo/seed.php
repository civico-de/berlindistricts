<?php

declare(strict_types = 1);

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

/**
 * Assert an APIv4 result row is an array — rows always are at runtime, this
 * only narrows the type at the phpstan boundary (Result offsets are mixed).
 *
 * @return array<string, mixed>
 */
function seed_row(mixed $row): array {
  if (!is_array($row)) {
    throw new \RuntimeException('Unexpected non-array APIv4 result row.');
  }
  $out = [];
  foreach ($row as $key => $value) {
    if (!is_string($key)) {
      throw new \RuntimeException('Expected string-keyed APIv4 result row.');
    }
    $out[$key] = $value;
  }
  return $out;
}

/**
 * Extract an integer id from an APIv4 result row.
 */
function seed_id(mixed $row): int {
  $id = seed_row($row)['id'] ?? NULL;
  if (!is_int($id)) {
    throw new \RuntimeException('Expected integer id in APIv4 result row.');
  }
  return $id;
}

/**
 * Extract a list of string permissions from a Role APIv4 result row.
 *
 * @return list<string>
 */
function seed_permissions(mixed $row): array {
  $permissions = seed_row($row)['permissions'] ?? [];
  if (!is_array($permissions)) {
    throw new \RuntimeException('Expected array permissions in APIv4 result row.');
  }
  $out = [];
  foreach ($permissions as $p) {
    if (!is_string($p)) {
      throw new \RuntimeException('Expected string permission in APIv4 result row.');
    }
    $out[] = $p;
  }
  return $out;
}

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
  // @mago-expect lint:no-else-clause
  // Both branches set $pageId; the function continues, so no guard clause.
  if (count($rows) > 0) {
    $pageId = seed_id($rows[0]);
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
    $pageId = seed_id($created[0]);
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
      'price_set_id' => seed_id($priceSet[0]),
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
        'price_field_id' => seed_id($priceField[0]),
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
      'price_set_id' => seed_id($priceSet[0]),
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
  // @mago-expect lint:no-else-clause
  // Status echo per branch; the permission block below still has to run.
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

  // … and anonymous visitors need the permission for that ONE route.
  // "profile create" already satisfies CRM_Core_Permission::ufGroup(CREATE);
  // "profile listings and forms" would open every profile with listings.
  $roles = civicrm_api4('Role', 'get', [
    'checkPermissions' => FALSE,
    'select' => ['id', 'permissions'],
    'where' => [['name', '=', 'everyone']],
  ]);
  if (count($roles) > 0) {
    $rolePermissions = seed_permissions($roles[0]);
    $needed = ['profile create'];
    $missing = array_values(array_filter($needed, fn ($p) => !in_array($p, $rolePermissions, TRUE)));
    // @mago-expect lint:no-else-clause
    // Symmetric status echo, nested in an if — nothing to return early from.
    if (count($missing) > 0) {
      civicrm_api4('Role', 'update', [
        'checkPermissions' => FALSE,
        'where' => [['id', '=', seed_id($roles[0])]],
        'values' => ['permissions' => array_merge($rolePermissions, $missing)],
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
    echo 'Event exists: id ' . seed_id($rows[0]) . "\n";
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
  echo 'Event created: id ' . seed_id($created[0]) . " (page lists assume id 1)\n";
}

/**
 * ASCII slug for fixture e-mail addresses (Ayşe → ayse). */
function seed_slug(string $s): string {
  $normalized = Normalizer::normalize($s, Normalizer::FORM_D);
  if ($normalized === FALSE) {
    // Normalization failure (malformed input) — fall back to the raw
    // string rather than fatally erroring the seed.
    $normalized = $s;
  }
  $noAccents = preg_replace('/\p{Mn}/u', '', $normalized);
  if ($noAccents === NULL) {
    // preg_replace only returns null on a regex engine error; fall back to
    // the un-stripped (but still normalized) string.
    $noAccents = $normalized;
  }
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
// @mago-expect lint:halstead
// Straight-line fixture data; splitting it is a refactor without test cover.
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
  $orgs = [
    ['Kiezbüro Neukölln e.V.', 'Berlin'],
    ['Kulturhaus Mitte gGmbH', 'Berlin'],
    ['Nachbarschaftsgarten Pankow', 'Berlin'],
    ['Stadtteilinitiative Wedding', 'Berlin'],
  ];

  $records = [];
  foreach ($individuals as [$first, $last, $city]) {
    $records[] = [
      'contact_type' => 'Individual',
      'first_name' => $first,
      'last_name' => $last,
      'source' => SEED_SAMPLE_SOURCE,
    ];
  }
  foreach ($orgs as [$name, $city]) {
    $records[] = ['contact_type' => 'Organization', 'organization_name' => $name, 'source' => SEED_SAMPLE_SOURCE];
  }
  // array_map('seed_row', ...) narrows the Result rows from mixed to
  // array<string, mixed> at this phpstan boundary (see seed_row()).
  $contacts = array_map('seed_row', civicrm_api4('Contact', 'save', [
    'checkPermissions' => FALSE,
    'records' => $records,
  ])->getArrayCopy());
  $cities = array_merge(
    array_map(fn ($i) => $i[2], $individuals),
    array_map(fn ($o) => $o[1], $orgs),
  );

  $individualsCount = count($individuals);
  $emailRecords = [];
  foreach ($contacts as $i => $c) {
    // @mago-expect lint:no-else-clause
    // Either/or $email inside a loop body; a guard clause would skip the row.
    if ($i < $individualsCount) {
      $email =
        seed_slug($individuals[$i][0]) . '.' . str_replace(' ', '-', seed_slug($individuals[$i][1])) . '@example.org';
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
    $addressRecords[] = [
      'contact_id' => $c['id'],
      'city' => $cities[$i],
      'location_type_id' => 1,
      'is_primary' => TRUE,
    ];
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
      $d->modify('-' . (($i * 17) + ($k * 45)) . ' days');
      $contributions[] = [
        'contact_id' => $c['id'],
        'financial_type_id' => 1,
        'total_amount' => $amounts[($i + $k) % count($amounts)],
        'receive_date' => $d->format('Y-m-d'),
        // mostly Completed, some Pending
        'contribution_status_id' => (($i + $k) % 6) === 5 ? 2 : 1,
        'source' => SEED_SAMPLE_SOURCE,
      ];
    }
  }
  civicrm_api4('Contribution', 'save', ['checkPermissions' => FALSE, 'records' => $contributions]);

  // Enrich the demo contact for a populated contact summary.
  $demo = $contacts[0];
  $demoId = seed_id($demo);
  civicrm_api4('Contact', 'update', [
    'checkPermissions' => FALSE,
    'where' => [['id', '=', $demoId]],
    'values' => [
      'external_identifier' => 'berlinstreams-demo',
      'job_title' => 'Quartiersmanagerin',
      'birth_date' => '1987-06-15',
    ],
  ]);
  $demoPhone = [
    'contact_id' => $demoId,
    'phone' => '030 12345678',
    'location_type_id' => 1,
    'phone_type_id' => 1,
    'is_primary' => TRUE,
  ];
  civicrm_api4('Phone', 'save', [
    'checkPermissions' => FALSE,
    'records' => [$demoPhone],
  ]);
  civicrm_api4('Activity', 'save', [
    'checkPermissions' => FALSE,
    'records' => [
      [
        'activity_type_id' => 1,
        'subject' => 'Kennenlernen im Kiezbüro',
        'status_id' => 2,
        'source_contact_id' => $demoId,
        'target_contact_id' => [$demoId],
      ],
      [
        'activity_type_id' => 2,
        'subject' => 'Rückruf wegen Spendenquittung',
        'status_id' => 1,
        'source_contact_id' => $demoId,
        'target_contact_id' => [$demoId],
      ],
      [
        'activity_type_id' => 3,
        'subject' => 'Einladung Sommerfest verschickt',
        'status_id' => 2,
        'source_contact_id' => $demoId,
        'target_contact_id' => [$demoId],
      ],
    ],
  ]);
  printf(
    "Seeded %d sample contacts, %d contributions, demo contact id %s\n",
    count($contacts),
    count($contributions),
    $demoId,
  );
}

/**
 * SearchKit fixture: saved search + table display + Afform route, so the
 * catalog shows an actual SearchKit result table (sortable headers, row
 * actions, pager) at /civicrm/berlinstreams-searchkit.
 */
function seed_ensureSearchkitDemo(): void {
  $savedSearch = [
    'name' => 'berlinstreams_contacts',
    'label' => 'Berlin Streams Kontakte',
    'api_entity' => 'Contact',
    'api_params' => [
      'version' => 4,
      'select' => [
        'id',
        'sort_name',
        'contact_type:label',
        'email_primary.email',
        'address_primary.city',
        'created_date',
      ],
      'orderBy' => new stdClass(),
      'where' => [['is_deleted', '=', FALSE]],
    ],
  ];
  $search = civicrm_api4('SavedSearch', 'save', [
    'checkPermissions' => FALSE,
    'records' => [$savedSearch],
    'match' => ['name'],
  ]);

  $searchDisplay = [
    'name' => 'berlinstreams_contacts_table',
    'label' => 'Berlin Streams Kontakte',
    'saved_search_id' => seed_id($search[0]),
    'type' => 'table',
    'settings' => [
      'actions' => TRUE,
      'limit' => 15,
      'classes' => ['table', 'table-striped'],
      'pager' => ['show_count' => TRUE, 'expose_limit' => TRUE],
      'sort' => [['sort_name', 'ASC']],
      'columns' => [
        [
          'type' => 'field',
          'key' => 'sort_name',
          'label' => 'Name',
          'sortable' => TRUE,
          'link' => ['entity' => 'Contact', 'action' => 'view', 'join' => '', 'target' => ''],
        ],
        ['type' => 'field', 'key' => 'contact_type:label', 'label' => 'Typ', 'sortable' => TRUE],
        ['type' => 'field', 'key' => 'email_primary.email', 'label' => 'E-Mail', 'sortable' => TRUE],
        ['type' => 'field', 'key' => 'address_primary.city', 'label' => 'Stadt', 'sortable' => TRUE],
        ['type' => 'field', 'key' => 'created_date', 'label' => 'Erstellt', 'sortable' => TRUE],
      ],
    ],
  ];
  civicrm_api4('SearchDisplay', 'save', [
    'checkPermissions' => FALSE,
    'records' => [$searchDisplay],
    'match' => ['name'],
  ]);

  $searchAfform = [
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
  ];
  civicrm_api4('Afform', 'save', [
    'checkPermissions' => FALSE,
    'records' => [$searchAfform],
    'layoutFormat' => 'html',
  ]);
  echo "SearchKit fixture installed (/civicrm/berlinstreams-searchkit)\n";
}

/**
 * Refuse to run outside a demo/dev install.
 *
 * The seed publishes fixtures on public routes and grants the anonymous role
 * a profile permission; on a real instance that is a data leak, not a fixture.
 * A missing environment marker counts as production — the caller has to say
 * so, and BERLINSTREAMS_DEMO=1 is the deliberate override for demo installs
 * that are (wrongly, but commonly) left on the "Production" default.
 */
function seed_assertDemoEnvironment(): void {
  if (getenv('BERLINSTREAMS_DEMO') === '1') {
    return;
  }
  $environment = Civi::settings()->get('environment');
  if (is_string($environment) && in_array($environment, ['Development', 'Staging'], TRUE)) {
    return;
  }
  throw new RuntimeException(
    'Refusing to seed: this install is not marked as a demo (CiviCRM environment "'
    . (is_string($environment) ? $environment : 'Production')
    . '"). Set the environment to Development/Staging, or run with BERLINSTREAMS_DEMO=1.',
  );
}

function seed_main(): void {
  seed_assertDemoEnvironment();
  seed_installAfform();
  seed_ensureContributionPage();
  seed_ensureEvent();
  seed_ensureProfilePage();
  seed_ensureSampleData();
  seed_ensureSearchkitDemo();
  echo "\nFixtures done.\n";
}

seed_main();
