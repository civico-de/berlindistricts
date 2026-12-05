import assert from 'node:assert/strict';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { DARK_MODES, PAGES, STREAMS } from '../scripts/lib/catalog';
import { exportHandbookGallery, galleryScreens } from '../scripts/export-handbook-gallery';

const images = STREAMS.flatMap((stream) =>
  DARK_MODES.flatMap((mode) => PAGES.map((page) => `${stream}/${mode}/${page.name}.png`)),
);
const normal = images.filter((file) => !file.endsWith('/dresscode.png'));

await test('the public gallery accepts the complete English matrix with or without DressCode', () => {
  for (const files of [normal, images]) {
    const screens = galleryScreens({ locale: 'en_US', images: files });
    assert.deepEqual(screens.slice(0, 2), ['searchkit-table', 'afform-demo']);
    assert.equal(screens.length * STREAMS.length * DARK_MODES.length, files.length);
  }
});

await test('the exporter identifies missing captures and never accepts a partial optional screen', () => {
  for (const files of [normal.slice(1), [...normal, 'mitte/light/dresscode.png']]) {
    assert.throws(() => galleryScreens({ locale: 'en_US', images: files }), /Missing /);
  }
});

await test('the public gallery rejects unchecked, duplicate and unlisted images', () => {
  assert.throws(() => galleryScreens({ locale: 'de_DE', images: normal }), /en_US/);
  assert.throws(
    () => galleryScreens({ locale: 'en_US', images: [...normal, normal[0]] }),
    /Duplicate/,
  );
  assert.throws(
    () => galleryScreens({ locale: 'en_US', images: [...normal, '../old.png'] }),
    /Unexpected/,
  );
});

await test('a failed capture keeps the existing handbook gallery intact', () => {
  const temp = mkdtempSync(join(tmpdir(), 'berlin-gallery-test-'));
  try {
    const source = join(temp, 'capture');
    const gallery = join(temp, 'gallery');
    mkdirSync(source);
    mkdirSync(gallery);
    writeFileSync(join(gallery, 'index.md'), '# Previous gallery');
    writeFileSync(
      join(source, 'capture.json'),
      JSON.stringify({ locale: 'en_US', images: normal }),
    );
    assert.throws(() => {
      exportHandbookGallery(source, gallery);
    }, /Missing regular capture/);
    assert.deepEqual(readdirSync(gallery), ['index.md']);
    assert.equal(readFileSync(join(gallery, 'index.md'), 'utf8'), '# Previous gallery');
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});

await test('a gallery cannot replace its own source or be written inside it', () => {
  const temp = mkdtempSync(join(tmpdir(), 'berlin-gallery-test-'));
  try {
    const gallery = join(temp, 'gallery');
    const capture = join(gallery, 'capture');
    mkdirSync(capture, { recursive: true });
    const input = join(capture, 'capture.json');
    writeFileSync(input, 'source');
    const alias = join(temp, 'alias');
    symlinkSync(gallery, alias, 'dir');
    for (const [from, to] of [
      [capture, gallery],
      [gallery, capture],
      [gallery, gallery],
      [capture, alias],
    ]) {
      assert.throws(() => {
        exportHandbookGallery(from, to);
      }, /must be separate/);
      assert.equal(readFileSync(input, 'utf8'), 'source');
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
});
