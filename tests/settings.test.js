import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULTS,
  convertLength,
  displaySize,
  normalize,
  sizeLabel,
  sizeTag,
  toConvertOptions,
} from '../src/settings.js';

test('normalize fills missing values with defaults', () => {
  assert.deepEqual(normalize({}), { ...DEFAULTS });
});

test('normalize rejects unknown presets and clamps numbers', () => {
  const s = normalize({ sizePreset: 'huge', marginMm: 99, tolerance: -5, customWidth: 0.1, customUnit: 'in' });
  assert.equal(s.sizePreset, '4x6in');
  assert.equal(s.marginMm, 20);
  assert.equal(s.tolerance, 0);
  assert.equal(s.customWidth, 0.5);
});

test('normalize uses unit-specific limits for custom sizes', () => {
  const s = normalize({ sizePreset: 'custom', customWidth: 5000, customHeight: 'abc', customUnit: 'mm' });
  assert.equal(s.customWidth, 1000);
  assert.equal(s.customHeight, 150);
});

test('displaySize orients presets and custom sizes', () => {
  assert.deepEqual(displaySize({ ...DEFAULTS }), { width: 4, height: 6, unit: 'in' });
  assert.deepEqual(displaySize({ ...DEFAULTS, orientation: 'landscape' }), { width: 6, height: 4, unit: 'in' });
  assert.deepEqual(
    displaySize({ ...DEFAULTS, sizePreset: 'custom', customWidth: 150, customHeight: 100, customUnit: 'mm' }),
    { width: 100, height: 150, unit: 'mm' },
  );
});

test('size label and tag', () => {
  assert.equal(sizeLabel({ ...DEFAULTS }), '4×6 in');
  assert.equal(sizeTag({ ...DEFAULTS }), '4x6in');
  const custom = { ...DEFAULTS, sizePreset: 'custom', customWidth: 2.25, customHeight: 1.25, customUnit: 'in', orientation: 'landscape' };
  assert.equal(sizeTag(custom), '2.25x1.25in');
});

test('convertLength keeps the physical size', () => {
  assert.equal(convertLength(4, 'in', 'mm'), 101.6);
  assert.equal(convertLength(150, 'mm', 'in'), 5.91);
  assert.equal(convertLength(3, 'mm', 'mm'), 3);
});

test('toConvertOptions builds the sheet in points', () => {
  assert.deepEqual(toConvertOptions({ ...DEFAULTS }).sheet, { width: 288, height: 432 });
  const mm = toConvertOptions({ ...DEFAULTS, sizePreset: 'custom', customWidth: 100, customHeight: 50, customUnit: 'mm', orientation: 'landscape' });
  assert.ok(Math.abs(mm.sheet.width - (100 * 72) / 25.4) < 1e-9);
  assert.ok(Math.abs(mm.sheet.height - (50 * 72) / 25.4) < 1e-9);
});
