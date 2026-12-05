import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { countOverrides, extractRootVars, extractVars, referencedVars } from './css-vars';
import snapshot from '../snapshots/riverlea-vars.json';
import { variableCoverage } from '../coverage';
import { checkReferences } from '../references';

await describe('Riverlea variable inventory', async () => {
  await test('counts only unconditional root settings for names also supplied by core', () => {
    const core = extractRootVars(
      ':root { --crm-text: black; --crm-paper: white; --crm-gap: 1rem }',
    );
    const css = `
      /* :root { --crm-paper: pink; } */
      :root { --crm-text: black; --crm-extension: 2rem; }
      :root { --crm-text: color-mix(in srgb, red 50%, blue); }
      .panel { --crm-paper: red; --crm-local: 3px; }
      @media print { :root { --crm-gap: 0; } }
    `;
    const stream = extractRootVars(css);
    assert.deepEqual([...stream.keys()], ['--crm-text', '--crm-extension']);
    assert.equal(stream.get('--crm-text'), 'color-mix(in srgb, red 50%, blue)');
    assert.equal(countOverrides(core, stream), 1);
    assert.equal(countOverrides(core, new Map()), 0);
    assert.equal(extractVars(css).get('--crm-local'), '3px');
    assert.equal(extractVars(css).get('--crm-gap'), '0');
  });

  await test('allows inherited light tokens, component tokens and optional fallbacks in dark CSS', () => {
    const globals = new Set(['--crm-from-light']);
    const css = readFileSync(
      new URL('../../tests/fixtures/css-references/reference-contexts.css.txt', import.meta.url),
      'utf8',
    );
    assert.deepEqual(checkReferences(css, globals, '.panel { --crm-local: black; }'), []);
    assert.deepEqual(
      referencedVars(css),
      new Set(['--crm-from-light', '--crm-unused', '--crm-optional', '--crm-local']),
    );
  });

  await test('only proves local inheritance for an explicit selector relationship', () => {
    const base = '.alpha { --crm-local: red; }';
    const dark = [
      '.alpha .child, .alpha > .child { color: var(--crm-local) }',
      '.beta, .alpha + .beta { color: var(--crm-local) }',
      '.unrelated { color: var(--crm-optional, green) }',
    ].join('\n');
    const issues = checkReferences(dark, new Set(), base);
    assert.deepEqual(
      issues.map((issue) => [issue.subject, issue.severity]),
      [
        ['.beta', 'info'],
        ['.alpha + .beta', 'info'],
      ],
    );
    assert.ok(issues.every((issue) => issue.message.includes('--crm-local')));
  });

  await test('a conditional light declaration applies in the same context in dark mode', () => {
    const base = '@media print { .panel { --crm-print-ink: black } }';
    const css =
      '@media print { .panel { color: var(--crm-print-ink) } } .panel { color: var(--crm-print-ink) }';
    const issues = checkReferences(css, new Set(), base);
    assert.deepEqual(
      issues.map((issue) => [issue.subject, issue.severity]),
      [['.panel', 'info']],
    );
  });

  await test('reports an unresolved global alias even when a component sets that name', () => {
    const css = readFileSync(
      new URL('../../tests/fixtures/css-references/unresolved-alias.css.txt', import.meta.url),
      'utf8',
    );
    const issues = checkReferences(css, new Set());
    assert.deepEqual(
      issues.map((issue) => [issue.subject, issue.severity]),
      [
        [':root', 'error'],
        ['.panel', 'error'],
      ],
    );
    assert.match(issues[0].message, /--crm-panel-ink/);
    assert.match(issues[1].message, /--crm-typo/);
  });
});

await test('coverage accepts a palette inheriting all critical defaults and flags an unavailable critical token', () => {
  const core = new Map(snapshot.light.map((name) => [name, 'fixture']));
  const dark = new Map(snapshot.dark.map((name) => [name, 'fixture']));
  const empty = new Map<string, string>();
  const check = () => variableCoverage('fixture', core, dark, empty, empty);
  assert.deepEqual(
    check().filter((finding) => finding.severity !== 'info'),
    [],
  );
  assert.match(check().at(-1)!.message, new RegExp(`0/${core.size} core variables set`));
  core.delete('--crm-link-color');
  dark.delete('--crm-link-color');
  assert.deepEqual(
    check()
      .filter((finding) => finding.severity === 'error')
      .map((finding) => finding.message),
    ['Missing light variable: --crm-link-color', 'Missing dark variable: --crm-link-color'],
  );
});
