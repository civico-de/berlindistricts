import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { analyze, buildRiverleaIndex, parseGroups, parseRules } from './custom-css';

const riverlea = buildRiverleaIndex([
  `.crm-container .crm-button-type-cancel,
   .crm-form-submit .cancel.crm-button {
     background: var(--crm-secondary-color);
     color: var(--crm-secondary-text-color);
     border: 1px solid #ccc;
   }
   @media (min-width: 40em) {
     .crm-container .crm-tab { padding: var(--crm-tab-padding); }
   }`,
]);

const stream = (custom: string) => `:root {\n  --crm-text-color: #111;\n}\n${custom}`;
const warnings = (custom: string) =>
  analyze('s', stream(custom), riverlea).filter((f) => f.severity === 'warn');

await describe('custom-css', async () => {
  await test('a documented stream with no variable-driven overrides produces no warning', () => {
    assert.deepEqual(
      warnings(`
/* Tabular numbers — no variable available */
.crm-container td {
  font-variant-numeric: tabular-nums;
}

/* Menubar has no variables upstream */
#civicrm-menu a {
  color: var(--crm-menubar-ink) !important;
  /* a comment inside a rule does not start a group */
  background: none;
}
`),
      [],
    );
  });

  await test('an undocumented group warns once', () => {
    const found = warnings(`
.crm-container td {
  font-variant-numeric: tabular-nums;
}
.crm-container th {
  font-weight: 600;
}
`);
    assert.equal(found.length, 1);
    assert.match(found[0].message, /no comment/);
  });

  await test('a top-level comment mid-paragraph starts its own documented group', () => {
    assert.deepEqual(
      warnings(`/* first */
.a { color: red; }
/* second */
.b { color: blue; }`),
      [],
    );
  });

  await test('overriding a property Riverlea drives through a variable warns', () => {
    const found = warnings(`/* white cancel */
.crm-container .crm-button-type-cancel {
  background: #fff;
}`);
    assert.equal(found.length, 1);
    assert.match(found[0].message, /--crm-secondary-color/);
  });

  await test('naming the variable in the group comment documents the override', () => {
    assert.deepEqual(
      warnings(`/* white cancel: --crm-secondary-color also paints dashlet headers */
.crm-container .crm-button-type-cancel {
  background: #fff;
}`),
      [],
    );
  });

  await test('properties Riverlea sets without a variable do not warn', () => {
    assert.deepEqual(
      warnings(`/* border */
.crm-container .crm-button-type-cancel { border: 2px solid; }`),
      [],
    );
  });

  await test('rules inside at-rules are indexed and parsed', () => {
    assert.equal(
      warnings(`/* tabs */
.crm-container .crm-tab { padding: 0; }`).length,
      1,
    );
    assert.deepEqual(parseRules('@media print { .x { color: red !important; } }'), [
      { selectors: ['.x'], declarations: [{ property: 'color', value: 'red', important: true }] },
    ]);
  });

  await test('braces and semicolons inside strings do not derail parsing', () => {
    const found = warnings(`/* decorative */
.x { content: "};"; }

/* override */
.crm-container .crm-button-type-cancel { background: red; }`);
    assert.equal(found.length, 1);
    assert.match(found[0].message, /--crm-secondary-color/);
  });

  await test('group lines point at the group start', () => {
    assert.deepEqual(
      parseGroups('\n/* c */\n.a { color: red; }').map((g) => g.line),
      [2],
    );
  });
});
