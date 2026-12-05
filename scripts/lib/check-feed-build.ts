import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import manifest from '../../js/afreact/berlin-feed.json' with { type: 'json' };

const root = new URL('../../', import.meta.url);

export function checkFeedBuild(): void {
  const hashes = new Map(Object.entries(manifest.files));
  const expected = [...manifest.scripts, manifest.entry];
  if (hashes.size !== expected.length) {
    throw new Error('The compiled feed manifest must cover every script and the generated module.');
  }
  const sources = [...expected, manifest.template.replace(/^~\//, 'ang/')];
  for (const [index, path] of sources.entries()) {
    const hash = createHash('sha256')
      .update(readFileSync(new URL(path, root)))
      .digest('hex');
    const stored = index === expected.length ? manifest.templateHash : hashes.get(path);
    if (hash !== stored) {
      throw new Error(
        `The compiled feed differs from ${path}. Rebuild it with afreact's compile-component.mjs.`,
      );
    }
  }
}
