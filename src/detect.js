/**
 * Content detection: renders a page and finds the outermost non-white pixels.
 */

/** Longest side, in pixels, of the bitmap used for detection. */
const DETECTION_SIZE = 1400;

/**
 * Finds the bounding box of every pixel darker than white minus `tolerance`.
 * Pure function over RGBA data, so it can be tested without a browser.
 *
 * @param {Uint8ClampedArray|Uint8Array} data  RGBA pixels, row by row
 * @param {number} width
 * @param {number} height
 * @param {number} tolerance  0–255; higher ignores more light-grey pixels
 * @returns {{x0:number,y0:number,x1:number,y1:number}|null}
 *   pixel box, x1/y1 exclusive; null when the image is blank
 */
export function findContentBounds(data, width, height, tolerance) {
  const limit = 255 - tolerance;
  let x0 = width, y0 = height, x1 = -1, y1 = -1;

  for (let y = 0; y < height; y++) {
    let i = y * width * 4;
    for (let x = 0; x < width; x++, i += 4) {
      // Transparent pixels count as white paper.
      if (data[i + 3] === 0) continue;
      if (data[i] < limit || data[i + 1] < limit || data[i + 2] < limit) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }

  return x1 < 0 ? null : { x0, y0, x1: x1 + 1, y1: y1 + 1 };
}

/**
 * Renders a pdf.js page on white and returns its content box in PDF user
 * space (the same space pdf-lib's `embedPage` bounding box uses).
 *
 * @param {import('pdfjs-dist').PDFPageProxy} page
 * @param {number} tolerance
 * @returns {Promise<{blank:boolean, box:{left:number,bottom:number,right:number,top:number}, canvas:HTMLCanvasElement, pixelBounds:object|null}>}
 */
export async function detectContentBox(page, tolerance) {
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(4, DETECTION_SIZE / Math.max(base.width, base.height));
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;

  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const px = findContentBounds(data, canvas.width, canvas.height, tolerance);
  const [vx0, vy0, vx1, vy1] = page.view;

  if (!px) {
    return { blank: true, box: { left: vx0, bottom: vy0, right: vx1, top: vy1 }, canvas, pixelBounds: null };
  }

  // convertToPdfPoint undoes the viewport's scale, rotation and offset.
  const a = viewport.convertToPdfPoint(px.x0, px.y0);
  const b = viewport.convertToPdfPoint(px.x1, px.y1);
  return {
    blank: false,
    box: {
      left: Math.min(a[0], b[0]),
      bottom: Math.min(a[1], b[1]),
      right: Math.max(a[0], b[0]),
      top: Math.max(a[1], b[1]),
    },
    canvas,
    pixelBounds: px,
  };
}
