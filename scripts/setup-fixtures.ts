#!/usr/bin/env bun
/**
 * Install test fixtures in the Docker CiviCRM instance so that the
 * extraction and screenshot suites can cover Afform and public pages.
 *
 * Currently installs:
 *   - a demo Afform ("berlinstreams-demo") with common field types,
 *     reachable at /civicrm/berlinstreams-demo (also anonymously)
 *
 * Also reports whether the routes used by optional fixture pages exist
 * (contribution page 1, event 1, profile 1, DressCode extension).
 *
 * Usage: npm run fixtures
 */

import { execSync } from 'child_process';

const CONTAINER = process.env.CONTAINER || 'civicrm-buildkit';
const SITE = '/home/buildkit/buildkit/build/site/web';

function cv(cmd: string, input?: string): string {
  return execSync(`docker exec -i ${CONTAINER} bash -c "cd ${SITE} && cv ${cmd}"`, {
    encoding: 'utf-8',
    timeout: 60000,
    input,
  });
}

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

function installAfform(): void {
  const params = {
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
  };
  const out = cv("api4 Afform.save --in=json", JSON.stringify(params));
  console.log('✅ Afform fixture "berlinstreams-demo" installed');
  if (process.env.VERBOSE) console.log(out);
}

function reportRoute(label: string, apiCall: string, hint: string): void {
  try {
    const out = cv(apiCall);
    const rows = JSON.parse(out);
    if (Array.isArray(rows) && rows.length > 0) {
      console.log(`✅ ${label}: found (${JSON.stringify(rows[0]).slice(0, 80)}…)`);
    } else {
      console.warn(`⚠️  ${label}: not found — ${hint}`);
    }
  } catch (e) {
    console.warn(`⚠️  ${label}: could not check (${(e as Error).message.split('\n')[0]})`);
  }
}

function main(): void {
  try {
    cv('ev \'echo "ok\\n";\'');
  } catch {
    console.error(`Docker container "${CONTAINER}" is not running.`);
    process.exit(1);
  }

  installAfform();

  reportRoute(
    'Contribution page id 1 (public-contribution fixture)',
    'api4 ContributionPage.get \'{"select":["id","title"],"where":[["id","=",1]]}\'',
    'create a contribution page or adjust the id in the page lists'
  );
  reportRoute(
    'Event id 1 (public-event fixtures)',
    'api4 Event.get \'{"select":["id","title"],"where":[["id","=",1]]}\'',
    'create an event or adjust the id in the page lists'
  );
  reportRoute(
    'Profile gid 1 (public-profile fixture)',
    'api4 UFGroup.get \'{"select":["id","title"],"where":[["id","=",1]]}\'',
    'adjust the gid in the page lists'
  );
  reportRoute(
    'DressCode extension (component gallery)',
    'api4 Extension.get \'{"select":["key","status"],"where":[["key","=","dresscode"]]}\'',
    'install from https://civicrm.org/extensions/dresscode for the component-gallery page'
  );

  console.log('\nFixtures done. Re-run "npm run extract" / "npm run test:visual" to include them.');
}

main();
