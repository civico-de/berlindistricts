<?php

declare(strict_types = 1);

use CRM_Berlindistricts_ExtensionUtil as E;

// The seed opens public routes; a web request to this file must never run it.
if (PHP_SAPI !== 'cli') {
  http_response_code(404);
  exit();
}

require_once __DIR__ . '/contribution-page.php';

/**
 * Install the demo fixtures in the site language with `cv scr demo/seed.php`.
 */

const SEED_AFFORM_LAYOUT = <<<'HTML'
  <af-form ctrl="afform">
    <af-entity data="{contact_type: 'Individual', source: 'berlinstreams-demo'}" type="Contact" name="Individual1" label="Individual 1" actions="{create: true, update: false}" security="RBAC" />
    <fieldset af-fieldset="Individual1" class="af-container berlin-contact-form" af-title="Contact details">
      <div class="berlin-contact-fields">
        <af-field name="first_name" />
        <af-field name="last_name" />
        <af-field name="email_primary.email" defn="{required: true}" />
        <af-field name="gender_id" />
        <af-field name="birth_date" />
        <af-field name="preferred_communication_method" />
        <af-field name="do_not_email" />
      </div>
    </fieldset>
    <button class="af-button btn btn-primary" crm-icon="fa-check" ng-click="afform.submit()">Create contact</button>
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
        'title' => E::ts('Create a demo contact'),
        'navigation' => ['parent' => 'Contacts', 'label' => E::ts('Create a demo contact')],
        'type' => 'form',
        'server_route' => 'civicrm/berlindistricts-demo',
        'permission' => ['*always allow*'],
        'layout' => strtr(SEED_AFFORM_LAYOUT, [
          'Contact details' => E::ts('Contact details'),
          'Create contact' => E::ts('Create contact'),
        ]),
      ],
    ],
    'layoutFormat' => 'html',
  ]);
  echo "Afform fixture \"berlindistricts-demo\" installed\n";
}

function seed_existingDemoId(string $entity, string $title): ?int {
  $titles = [$title, str_replace('Berlin Districts', 'Berlin Streams', $title)];
  if ($entity === 'ContributionPage') {
    $titles = array_merge($titles, [
      'Berlin Districts Demo Donation',
      'Berlin Districts Demo Spende',
      'Berlin Streams Demo Spende',
    ]);
  }
  $rows = civicrm_api4($entity, 'get', [
    'checkPermissions' => FALSE,
    'select' => ['id', 'title'],
    'where' => [['title', 'IN', $titles]],
    'limit' => 2,
  ]);
  if (count($rows) > 1) {
    throw new RuntimeException("Expected at most one fixture for {$title}");
  }
  if (count($rows) === 0) {
    return NULL;
  }
  $row = seed_row($rows[0]);
  $id = seed_id($row);
  if ($row['title'] !== $title) {
    civicrm_api4($entity, 'update', [
      'checkPermissions' => FALSE,
      'where' => [['id', '=', $id]],
      'values' => ['title' => $title],
    ]);
  }
  return $id;
}

/**
 * Translate known fixture text while preserving edits made on the demo site.
 *
 * @param array<int, array<int, mixed>> $where
 * @param list<string> $sourceValues
 */
function seed_translateValue(string $entity, array $where, string $field, array $sourceValues, string $value): void {
  $where[] = [$field, 'IN', $sourceValues];
  $where[] = [$field, '!=', $value];
  civicrm_api4($entity, 'update', [
    'checkPermissions' => FALSE,
    'where' => $where,
    'values' => [$field => $value],
  ]);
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
  $eventId = seed_existingDemoId('Event', 'Berlin Districts Demo Event');
  if ($eventId === NULL) {
    $start = new DateTime('now');
    $start->modify('+1 month');
    $rows = civicrm_api4('Event', 'create', [
      'checkPermissions' => FALSE,
      'values' => [
        'title' => 'Berlin Districts Demo Event',
        'event_type_id' => 1,
        'start_date' => $start->format('Y-m-d') . ' 18:00:00',
        'is_active' => TRUE,
        'is_public' => TRUE,
        'is_online_registration' => TRUE,
        'is_monetary' => FALSE,
        'summary' => 'Fixture event for theme testing — public info + registration pages.',
      ],
    ]);
    $eventId = seed_id($rows[0]);
  }
  $profile = civicrm_api4('UFGroup', 'get', [
    'checkPermissions' => FALSE,
    'select' => ['id'],
    'where' => [['name', '=', 'event_registration'], ['is_active', '=', TRUE]],
  ])->single();
  $join = [
    'entity_table' => 'civicrm_event',
    'entity_id' => $eventId,
    'module' => 'CiviEvent',
    'uf_group_id' => seed_id($profile),
    'weight' => 1,
  ];
  civicrm_api4('UFJoin', 'save', [
    'checkPermissions' => FALSE,
    'match' => array_keys($join),
    'records' => [$join + ['is_active' => TRUE]],
  ]);
}

/**
 * ASCII slug for fixture e-mail addresses (Ayşe → ayse). */
function seed_slug(string $s): string {
  $normalized = Normalizer::normalize($s, Normalizer::FORM_D);
  if (!is_string($normalized)) {
    // Normalization failure (malformed input) — fall back to the raw
    // string rather than fatally erroring the seed.
    $normalized = $s;
  }
  $noAccents = preg_replace('/\p{Mn}/u', '', $normalized);
  if (!is_string($noAccents)) {
    // preg_replace only returns null on a regex engine error; fall back to
    // the un-stripped (but still normalized) string.
    $noAccents = $normalized;
  }
  $noAccents = str_replace('ß', 'ss', $noAccents);
  return mb_strtolower($noAccents);
}

/** Refresh only fields whose values still match the generated sample text. */
function seed_translateSampleData(): void {
  $sample = [['source', '=', SEED_SAMPLE_SOURCE]];
  foreach ([
    ['Neukölln Community Center', 'Kiezbüro Neukölln e.V.', E::ts('Neukölln Community Center')],
    ['Mitte Arts Center', 'Kulturhaus Mitte gGmbH', E::ts('Mitte Arts Center')],
    ['Pankow Community Garden', 'Nachbarschaftsgarten Pankow', E::ts('Pankow Community Garden')],
    ['Wedding Neighborhood Association', 'Stadtteilinitiative Wedding', E::ts('Wedding Neighborhood Association')],
  ] as [$english, $german, $value]) {
    seed_translateValue('Contact', $sample, 'organization_name', [$english, $german], $value);
  }
  $contact = [...$sample, ['external_identifier', '=', 'berlinstreams-demo']];
  seed_translateValue(
    'Contact',
    $contact,
    'job_title',
    ['Community manager', 'Quartiersmanagerin'],
    E::ts('Community manager'),
  );
  $id = seed_id(civicrm_api4('Contact', 'get', [
    'checkPermissions' => FALSE,
    'select' => ['id'],
    'where' => $contact,
  ])->single());
  foreach ([
    ['Meet the community center team', 'Kennenlernen im Kiezbüro', E::ts('Meet the community center team')],
    ['Follow up on a donation receipt', 'Rückruf wegen Spendenquittung', E::ts('Follow up on a donation receipt')],
    [
      'Sent the summer festival invitation',
      'Einladung Sommerfest verschickt',
      E::ts('Sent the summer festival invitation'),
    ],
  ] as [$english, $german, $value]) {
    seed_translateValue('Activity', [['source_contact_id', '=', $id]], 'subject', [$english, $german], $value);
  }
}

/**
 * Seed ~24 sample contacts so result tables show real rows; "Bertha Beispiel"
 * (external_identifier "berlinstreams-demo") is enriched for the contact summary.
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
    seed_translateSampleData();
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
    [E::ts('Neukölln Community Center'), 'Berlin'],
    [E::ts('Mitte Arts Center'), 'Berlin'],
    [E::ts('Pankow Community Garden'), 'Berlin'],
    [E::ts('Wedding Neighborhood Association'), 'Berlin'],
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
  // array<string, mixed>; array_values() makes the row keys list indexes.
  $contacts = array_values(array_map('seed_row', civicrm_api4('Contact', 'save', [
    'checkPermissions' => FALSE,
    'records' => $records,
  ])->getArrayCopy()));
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
      $domain = preg_replace('/[^a-z0-9]+/', '-', seed_slug($orgs[$i - $individualsCount][0]));
      if ($domain === NULL) {
        throw new \RuntimeException('Could not slug an organization name.');
      }
      $email = 'info@' . $domain . '.example.org';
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

  $demo = $contacts[0];
  $demoId = seed_id($demo);
  civicrm_api4('Contact', 'update', [
    'checkPermissions' => FALSE,
    'where' => [['id', '=', $demoId]],
    'values' => [
      'external_identifier' => 'berlinstreams-demo',
      'job_title' => E::ts('Community manager'),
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
        'subject' => E::ts('Meet the community center team'),
        'status_id' => 2,
        'source_contact_id' => $demoId,
        'target_contact_id' => [$demoId],
      ],
      [
        'activity_type_id' => 2,
        'subject' => E::ts('Follow up on a donation receipt'),
        'status_id' => 1,
        'source_contact_id' => $demoId,
        'target_contact_id' => [$demoId],
      ],
      [
        'activity_type_id' => 3,
        'subject' => E::ts('Sent the summer festival invitation'),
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

/** The same Angular feed runs as a standalone page and a personal dashlet. */
function seed_ensureActivityFeed(): void {
  civicrm_api4('Afform', 'save', [
    'checkPermissions' => FALSE,
    'layoutFormat' => 'html',
    'records' => [[
      'name' => 'berlinstreamsActivityFeed',
      'title' => E::ts('Recent activity'),
      'type' => 'search',
      'permission' => ['access CiviCRM'],
      'server_route' => 'civicrm/berlindistricts-feed',
      'placement' => ['dashboard_dashlet'],
      'requires' => ['berlinActivityFeed'],
      'layout' => '<div af-fieldset=""><berlin-activity-feed></berlin-activity-feed></div>',
    ]],
  ]);
  // Retire the demo list, retaining its saved search if any other displays use it.
  $name = 'berlinstreams_recent_activity';
  civicrm_api4('SearchDisplay', 'delete', [
    'checkPermissions' => FALSE,
    'where' => [['name', '=', $name], ['saved_search_id.name', '=', $name]],
  ]);
  $otherDisplays = civicrm_api4('SearchDisplay', 'get', [
    'checkPermissions' => FALSE,
    'select' => ['id'],
    'where' => [['saved_search_id.name', '=', $name]],
    'limit' => 1,
  ]);
  if (count($otherDisplays) === 0) {
    civicrm_api4('SavedSearch', 'delete', [
      'checkPermissions' => FALSE,
      'where' => [['name', '=', $name], ['api_entity', '=', 'Activity']],
    ]);
  }
}

/** Attribute the sample contact edit to the demo login in CiviCRM's change log. */
function seed_updateProfileAsDemoUser(int $assignee): void {
  $id = seed_id(civicrm_api4('Contact', 'get', [
    'checkPermissions' => FALSE,
    'select' => ['id'],
    'where' => [['source', '=', SEED_SAMPLE_SOURCE], ['email_primary.email', '=', 'marta.kowalska@example.org']],
  ])->single());
  $title = E::ts('Neighborhood projects coordinator');
  $session = CRM_Core_Session::singleton();
  $previous = $session->get('userID');
  try {
    $session->set('userID', $assignee);
    civicrm_api4('Contact', 'update', [
      'checkPermissions' => FALSE,
      'where' => [
        ['id', '=', $id],
        [
          'OR',
          [
            ['job_title', 'IS NULL'],
            ['job_title', 'IN', ['Neighborhood projects coordinator', 'Koordinatorin für Nachbarschaftsprojekte']],
          ],
        ],
        ['OR', [['job_title', 'IS NULL'], ['job_title', '!=', $title]]],
      ],
      'values' => ['job_title' => $title],
    ]);
  }
  finally {
    $session->set('userID', $previous);
  }
}

/**
 * Assign the demo work to the configured Standalone login's contact.
 */
function seed_dashboardContent(int $source): void {
  $login = getenv('BERLINDISTRICTS_DEMO_USER') ?: getenv('CIVIKITCHEN_DEMO_USER');
  if (!$login) {
    echo "Dashboard tasks skipped. After creating the demo login, set BERLINDISTRICTS_DEMO_USER and rerun the seed.\n";
    return;
  }
  $users = civicrm_api4('User', 'get', [
    'checkPermissions' => FALSE,
    'select' => ['contact_id'],
    'where' => [['username', '=', $login], ['is_active', '=', TRUE]],
  ]);
  if (count($users) === 0) {
    throw new RuntimeException('The configured demo login does not identify an active Standalone user.');
  }
  $assignee = seed_row($users->single())['contact_id'] ?? NULL;
  if (!is_int($assignee)) {
    throw new RuntimeException('The demo login must have a contact.');
  }
  $today = new DateTimeImmutable('today');
  $activities = [
    [
      'Confirm the room and equipment for community night',
      E::ts('Confirm the room and equipment for community night'),
      'Raum und Technik für den Kiezabend abstimmen',
      'Phone Call',
      'Scheduled',
      '+2 days 10:00',
      20,
    ],
    [
      'Discuss the neighborhood walk program',
      E::ts('Discuss the neighborhood walk program'),
      'Programm für den Kiezrundgang besprechen',
      'Meeting',
      'Scheduled',
      '+5 days 14:00',
      45,
    ],
    [
      'Confirmed the meeting point for the neighborhood walk',
      E::ts('Confirmed the meeting point for the neighborhood walk'),
      'Treffpunkt für den Kiezrundgang bestätigt',
      'Phone Call',
      'Completed',
      '-1 day 09:00',
      10,
    ],
    [
      'Collected ideas for the summer program',
      E::ts('Collected ideas for the summer program'),
      'Ideen für das Sommerprogramm gesammelt',
      'Meeting',
      'Completed',
      '-3 days 16:00',
      45,
    ],
    [
      'Sent the neighborhood invitation',
      E::ts('Sent the neighborhood invitation'),
      'Einladung an die Nachbarschaft verschickt',
      'Email',
      'Completed',
      '-2 days 11:30',
      15,
    ],
  ];
  foreach ($activities as [$english, $subject, $legacy, $type, $status, $when, $duration]) {
    $activity = civicrm_api4('Activity', 'get', [
      'checkPermissions' => FALSE,
      'select' => ['id'],
      'where' => [
        ['source_contact_id', '=', $source],
        ['subject', 'IN', [$subject, $english, $legacy]],
        ['is_deleted', '=', FALSE],
        ['is_current_revision', '=', TRUE],
      ],
    ]);
    if (count($activity) > 1) {
      throw new RuntimeException("Duplicate demo activity: {$subject}");
    }
    $values = [
      'subject' => $subject,
      'activity_type_id:name' => $type,
      'status_id:name' => $status,
      'activity_date_time' => $today->modify($when)->format('Y-m-d H:i:s'),
      'duration' => $duration,
      'source_contact_id' => $source,
      'target_contact_id' => [$source],
      'assignee_contact_id' => [$assignee],
    ];
    if (count($activity) === 1) {
      $values['id'] = seed_id($activity->single());
    }
    civicrm_api4('Activity', 'save', ['checkPermissions' => FALSE, 'records' => [$values]]);
  }
  seed_updateProfileAsDemoUser($assignee);
  seed_placeActivityDashlets($assignee);
  echo "Dashboard activity examples installed for the demo login.\n";
}

function seed_placeActivityDashlets(int $assignee): void {
  civicrm_api4('DashboardContact', 'initialize', ['checkPermissions' => FALSE, 'contactId' => $assignee]);
  // The local demo uses its seeded activity feed and works offline.
  civicrm_api4('DashboardContact', 'update', [
    'checkPermissions' => FALSE,
    'where' => [
      ['contact_id', '=', $assignee],
      ['dashboard_id.domain_id', '=', 'current_domain'],
      ['dashboard_id.name', '=', 'blog'],
      ['is_active', '=', TRUE],
    ],
    'values' => ['is_active' => FALSE],
  ]);
  // Core renders column 2 above its two side-by-side dashboard columns.
  foreach (['berlinstreamsActivityFeed' => [2, -1], 'activity' => [1, 0]] as $name => [$column, $weight]) {
    $dashlet = seed_id(civicrm_api4('Dashboard', 'get', [
      'checkPermissions' => FALSE,
      'select' => ['id'],
      'where' => [['name', '=', $name], ['domain_id', '=', 'current_domain'], ['is_active', '=', TRUE]],
    ])->single());
    $existing = civicrm_api4('DashboardContact', 'get', [
      'checkPermissions' => FALSE,
      'select' => ['column_no', 'weight', 'is_active'],
      'where' => [['contact_id', '=', $assignee], ['dashboard_id', '=', $dashlet]],
    ])->first();
    // Upgrade the original seeded position while respecting subsequent drag-and-drop changes.
    if ($existing !== NULL) {
      $row = seed_row($existing);
      if (
        $name !== 'berlinstreamsActivityFeed'
        || !$row['is_active']
        || $row['column_no'] !== 1
        || $row['weight'] !== -1
      ) {
        continue;
      }
    }
    civicrm_api4('DashboardContact', 'save', [
      'checkPermissions' => FALSE,
      'match' => ['contact_id', 'dashboard_id'],
      'records' => [[
        'contact_id' => $assignee,
        'dashboard_id' => $dashlet,
        'column_no' => $column,
        'weight' => $weight,
        'is_active' => TRUE,
      ]],
    ]);
  }
}

function seed_feedMembership(int $member): void {
  $organization = civicrm_api4('Contact', 'save', [
    'checkPermissions' => FALSE,
    'match' => ['external_identifier'],
    'records' => [[
      'external_identifier' => 'berlinstreams-demo-association',
      'contact_type' => 'Organization',
      'organization_name' => E::ts('Civic Rights Forum (Demo)'),
      'source' => SEED_SAMPLE_SOURCE,
    ]],
  ]);
  $organizationId = seed_id($organization->single());
  $name = E::ts('Supporting membership (Demo)');
  civicrm_api4('MembershipType', 'update', [
    'checkPermissions' => FALSE,
    'where' => [
      ['member_of_contact_id', '=', $organizationId],
      ['name', 'IN', ['Supporting membership (Demo)', 'Fördermitgliedschaft (Demo)']],
    ],
    'values' => ['name' => $name],
  ]);
  $type = civicrm_api4('MembershipType', 'save', [
    'checkPermissions' => FALSE,
    'match' => ['member_of_contact_id', 'name'],
    'records' => [[
      'member_of_contact_id' => $organizationId,
      'name' => $name,
      'financial_type_id:name' => 'Member Dues',
      'duration_unit' => 'year',
      'duration_interval' => 1,
      'period_type' => 'rolling',
      'minimum_fee' => 0,
      'is_active' => TRUE,
    ]],
  ]);
  $typeId = seed_id($type->single());
  $existing = civicrm_api4('Membership', 'get', [
    'checkPermissions' => FALSE,
    'select' => ['id'],
    'where' => [
      ['contact_id', '=', $member],
      ['membership_type_id', '=', $typeId],
      ['source', '=', SEED_SAMPLE_SOURCE],
    ],
  ]);
  if (count($existing) === 0) {
    civicrm_api4('Membership', 'create', [
      'checkPermissions' => FALSE,
      'values' => [
        'contact_id' => $member,
        'membership_type_id' => $typeId,
        'start_date' => date('Y-m-d'),
        'join_date' => date('Y-m-d'),
        'source' => SEED_SAMPLE_SOURCE,
      ],
    ]);
  }
}

function seed_eventContent(): int {
  $id = seed_existingDemoId('Event', 'Berlin Districts Demo Event');
  if ($id === NULL) {
    throw new RuntimeException('The demo event must exist before installing its program.');
  }
  $date = (new DateTimeImmutable('+28 days'))->format('Y-m-d');
  civicrm_api4('Event', 'update', [
    'checkPermissions' => FALSE,
    'where' => [['id', '=', $id]],
    'values' => [
      'summary' => E::ts('An evening for everyone who wants to help shape their neighborhood.'),
      'description' =>
        '<p>'
          . E::ts('Local groups will present their projects at the Mitte community center. Admission is free.')
          . '</p><ul>'
          . '<li>'
          . E::ts('6:00 PM · Welcome and introductions')
          . '</li><li>'
          . E::ts('6:30 PM · Ideas for the neighborhood walk')
          . '</li>'
          . '<li>'
          . E::ts('7:15 PM · Small group discussions')
          . '</li></ul>',
      'start_date' => $date . ' 18:00:00',
      'end_date' => $date . ' 20:00:00',
      'max_participants' => 36,
    ],
  ]);
  return $id;
}

/** Seed the donation and registration shown alongside contact activity. */
function seed_feedContent(): void {
  $source = seed_id(civicrm_api4('Contact', 'get', [
    'checkPermissions' => FALSE,
    'select' => ['id'],
    'where' => [['external_identifier', '=', 'berlinstreams-demo'], ['source', '=', SEED_SAMPLE_SOURCE]],
  ])->single());
  $event = seed_eventContent();
  $attendee = seed_id(civicrm_api4('Contact', 'get', [
    'checkPermissions' => FALSE,
    'select' => ['id'],
    'where' => [['source', '=', SEED_SAMPLE_SOURCE], ['email_primary.email', '=', 'clara.schmidt@example.org']],
  ])->single());
  civicrm_api4('Participant', 'save', [
    'checkPermissions' => FALSE,
    'match' => ['contact_id', 'event_id', 'source'],
    'records' => [[
      'contact_id' => $attendee,
      'event_id' => $event,
      'source' => SEED_SAMPLE_SOURCE,
      'status_id:name' => 'Registered',
      'role_id:name' => ['Attendee'],
      'register_date' => (new DateTimeImmutable('-20 minutes'))->format('Y-m-d H:i:s'),
    ]],
  ]);
  seed_feedMembership($source);
  seed_ensureActivityFeed();
  seed_dashboardContent($source);
  // Record the donation after the sample contacts and their audit entries.
  $donation = [
    'contact_id' => $source,
    'source' => SEED_SAMPLE_SOURCE,
    'trxn_id' => 'berlinstreams-demo-donation-70-eur',
    'financial_type_id:name' => 'Donation',
    'contribution_status_id:name' => 'Completed',
    'total_amount' => 70,
    'currency' => 'EUR',
    'receive_date' => date('Y-m-d H:i:s'),
  ];
  civicrm_api4('Contribution', 'save', [
    'checkPermissions' => FALSE,
    'records' => [$donation],
    'match' => ['trxn_id', 'source', 'contact_id'],
  ]);
}

/**
 * Saved search + table display + Afform route at /civicrm/berlindistricts-searchkit.
 */
function seed_ensureSearchkitDemo(): void {
  $savedSearch = [
    'name' => 'berlinstreams_contacts',
    'label' => E::ts('Berlin Districts contacts'),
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
      'where' => [['is_deleted', '=', FALSE], ['source', 'IN', [SEED_SAMPLE_SOURCE, 'berlinstreams-demo']]],
    ],
  ];
  $search = civicrm_api4('SavedSearch', 'save', [
    'checkPermissions' => FALSE,
    'records' => [$savedSearch],
    'match' => ['name'],
  ]);

  $searchDisplay = [
    'name' => 'berlinstreams_contacts_table',
    'label' => E::ts('Berlin Districts contacts'),
    'saved_search_id' => seed_id($search[0]),
    'type' => 'table',
    'settings' => [
      'actions' => TRUE,
      'headerCount' => TRUE,
      'toolbar' => [[
        'text' => E::ts('Create a demo contact'),
        'icon' => 'fa-plus',
        'style' => 'primary',
        'path' => 'civicrm/berlindistricts-demo',
      ]],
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
        ['type' => 'field', 'key' => 'contact_type:label', 'label' => E::ts('Type'), 'sortable' => TRUE],
        ['type' => 'field', 'key' => 'email_primary.email', 'label' => E::ts('Email'), 'sortable' => TRUE],
        ['type' => 'field', 'key' => 'address_primary.city', 'label' => E::ts('City'), 'sortable' => TRUE],
        ['type' => 'field', 'key' => 'created_date', 'label' => E::ts('Created'), 'sortable' => TRUE],
      ],
    ],
  ];
  civicrm_api4('SearchDisplay', 'save', [
    'checkPermissions' => FALSE,
    'records' => [$searchDisplay],
    'match' => ['name'],
  ]);

  seed_installContactDirectory();
}

function seed_installContactDirectory(): void {
  $searchAfform = [
    'name' => 'berlinstreamsSearchkit',
    'title' => E::ts('Demo contacts'),
    'navigation' => ['parent' => 'Contacts', 'label' => E::ts('Demo contacts')],
    'type' => 'search',
    'server_route' => 'civicrm/berlindistricts-searchkit',
    'permission' => ['access CiviCRM'],
    'layout' => strtr(
      <<<'HTML'
        <div af-fieldset="" class="berlin-contact-directory">
          <div class="af-container af-layout-cols" af-title="Filter contacts">
            <af-field name="sort_name" defn="{label: 'Name'}" />
            <af-field name="address_primary.city" defn="{label: 'City'}" />
            <af-field name="contact_type" defn="{label: 'Contact type', input_attrs: {placeholder: 'All contact types'}}" />
          </div>
          <crm-search-display-table search-name="berlinstreams_contacts" display-name="berlinstreams_contacts_table"></crm-search-display-table>
        </div>
        HTML,
      [
        'Filter contacts' => E::ts('Filter contacts'),
        'City' => E::ts('City'),
        'All contact types' => E::ts('All contact types'),
        'Contact type' => E::ts('Contact type'),
      ],
    ),
  ];
  civicrm_api4('Afform', 'save', [
    'checkPermissions' => FALSE,
    'records' => [$searchAfform],
    'layoutFormat' => 'html',
  ]);
  echo "SearchKit fixture installed (/civicrm/berlindistricts-searchkit)\n";
}

/**
 * Refuse to run outside a demo/dev install: the seed opens public routes and
 * grants anonymous a profile permission. No environment marker counts as
 * production; BERLINDISTRICTS_DEMO=1 overrides for demos left on "Production".
 */
function seed_assertDemoEnvironment(): void {
  if (getenv('BERLINDISTRICTS_DEMO') === '1') {
    return;
  }
  $environment = Civi::settings()->get('environment');
  if (is_string($environment) && in_array($environment, ['Development', 'Staging'], TRUE)) {
    return;
  }
  throw new RuntimeException(
    'Refusing to seed: this install is not marked as a demo (CiviCRM environment "'
    . (is_string($environment) ? $environment : 'Production')
    . '"). Set the environment to Development/Staging, or run with BERLINDISTRICTS_DEMO=1.',
  );
}

function seed_main(string $mode): void {
  seed_assertDemoEnvironment();
  if ($mode === 'check') {
    return;
  }
  if ($mode === 'content') {
    seed_feedContent();
    return;
  }
  if ($mode === 'pages') {
    seed_installAfform();
    seed_ensureSearchkitDemo();
    return;
  }
  if ($mode !== 'all') {
    throw new InvalidArgumentException('Expected seed mode all, check, content or pages.');
  }
  seed_installAfform();
  seed_ensureContributionPage();
  seed_ensureEvent();
  seed_ensureProfilePage();
  seed_ensureSampleData();
  seed_feedContent();
  seed_ensureSearchkitDemo();
  echo "\nFixtures done.\n";
}

// Hosted demo provisioners may include this file from their own CLI script.
seed_main(isset($argv[1]) && realpath($argv[0]) === __FILE__ ? $argv[1] : 'all');
