import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findContentBounds } from '../src/detect.js';

/** White RGBA image with optional pixels set to `color`. */
function image(width, height, pixels = [], color = [0, 0, 0, 255]) {
  const data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const [x, y] of pixels) data.set(color, (y * width + x) * 4);
  return data;
}

test('blank image has no content', () => {
  assert.equal(findContentBounds(image(10, 10), 10, 10, 20), null);
});

test('finds the outermost dark pixels (exclusive end)', () => {
  const data = image(20, 10, [[3, 2], [15, 7], [8, 5]]);
  assert.deepEqual(findContentBounds(data, 20, 10, 20), { x0: 3, y0: 2, x1: 16, y1: 8 });
});

test('light grey is ignored only above the tolerance', () => {
  const data = image(10, 10, [[5, 5]], [240, 240, 240, 255]);
  assert.equal(findContentBounds(data, 10, 10, 20), null);
  assert.deepEqual(findContentBounds(data, 10, 10, 5), { x0: 5, y0: 5, x1: 6, y1: 6 });
});

test('a single coloured channel counts as content', () => {
  const data = image(4, 4, [[1, 1]], [255, 0, 255, 255]);
  assert.deepEqual(findContentBounds(data, 4, 4, 20), { x0: 1, y0: 1, x1: 2, y1: 2 });
});

test('transparent pixels count as white', () => {
  const data = image(4, 4, [[2, 2]], [0, 0, 0, 0]);
  assert.equal(findContentBounds(data, 4, 4, 20), null);
});
