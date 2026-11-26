/**
 * Access to the third-party libraries loaded as <script> tags in index.html.
 * Versions are pinned there.
 */

export const PDFJS_VERSION = '3.11.174';
const PDFJS_CDN = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}`;

export function libsLoaded() {
  return Boolean(globalThis.pdfjsLib && globalThis.PDFLib && globalThis.JSZip);
}

export function pdfjs() {
  const lib = globalThis.pdfjsLib;
  // The worker script is also loaded as a plain <script>, which lets pdf.js
  // run on the main thread when a cross-origin Worker is not allowed.
  if (lib && !lib.GlobalWorkerOptions.workerSrc) {
    lib.GlobalWorkerOptions.workerSrc = `${PDFJS_CDN}/pdf.worker.min.js`;
  }
  return lib;
}

export const pdfLib = () => globalThis.PDFLib;
export const JSZip = () => globalThis.JSZip;
