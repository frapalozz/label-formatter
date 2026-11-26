/**
 * Pure geometry helpers: sheet sizes, crop boxes, rotation and placement.
 * No DOM or PDF library access, so everything here is unit-testable in Node.
 *
 * Coordinates are PDF points (1/72 inch), origin bottom-left, y pointing up.
 */

export const POINTS_PER_INCH = 72;
export const POINTS_PER_MM = POINTS_PER_INCH / 25.4;

/** Common label sizes, in their own units. */
export const SIZE_PRESETS = Object.freeze({
  '4x6in': { width: 4, height: 6, unit: 'in' },
  '4x4in': { width: 4, height: 4, unit: 'in' },
  '100x150mm': { width: 100, height: 150, unit: 'mm' },
  'a6': { width: 105, height: 148, unit: 'mm' },
});

/** Converts inches or millimetres to points. */
export function toPoints(value, unit) {
  return value * (unit === 'mm' ? POINTS_PER_MM : POINTS_PER_INCH);
}

/**
 * Sheet in points, oriented: portrait puts the long side vertical,
 * landscape horizontal. Defaults to 4×6 inches.
 *
 * @param {'portrait'|'landscape'} [orientation]
 * @param {{width:number,height:number}} [size]  points, any orientation
 */
export function sheetSize(orientation = 'portrait', size = { width: 288, height: 432 }) {
  const short = Math.min(size.width, size.height);
  const long = Math.max(size.width, size.height);
  return orientation === 'landscape'
    ? { width: long, height: short }
    : { width: short, height: long };
}

/** Normalizes any rotation to 0, 90, 180 or 270. */
export function normalizeRotation(degrees) {
  const r = Math.round(degrees / 90) * 90;
  return ((r % 360) + 360) % 360;
}

/**
 * Grows a content box by `margin` points on every side, without going
 * past the page's visible area.
 *
 * @param {{left:number,bottom:number,right:number,top:number}} box
 * @param {number} margin
 * @param {[number,number,number,number]} view  page view box [x0, y0, x1, y1]
 */
export function expandBox(box, margin, view) {
  const [vx0, vy0, vx1, vy1] = view;
  const out = {
    left: Math.max(vx0, box.left - margin),
    bottom: Math.max(vy0, box.bottom - margin),
    right: Math.min(vx1, box.right + margin),
    top: Math.min(vy1, box.top + margin),
  };
  // Guarantee a non-empty box.
  if (out.right - out.left < 1) out.right = out.left + 1;
  if (out.top - out.bottom < 1) out.top = out.bottom + 1;
  return out;
}

/** Width/height of a box as it appears once rotated. */
export function visualSize(width, height, rotation) {
  return normalizeRotation(rotation) % 180 === 0
    ? { width, height }
    : { width: height, height: width };
}

/**
 * Picks the clockwise rotation to apply to a page's content.
 * Starts from the page's own /Rotate value; with `autoRotate`, turns it
 * another 90° when that makes its orientation match the sheet's.
 */
export function chooseRotation(pageRotation, width, height, sheet, autoRotate) {
  let r = normalizeRotation(pageRotation);
  if (!autoRotate) return r;
  const v = visualSize(width, height, r);
  const contentLandscape = v.width > v.height;
  const sheetLandscape = sheet.width > sheet.height;
  const nearlySquare = Math.abs(v.width - v.height) <= 1;
  if (!nearlySquare && contentLandscape !== sheetLandscape) r = normalizeRotation(r + 90);
  return r;
}

/**
 * Computes how to draw a box of `width`×`height` points, turned clockwise by
 * `rotation`, centered on `sheet`.
 *
 * Returns options for pdf-lib's `page.drawPage()`: x/y is the point the
 * embedded page's own origin lands on, `rotate` is counter-clockwise degrees.
 *
 * @param {object} p
 * @param {number} p.width     content width in its own (unrotated) space
 * @param {number} p.height    content height in its own (unrotated) space
 * @param {number} p.rotation  clockwise rotation, multiple of 90
 * @param {{width:number,height:number}} p.sheet
 * @param {boolean} [p.stretch=false]  fill the sheet, ignoring aspect ratio
 */
export function computePlacement({ width, height, rotation, sheet, stretch = false }) {
  const r = normalizeRotation(rotation);
  const v = visualSize(width, height, r);

  // Scale factors in the visual (rotated) frame.
  let sx, sy;
  if (stretch) {
    sx = sheet.width / v.width;
    sy = sheet.height / v.height;
  } else {
    sx = sy = Math.min(sheet.width / v.width, sheet.height / v.height);
  }

  // Back to the content's own axes.
  const xScale = r % 180 === 0 ? sx : sy;
  const yScale = r % 180 === 0 ? sy : sx;
  const w = width * xScale;
  const h = height * yScale;
  const cx = sheet.width / 2;
  const cy = sheet.height / 2;

  // pdf-lib rotates counter-clockwise around (x, y).
  let x, y;
  switch (r) {
    case 0: x = cx - w / 2; y = cy - h / 2; break;
    case 90: x = cx - h / 2; y = cy + w / 2; break;
    case 180: x = cx + w / 2; y = cy + h / 2; break;
    default: x = cx + h / 2; y = cy - w / 2; break; // 270
  }

  return { x, y, xScale, yScale, rotate: r === 0 ? 0 : -r };
}
