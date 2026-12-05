<?php

declare(strict_types = 1);

use CRM_Berlindistricts_ExtensionUtil as E;

function seed_ensureContributionPage(): void {
  $pageId = seed_existingDemoId('ContributionPage', E::ts('Berlin Districts Demo Donation'));
  // @mago-expect lint:no-else-clause
  // Both branches set $pageId; the function continues, so no guard clause.
  if ($pageId !== NULL) {
    $where = [['id', '=', $pageId]];
    seed_translateValue(
      'ContributionPage',
      $where,
      'pay_later_text',
      ['I will pay by bank transfer', 'Ich überweise den Betrag'],
      E::ts('I will pay by bank transfer'),
    );
    seed_translateValue(
      'ContributionPage',
      $where,
      'pay_later_receipt',
      ['Please pay by bank transfer.', 'Bitte überweisen Sie den Betrag.'],
      E::ts('Please pay by bank transfer.'),
    );
    echo "Contribution page exists: id {$pageId}\n";
  }
  else {
    $created = civicrm_api4('ContributionPage', 'create', [
      'checkPermissions' => FALSE,
      'values' => [
        'title' => E::ts('Berlin Districts Demo Donation'),
        'financial_type_id' => 1,
        'is_active' => TRUE,
        'is_monetary' => TRUE,
        'is_pay_later' => TRUE,
        'pay_later_text' => E::ts('I will pay by bank transfer'),
        'pay_later_receipt' => E::ts('Please pay by bank transfer.'),
        'is_email_receipt' => FALSE,
        'intro_text' => '<p>Fixture page for theme testing — public contribution form.</p>',
      ],
    ]);
    $pageId = seed_id($created[0]);
    echo "Contribution page created: id {$pageId}\n";
  }

  seed_ensureDonationAmounts($pageId);
}

function seed_ensureDonationAmounts(int $pageId): void {
  $linked = civicrm_api4('PriceSetEntity', 'get', [
    'checkPermissions' => FALSE,
    'select' => ['price_set_id', 'price_set_id.name'],
    'where' => [['entity_table', '=', 'civicrm_contribution_page'], ['entity_id', '=', $pageId]],
  ]);
  if (count($linked) > 0) {
    $link = seed_row($linked->single());
    if ($link['price_set_id.name'] === 'berlinstreams_demo_amounts' && is_int($link['price_set_id'])) {
      seed_translateDonationAmounts($link['price_set_id']);
    }
    echo "Price set already attached to the contribution page\n";
    return;
  }

  $priceSet = civicrm_api4('PriceSet', 'save', [
    'checkPermissions' => FALSE,
    'match' => ['name'],
    'records' => [[
      'name' => 'berlinstreams_demo_amounts',
      'title' => 'Berlin Districts Demo Amounts',
      // CiviContribute
      'extends' => [2],
      'financial_type_id' => 1,
      'is_active' => TRUE,
      'is_quick_config' => TRUE,
    ]],
  ]);
  $priceField = civicrm_api4('PriceField', 'save', [
    'checkPermissions' => FALSE,
    'match' => ['price_set_id', 'name'],
    'records' => [[
      'price_set_id' => seed_id($priceSet[0]),
      'name' => 'contribution_amount',
      'label' => E::ts('Donation amount'),
      'html_type' => 'Radio',
      'is_active' => TRUE,
      'is_required' => TRUE,
      'is_display_amounts' => FALSE,
    ]],
  ]);
  foreach ([10, 25, 50] as $amount) {
    civicrm_api4('PriceFieldValue', 'save', [
      'checkPermissions' => FALSE,
      'match' => ['price_field_id', 'name'],
      'records' => [[
        'price_field_id' => seed_id($priceField[0]),
        'name' => "amount_{$amount}",
        'label' => CRM_Utils_Money::format($amount),
        'amount' => $amount,
        'financial_type_id' => 1,
        'is_active' => TRUE,
        'is_default' => $amount === 25,
      ]],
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
  echo "Price set attached to contribution page {$pageId}\n";
}

function seed_translateDonationAmounts(int $setId): void {
  civicrm_api4('PriceSet', 'update', [
    'checkPermissions' => FALSE,
    'where' => [['id', '=', $setId], ['title', '=', 'Berlin Streams Demo Amounts']],
    'values' => ['title' => 'Berlin Districts Demo Amounts'],
  ]);
  $field = [['price_set_id', '=', $setId], ['name', '=', 'contribution_amount']];
  seed_translateValue('PriceField', $field, 'label', ['Donation amount', 'Spendenbetrag'], E::ts('Donation amount'));
  civicrm_api4('PriceField', 'update', [
    'checkPermissions' => FALSE,
    'where' => $field,
    'values' => ['is_display_amounts' => FALSE],
  ]);
  foreach ([10, 25, 50] as $amount) {
    civicrm_api4('PriceFieldValue', 'update', [
      'checkPermissions' => FALSE,
      'where' => [
        ['price_field_id.price_set_id', '=', $setId],
        ['price_field_id.name', '=', 'contribution_amount'],
        ['name', '=', "amount_{$amount}"],
        ['amount', '=', $amount],
      ],
      'values' => ['label' => CRM_Utils_Money::format($amount)],
    ]);
  }
}
