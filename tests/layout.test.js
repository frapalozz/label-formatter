import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  chooseRotation,
  computePlacement,
  expandBox,
  normalizeRotation,
  SIZE_PRESETS,
  sheetSize,
  toPoints,
  visualSize,
} from '../src/layout.js';

const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} != ${b}`);

/** Applies pdf-lib's transform (translate, rotate CCW, scale) to a point. */
function transform(p, u, v) {
  const t = (p.rotate * Math.PI) / 180;
  const su = u * p.xScale, sv = v * p.yScale;
  return [p.x + su * Math.cos(t) - sv * Math.sin(t), p.y + su * Math.sin(t) + sv * Math.cos(t)];
}

/** Bounding box of the drawn content on the sheet. */
function drawnBounds(p, width, height) {
  const pts = [[0, 0], [width, 0], [0, height], [width, height]].map(([u, v]) => transform(p, u, v));
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  return { left: Math.min(...xs), right: Math.max(...xs), bottom: Math.min(...ys), top: Math.max(...ys) };
}

test('sheetSize returns 4×6 inches in points', () => {
  assert.deepEqual(sheetSize('portrait'), { width: 288, height: 432 });
  assert.deepEqual(sheetSize('landscape'), { width: 432, height: 288 });
  assert.deepEqual(sheetSize(), { width: 288, height: 432 });
});

test('normalizeRotation wraps to 0/90/180/270', () => {
  assert.equal(normalizeRotation(0), 0);
  assert.equal(normalizeRotation(-90), 270);
  assert.equal(normalizeRotation(450), 90);
  assert.equal(normalizeRotation(720), 0);
});

test('visualSize swaps dimensions for quarter turns', () => {
  assert.deepEqual(visualSize(10, 20, 0), { width: 10, height: 20 });
  assert.deepEqual(visualSize(10, 20, 90), { width: 20, height: 10 });
  assert.deepEqual(visualSize(10, 20, 270), { width: 20, height: 10 });
});

test('expandBox adds a margin but stays inside the page', () => {
  const view = [0, 0, 612, 792];
  assert.deepEqual(expandBox({ left: 100, bottom: 100, right: 200, top: 200 }, 10, view),
    { left: 90, bottom: 90, right: 210, top: 210 });
  assert.deepEqual(expandBox({ left: 2, bottom: 3, right: 610, top: 790 }, 10, view),
    { left: 0, bottom: 0, right: 612, top: 792 });
});

test('expandBox never returns an empty box', () => {
  const b = expandBox({ left: 50, bottom: 50, right: 50, top: 50 }, 0, [0, 0, 100, 100]);
  assert.ok(b.right - b.left >= 1 && b.top - b.bottom >= 1);
});

test('chooseRotation turns landscape content on a portrait sheet', () => {
  const sheet = sheetSize('portrait');
  assert.equal(chooseRotation(0, 400, 200, sheet, true), 90);
  assert.equal(chooseRotation(0, 200, 400, sheet, true), 0);
  assert.equal(chooseRotation(0, 400, 200, sheet, false), 0);
});

test('chooseRotation respects the page /Rotate value', () => {
  const sheet = sheetSize('portrait');
  // A portrait box shown rotated 90° looks landscape, so one more turn fixes it.
  assert.equal(chooseRotation(90, 200, 400, sheet, true), 180);
  // A landscape box shown rotated 90° already looks portrait.
  assert.equal(chooseRotation(90, 400, 200, sheet, true), 90);
  assert.equal(chooseRotation(270, 400, 200, sheet, false), 270);
});

test('chooseRotation leaves square content alone', () => {
  assert.equal(chooseRotation(0, 300, 300, sheetSize('portrait'), true), 0);
});

for (const rotation of [0, 90, 180, 270]) {
  test(`computePlacement centers and fits content at ${rotation}°`, () => {
    const sheet = sheetSize('portrait');
    const width = 300, height = 150;
    const p = computePlacement({ width, height, rotation, sheet });
    const b = drawnBounds(p, width, height);

    close((b.left + b.right) / 2, sheet.width / 2, 'centered x');
    close((b.bottom + b.top) / 2, sheet.height / 2, 'centered y');
    assert.ok(b.left > -1e-6 && b.right < sheet.width + 1e-6, 'fits horizontally');
    assert.ok(b.bottom > -1e-6 && b.top < sheet.height + 1e-6, 'fits vertically');
    close(p.xScale, p.yScale, 'keeps aspect ratio');
    const touchesW = Math.abs(b.right - b.left - sheet.width) < 1e-6;
    const touchesH = Math.abs(b.top - b.bottom - sheet.height) < 1e-6;
    assert.ok(touchesW || touchesH, 'as large as possible');
  });
}

test('computePlacement maps the content top to the right edge at 90° clockwise', () => {
  const sheet = sheetSize('portrait');
  const p = computePlacement({ width: 400, height: 200, rotation: 90, sheet });
  const [topX] = transform(p, 200, 200); // middle of the content's top edge
  const [bottomX] = transform(p, 200, 0);
  assert.ok(topX > bottomX);
});

test('computePlacement with stretch fills the whole sheet', () => {
  const sheet = sheetSize('portrait');
  for (const rotation of [0, 90]) {
    const p = computePlacement({ width: 300, height: 100, rotation, sheet, stretch: true });
    const b = drawnBounds(p, 300, 100);
    close(b.left, 0, 'left'); close(b.right, sheet.width, 'right');
    close(b.bottom, 0, 'bottom'); close(b.top, sheet.height, 'top');
  }
});

test('sheetSize orients any custom size', () => {
  const size = { width: 300, height: 200 };
  assert.deepEqual(sheetSize('portrait', size), { width: 200, height: 300 });
  assert.deepEqual(sheetSize('landscape', size), { width: 300, height: 200 });
});

test('toPoints converts inches and millimetres', () => {
  assert.equal(toPoints(4, 'in'), 288);
  close(toPoints(25.4, 'mm'), 72, 'mm');
});

test('every preset is a positive size with a unit', () => {
  for (const p of Object.values(SIZE_PRESETS)) {
    assert.ok(p.width > 0 && p.height > 0);
    assert.ok(p.unit === 'in' || p.unit === 'mm');
  }
});
