/**
 * Reads, writes and persists the settings form.
 */

import { POINTS_PER_MM } from './layout.js';

const STORAGE_KEY = 'label-formatter:settings';

export const DEFAULTS = Object.freeze({
  orientation: 'portrait',
  autoRotate: true,
  marginMm: 2,
  tolerance: 20,
  stretch: false,
  skipBlank: true,
});

/** Current form values, in the shape the form uses. */
export function readForm(form) {
  return {
    orientation: form.elements.orientation.value === 'landscape' ? 'landscape' : 'portrait',
    autoRotate: form.elements.autoRotate.checked,
    marginMm: clamp(Number(form.elements.marginMm.value) || 0, 0, 20),
    tolerance: clamp(Number(form.elements.tolerance.value) || 0, 0, 120),
    stretch: form.elements.stretch.checked,
    skipBlank: form.elements.skipBlank.checked,
  };
}

export function writeForm(form, s) {
  form.elements.orientation.value = s.orientation;
  form.elements.autoRotate.checked = s.autoRotate;
  form.elements.marginMm.value = s.marginMm;
  form.elements.tolerance.value = s.tolerance;
  form.elements.stretch.checked = s.stretch;
  form.elements.skipBlank.checked = s.skipBlank;
}

/** Form values converted into options for `convertPdf`. */
export function toConvertOptions(s) {
  return {
    orientation: s.orientation,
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
    return { ...DEFAULTS, ...(saved && typeof saved === 'object' ? saved : {}) };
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

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}
