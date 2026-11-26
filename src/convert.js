/**
 * PDF conversion: crop each page to its content and fit it on a label sheet.
 * Pages are embedded as vector form XObjects, never rasterized.
 */

import { detectContentBox } from './detect.js';
import { chooseRotation, computePlacement, expandBox } from './layout.js';
import { JSZip, pdfjs, pdfLib } from './vendor.js';

const THUMB_WIDTH = 88;

/**
 * @typedef {object} ConvertOptions
 * @property {{width:number,height:number}} sheet  output page size in points
 * @property {boolean} autoRotate   rotate content to match the sheet's orientation
 * @property {number} margin        points kept around the content
 * @property {number} tolerance     0–255 whiteness tolerance for detection
 * @property {boolean} stretch      fill the sheet, ignoring aspect ratio
 * @property {boolean} skipBlank    drop pages with no content
 */

/**
 * @param {Uint8Array} bytes  source PDF
 * @param {ConvertOptions} options
 * @returns {Promise<{bytes:Uint8Array, pageCount:number, sourcePageCount:number, sourceThumb:HTMLCanvasElement, resultThumb:HTMLCanvasElement}>}
 */
export async function convertPdf(bytes, options) {
  const { PDFDocument, degrees } = pdfLib();
  const source = await pdfjs().getDocument({ data: bytes.slice(0) }).promise;

  try {
    const sourceDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const out = await PDFDocument.create();
    const { sheet } = options;
    let sourceThumb = null;
    let kept = 0;

    for (let i = 1; i <= source.numPages; i++) {
      const page = await source.getPage(i);
      const detected = await detectContentBox(page, options.tolerance);
      if (i === 1) sourceThumb = thumbnailWithBox(detected);
      if (detected.blank && options.skipBlank && source.numPages > 1) continue;

      const box = expandBox(detected.box, options.margin, page.view);
      const width = box.right - box.left;
      const height = box.top - box.bottom;
      const rotation = chooseRotation(page.rotate, width, height, sheet, options.autoRotate);
      const placement = computePlacement({ width, height, rotation, sheet, stretch: options.stretch });

      const embedded = await out.embedPage(sourceDoc.getPage(i - 1), box);
      out.addPage([sheet.width, sheet.height]).drawPage(embedded, {
        x: placement.x,
        y: placement.y,
        xScale: placement.xScale,
        yScale: placement.yScale,
        rotate: degrees(placement.rotate),
      });
      kept++;
    }

    if (kept === 0) throw new Error('every page is blank');

    const result = await out.save();
    return {
      bytes: result,
      pageCount: kept,
      sourcePageCount: source.numPages,
      sourceThumb,
      resultThumb: await renderThumbnail(result),
    };
  } finally {
    await source.destroy();
  }
}

/** Joins several PDFs into one. */
export async function mergePdfs(list) {
  const { PDFDocument } = pdfLib();
  const merged = await PDFDocument.create();
  for (const bytes of list) {
    const doc = await PDFDocument.load(bytes);
    const pages = await merged.copyPages(doc, doc.getPageIndices());
    pages.forEach((p) => merged.addPage(p));
  }
  return merged.save();
}

/** Packs `{name, bytes}` entries into a ZIP blob, de-duplicating names. */
export async function buildZip(entries) {
  const zip = new (JSZip())();
  const used = new Map();
  for (const { name, bytes } of entries) {
    let unique = name;
    const n = used.get(name) || 0;
    if (n) unique = name.replace(/(\.[^.]+)?$/, (ext) => `_${n + 1}${ext}`);
    used.set(name, n + 1);
    zip.file(unique, bytes);
  }
  return zip.generateAsync({ type: 'blob' });
}

function thumbnailWithBox({ canvas, pixelBounds }) {
  const k = THUMB_WIDTH / canvas.width;
  const thumb = document.createElement('canvas');
  thumb.width = THUMB_WIDTH;
  thumb.height = Math.max(1, Math.round(canvas.height * k));
  const g = thumb.getContext('2d');
  g.drawImage(canvas, 0, 0, thumb.width, thumb.height);
  if (pixelBounds) {
    const { x0, y0, x1, y1 } = pixelBounds;
    g.strokeStyle = '#e00';
    g.lineWidth = 2;
    g.strokeRect(x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k);
  }
  thumb.title = 'Original page — red box is the detected content';
  return thumb;
}

async function renderThumbnail(bytes) {
  const doc = await pdfjs().getDocument({ data: bytes.slice(0) }).promise;
  try {
    const page = await doc.getPage(1);
    const viewport = page.getViewport({ scale: THUMB_WIDTH / page.getViewport({ scale: 1 }).width });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    canvas.title = 'Result — first output page';
    return canvas;
  } finally {
    await doc.destroy();
  }
}
