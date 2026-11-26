/**
 * Reads, writes and persists the settings form.
 * Settings are saved in the browser's localStorage, so they survive reloads.
 */

import { POINTS_PER_MM, SIZE_PRESETS, sheetSize, toPoints } from './layout.js';

const STORAGE_KEY = 'label-formatter:settings';

/** Allowed custom sizes, per unit. */
export const CUSTOM_LIMITS = Object.freeze({
  in: { min: 0.5, max: 40, step: 0.01 },
  mm: { min: 10, max: 1000, step: 0.1 },
});

export const DEFAULTS = Object.freeze({
  sizePreset: '4x6in',
  customWidth: 4,
  customHeight: 6,
  customUnit: 'in',
  orientation: 'portrait',
  autoRotate: true,
  marginMm: 2,
  tolerance: 20,
  stretch: false,
  skipBlank: true,
});

/** Current form values, validated. */
export function readForm(form) {
  const el = form.elements;
  return normalize({
    sizePreset: el.sizePreset.value,
    customWidth: Number(el.customWidth.value),
    customHeight: Number(el.customHeight.value),
    customUnit: el.customUnit.value,
    orientation: el.orientation.value,
    autoRotate: el.autoRotate.checked,
    marginMm: Number(el.marginMm.value),
    tolerance: Number(el.tolerance.value),
    stretch: el.stretch.checked,
    skipBlank: el.skipBlank.checked,
  });
}

export function writeForm(form, s) {
  const el = form.elements;
  el.sizePreset.value = s.sizePreset;
  el.customWidth.value = s.customWidth;
  el.customHeight.value = s.customHeight;
  el.customUnit.value = s.customUnit;
  el.orientation.value = s.orientation;
  el.autoRotate.checked = s.autoRotate;
  el.marginMm.value = s.marginMm;
  el.tolerance.value = s.tolerance;
  el.stretch.checked = s.stretch;
  el.skipBlank.checked = s.skipBlank;
}

/** Fills gaps with defaults and clamps every value to its allowed range. */
export function normalize(raw = {}) {
  const s = { ...DEFAULTS, ...raw };
  const unit = s.customUnit === 'mm' ? 'mm' : 'in';
  const lim = CUSTOM_LIMITS[unit];
  return {
    sizePreset: s.sizePreset in SIZE_PRESETS || s.sizePreset === 'custom' ? s.sizePreset : DEFAULTS.sizePreset,
    customWidth: clamp(s.customWidth, lim.min, lim.max, unit === 'in' ? 4 : 100),
    customHeight: clamp(s.customHeight, lim.min, lim.max, unit === 'in' ? 6 : 150),
    customUnit: unit,
    orientation: s.orientation === 'landscape' ? 'landscape' : 'portrait',
    autoRotate: Boolean(s.autoRotate),
    marginMm: clamp(s.marginMm, 0, 20, DEFAULTS.marginMm),
    tolerance: clamp(s.tolerance, 0, 120, DEFAULTS.tolerance),
    stretch: Boolean(s.stretch),
    skipBlank: Boolean(s.skipBlank),
  };
}

/** Chosen size in its own units, oriented like the output sheet. */
export function displaySize(s) {
  const base = s.sizePreset === 'custom'
    ? { width: s.customWidth, height: s.customHeight, unit: s.customUnit }
    : SIZE_PRESETS[s.sizePreset];
  const short = Math.min(base.width, base.height);
  const long = Math.max(base.width, base.height);
  return s.orientation === 'landscape'
    ? { width: long, height: short, unit: base.unit }
    : { width: short, height: long, unit: base.unit };
}

/** "4×6 in", "100×150 mm" */
export function sizeLabel(s) {
  const d = displaySize(s);
  return `${fmt(d.width)}×${fmt(d.height)} ${d.unit}`;
}

/** File-name friendly size: "4x6in", "100x150mm" */
export function sizeTag(s) {
  const d = displaySize(s);
  return `${fmt(d.width)}x${fmt(d.height)}${d.unit}`;
}

/** Converts a length between inches and millimetres, rounded for display. */
export function convertLength(value, from, to) {
  if (from === to) return value;
  return to === 'mm' ? round(value * 25.4, 1) : round(value / 25.4, 2);
}

/** Form values converted into options for `convertPdf`. */
export function toConvertOptions(s) {
  const d = displaySize(s);
  return {
    sheet: sheetSize(s.orientation, { width: toPoints(d.width, d.unit), height: toPoints(d.height, d.unit) }),
    autoRotate: s.autoRotate,
    margin: s.marginMm * POINTS_PER_MM,
    tolerance: s.tolerance,
    stretch: s.stretch,
    skipBlank: s.skipBlank,
  };
}

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    return normalize(saved && typeof saved === 'object' ? saved : {});
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // Storage can be disabled; settings then last for the session only.
  }
}

export function clearSettings() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}

function clamp(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function round(n, digits) {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

function fmt(n) {
  return String(round(n, 2));
}
