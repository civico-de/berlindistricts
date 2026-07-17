#!/usr/bin/env bun
/**
 * Install test fixtures in the Docker CiviCRM instance so that the
 * extraction and screenshot suites can cover Afform and public pages.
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

function api4(entityAction: string, params: object): unknown {
  const out = cv(`api4 ${entityAction} --in=json`, { input: JSON.stringify(params) });
  return JSON.parse(out);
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
  const rows = api4('ContributionPage.get', { select: ['id', 'title'], limit: 1 }) as Array<{ id: number }>;
  if (rows.length > 0) {
    pageId = rows[0].id;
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
    }) as Array<{ id: number }>;
    pageId = created[0].id;
    console.log(`✅ Contribution page created: id ${pageId} (page lists assume id 1)`);
  }

  // Without a price set the public form fatals (isMembershipPriceSet() on null)
  const linked = api4('PriceSetEntity.get', {
    where: [['entity_table', '=', 'civicrm_contribution_page'], ['entity_id', '=', pageId]],
    limit: 1,
  }) as unknown[];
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
  }) as Array<{ id: number }>;
  const priceField = api4('PriceField.create', {
    values: {
      price_set_id: priceSet[0].id,
      name: 'contribution_amount',
      label: 'Spendenbetrag',
      html_type: 'Radio',
      is_active: true,
      is_required: true,
    },
  }) as Array<{ id: number }>;
  for (const [amount, label, isDefault] of [[10, '10 €', false], [25, '25 €', true], [50, '50 €', false]] as const) {
    api4('PriceFieldValue.create', {
      values: {
        price_field_id: priceField[0].id,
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
      price_set_id: priceSet[0].id,
    },
  });
  console.log(`✅ Price set attached to contribution page ${pageId} (10/25/50 €)`);
}

function ensureProfilePage(): void {
  // /civicrm/profile/create?gid=1 needs the profile exposed as standalone
  // form (UFJoin module "Profile") …
  const joins = api4('UFJoin.get', {
    where: [['module', '=', 'Profile'], ['uf_group_id', '=', 1]],
    limit: 1,
  }) as unknown[];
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
  }) as Array<{ id: number; permissions: string[] }>;
  if (roles.length > 0) {
    const needed = ['profile create', 'profile listings and forms'];
    const missing = needed.filter((p) => !roles[0].permissions.includes(p));
    if (missing.length > 0) {
      api4('Role.update', {
        where: [['id', '=', roles[0].id]],
        values: { permissions: [...roles[0].permissions, ...missing] },
      });
      console.log(`✅ Granted to everyone role: ${missing.join(', ')}`);
    } else {
      console.log('✅ everyone role already has profile permissions');
    }
  }
}

function ensureEvent(): void {
  const rows = api4('Event.get', { select: ['id', 'title'], limit: 1 }) as unknown[];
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
  }) as Array<{ id: number }>;
  console.log(`✅ Event created: id ${created[0]?.id} (page lists assume id 1)`);
}

function reportDressCode(): void {
  try {
    const rows = api4('Extension.get', {
      select: ['key', 'status'],
      where: [['key', '=', 'dresscode']],
    }) as Array<{ status: string }>;
    if (rows.length > 0 && rows[0].status === 'installed') {
      console.log('✅ DressCode extension installed (component gallery at /civicrm/dresscode)');
    } else {
      console.warn('⚠️  DressCode not installed — component-gallery page will be skipped. Install: cv ext:download dresscode');
    }
  } catch (e) {
    console.warn(`⚠️  DressCode check failed: ${(e as Error).message.split('\n')[0]}`);
  }
}

function main(): void {
  assertInstanceUp();
  installAfform();
  ensureContributionPage();
  ensureEvent();
  ensureProfilePage();
  reportDressCode();
  cv('flush');
  console.log('\nFixtures done. Re-run "npm run extract" / "npm run test:visual" to include them.');
}

main();
