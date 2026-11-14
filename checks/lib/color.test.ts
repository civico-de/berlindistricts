import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { compositeOver, contrastRatio, formatRgba, mixSrgb, parseColor } from './color';

await describe('color', async () => {
  await test('parses hex, rgb(), color(srgb) and keywords; rejects the rest', () => {
    assert.deepEqual(parseColor('#fA0'), { r: 255, g: 170, b: 0, a: 1 });
    assert.deepEqual(parseColor('#00000080'), { r: 0, g: 0, b: 0, a: 128 / 255 });
    assert.deepEqual(parseColor('rgba(1, 2, 3, 0.5)'), { r: 1, g: 2, b: 3, a: 0.5 });
    assert.deepEqual(parseColor('white'), { r: 255, g: 255, b: 255, a: 1 });
    assert.deepEqual(parseColor('color(srgb 1 0 0.5 / 0.15)'), { r: 255, g: 0, b: 127.5, a: 0.15 });
    assert.equal(parseColor('#12345'), null);
    assert.equal(parseColor('var(--crm-c-gray-900)'), null);
  });

  await test('contrast ratio matches the WCAG reference values', () => {
    const black = parseColor('#000')!;
    const white = parseColor('#fff')!;
    assert.equal(contrastRatio(black, white), 21);
    assert.equal(contrastRatio(white, black), 21);
    assert.equal(contrastRatio(parseColor('#777')!, white).toFixed(2), '4.48');
  });

  await test('compositing a translucent colour mixes it into the base', () => {
    const half = compositeOver(parseColor('rgba(255, 0, 0, 0.5)')!, parseColor('#000')!);
    assert.equal(formatRgba(half), '#800000');
    const opaque = parseColor('#123456')!;
    assert.equal(compositeOver(opaque, parseColor('#fff')!), opaque);
  });

  await test('color-mix follows CSS Color 5', () => {
    const white = parseColor('#fff')!;
    const black = parseColor('#000')!;
    const clear = parseColor('transparent')!;
    // premultiplied: half white over transparent stays white, at half alpha
    assert.deepEqual(mixSrgb(white, 50, clear, null), { r: 255, g: 255, b: 255, a: 0.5 });
    // a percentage sum below 100 scales the alpha
    assert.equal(mixSrgb(white, 10, white, 10)!.a, 0.2);
    // omitted percentages complement each other or split evenly
    assert.equal(formatRgba(mixSrgb(white, 25, black, null)!), '#404040');
    assert.equal(formatRgba(mixSrgb(white, null, black, null)!), '#808080');
    assert.deepEqual(mixSrgb(white, 0, black, 0), { r: 0, g: 0, b: 0, a: 0 });
    // invalid percentages are rejected rather than guessed
    assert.equal(mixSrgb(white, 120, black, null), null);
    assert.equal(mixSrgb(white, Number.NaN, black, null), null);
  });
});
