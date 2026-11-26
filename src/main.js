/**
 * UI: file intake, processing queue, file list and downloads.
 */

import { buildZip, convertPdf, mergePdfs } from './convert.js';
import { downloadBlob, outputName } from './download.js';
import { libsLoaded } from './vendor.js';
import {
  CUSTOM_LIMITS, DEFAULTS, clearSettings, convertLength, displaySize, loadSettings, readForm,
  saveSettings, sizeLabel, sizeTag, toConvertOptions, writeForm,
} from './settings.js';

const $ = (id) => document.getElementById(id);

const ui = {
  form: $('settings'),
  drop: $('drop'),
  input: $('file-input'),
  list: $('file-list'),
  count: $('file-count'),
  status: $('status'),
  progress: $('progress'),
  toleranceValue: $('tolerance-value'),
  mergeBtn: $('download-merged'),
  zipBtn: $('download-zip'),
  clearBtn: $('clear'),
  resetBtn: $('reset-settings'),
  customSize: $('custom-size'),
  customHint: $('custom-hint'),
  dimW: $('dim-w'),
  dimH: $('dim-h'),
};

/**
 * @typedef {object} Job
 * @property {number} id
 * @property {string} name
 * @property {Uint8Array} bytes
 * @property {'queued'|'working'|'done'|'error'} state
 * @property {string} message
 * @property {string} [settingsKey]  settings the current output was made with
 * @property {Uint8Array} [output]
 * @property {string} [tag]  size tag for file names, e.g. "4x6in"
 * @property {HTMLCanvasElement} [sourceThumb]
 * @property {HTMLCanvasElement} [resultThumb]
 */

/** @type {Job[]} */
const jobs = [];
let nextId = 1;
let running = false;
let restart = false;

// ---------- Queue ----------

async function processQueue() {
  if (running) {
    restart = true;
    return;
  }
  running = true;
  do {
    restart = false;
    const settings = readForm(ui.form);
    const options = toConvertOptions(settings);
    const key = JSON.stringify(options);
    const tag = sizeTag(settings);
    const label = sizeLabel(settings);
    const todo = jobs.filter((j) => j.settingsKey !== key);
    let done = 0;

    for (const job of todo) {
      if (restart) break;
      job.state = 'working';
      render();
      try {
        const r = await convertPdf(job.bytes, options);
        Object.assign(job, {
          state: 'done',
          output: r.bytes,
          tag,
          sourceThumb: r.sourceThumb,
          resultThumb: r.resultThumb,
          message: describeResult(r, label),
        });
      } catch (err) {
        Object.assign(job, { state: 'error', output: undefined, message: describeError(err) });
      }
      job.settingsKey = key;
      setProgress(++done / todo.length);
      render();
    }
  } while (restart);
  running = false;
  setProgress(0);
  render();
}

function describeResult({ pageCount, sourcePageCount }, label) {
  const pages = `${pageCount} page${pageCount === 1 ? '' : 's'} at ${label}`;
  const skipped = sourcePageCount - pageCount;
  return skipped ? `${pages} (${skipped} blank skipped)` : pages;
}

function describeError(err) {
  const msg = (err && err.message) || '';
  if (/password|encrypt/i.test(msg)) return 'Password-protected PDF';
  if (/invalid pdf|no pdf header/i.test(msg)) return 'Not a valid PDF';
  return `Error: ${msg || 'could not read the file'}`;
}

async function addFiles(fileList) {
  const pdfs = [...fileList].filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
  if (!pdfs.length) {
    setStatus('No PDF among the selected files.', true);
    return;
  }
  setStatus('');
  const added = await Promise.all(
    pdfs.map(async (f) => ({
      id: nextId++,
      name: f.name,
      bytes: new Uint8Array(await f.arrayBuffer()),
      state: 'queued',
      message: 'Queued…',
    })),
  );
  jobs.push(...added);
  render();
  processQueue();
}

// ---------- Rendering ----------

function render() {
  const ready = jobs.filter((j) => j.state === 'done');
  ui.count.textContent = jobs.length ? `${jobs.length} file${jobs.length === 1 ? '' : 's'} · ${ready.length} ready` : 'No files yet';
  ui.mergeBtn.disabled = ui.zipBtn.disabled = running || !ready.length;
  ui.clearBtn.disabled = !jobs.length;

  if (!jobs.length) {
    ui.list.replaceChildren(el('li', { className: 'empty' },
      'Your files appear here, with a preview of the detected content (red box) and of the result.'));
    return;
  }

  ui.list.replaceChildren(...jobs.map((job) => {
    const thumbs = el('div', { className: 'thumbs' });
    if (job.sourceThumb) thumbs.append(job.sourceThumb);
    if (job.resultThumb) thumbs.append(job.resultThumb);

    const info = el('div', {},
      el('div', { className: 'name' }, job.name),
      el('div', { className: `meta${job.state === 'error' ? ' error' : ''}` },
        job.state === 'working' ? 'Processing…' : job.message));

    const actions = el('div', { className: 'actions' });
    if (job.state === 'done') {
      actions.append(el('button', { type: 'button', dataset: { action: 'download' } }, 'Download'));
    }
    actions.append(el('button', {
      type: 'button', className: 'remove', dataset: { action: 'remove' },
      ariaLabel: `Remove ${job.name}`,
    }, '×'));

    return el('li', { className: 'file', dataset: { id: String(job.id) } }, thumbs, info, actions);
  }));
}

/** Tiny element builder; text children are always set as text, never HTML. */
function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  const { dataset, ariaLabel, ...rest } = props;
  Object.assign(node, rest);
  if (dataset) Object.assign(node.dataset, dataset);
  if (ariaLabel) node.setAttribute('aria-label', ariaLabel);
  node.append(...children);
  return node;
}

function setStatus(text, isError = false) {
  ui.status.textContent = text;
  ui.status.classList.toggle('error', isError);
}

function setProgress(fraction) {
  ui.progress.style.width = `${Math.round(fraction * 100)}%`;
}

// ---------- Events ----------

ui.list.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  const id = Number(button.closest('li').dataset.id);
  const index = jobs.findIndex((j) => j.id === id);
  if (index < 0) return;

  if (button.dataset.action === 'remove') {
    jobs.splice(index, 1);
    render();
  } else if (button.dataset.action === 'download') {
    const job = jobs[index];
    downloadBlob(job.output, outputName(job.name, job.tag), 'application/pdf');
  }
});

ui.mergeBtn.addEventListener('click', async () => {
  const ready = jobs.filter((j) => j.state === 'done');
  if (!ready.length) return;
  setStatus('Merging…');
  try {
    const bytes = await mergePdfs(ready.map((j) => j.output));
    const tag = ready[0].tag;
    const name = ready.length === 1 ? outputName(ready[0].name, tag) : `labels_${tag}_${ready.length}_files.pdf`;
    downloadBlob(bytes, name, 'application/pdf');
    setStatus(`Downloaded ${name}`);
  } catch (err) {
    setStatus(`Could not merge: ${err.message}`, true);
  }
});

ui.zipBtn.addEventListener('click', async () => {
  const ready = jobs.filter((j) => j.state === 'done');
  if (!ready.length) return;
  setStatus('Building ZIP…');
  try {
    const blob = await buildZip(ready.map((j) => ({ name: outputName(j.name, j.tag), bytes: j.output })));
    const name = `labels_${ready[0].tag}.zip`;
    downloadBlob(blob, name);
    setStatus(`Downloaded ${name}`);
  } catch (err) {
    setStatus(`Could not build ZIP: ${err.message}`, true);
  }
});

ui.clearBtn.addEventListener('click', () => {
  jobs.length = 0;
  setStatus('');
  render();
});

ui.drop.addEventListener('click', () => ui.input.click());
ui.drop.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    ui.input.click();
  }
});
ui.input.addEventListener('change', () => {
  addFiles(ui.input.files);
  ui.input.value = '';
});

// The whole window accepts drops.
let dragDepth = 0;
window.addEventListener('dragenter', (e) => { e.preventDefault(); dragDepth++; ui.drop.classList.add('over'); });
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; ui.drop.classList.remove('over'); } });
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragDepth = 0;
  ui.drop.classList.remove('over');
  if (e.dataTransfer?.files.length) addFiles(e.dataTransfer.files);
});

// Settings changes re-process every file (debounced) and are saved.
let debounce;
let lastUnit = DEFAULTS.customUnit;

/** Shows the custom fields when needed and updates limits, preview and labels. */
function syncSettingsUi() {
  const el = ui.form.elements;
  const custom = el.sizePreset.value === 'custom';
  ui.customSize.hidden = !custom;
  ui.customHint.hidden = !custom;

  const unit = el.customUnit.value;
  const lim = CUSTOM_LIMITS[unit];
  for (const input of [el.customWidth, el.customHeight]) {
    input.min = lim.min;
    input.max = lim.max;
    input.step = lim.step;
  }
  ui.customHint.textContent = `From ${lim.min} to ${lim.max} ${unit}. Orientation decides which side is vertical.`;

  const s = readForm(ui.form);
  const d = displaySize(s);
  ui.dimW.textContent = `${round2(d.width)} ${d.unit}`;
  ui.dimH.textContent = `${round2(d.height)} ${d.unit}`;
  // Preview shape, kept within a sensible range so the drop zone stays usable.
  const ratio = Math.min(2.5, Math.max(0.4, d.width / d.height));
  ui.drop.style.aspectRatio = String(ratio);
  ui.toleranceValue.textContent = s.tolerance;
}

const round2 = (n) => Math.round(n * 100) / 100;

function settingsChanged() {
  const el = ui.form.elements;
  // Switching unit converts the custom size so it stays the same physical size.
  if (el.customUnit.value !== lastUnit) {
    el.customWidth.value = convertLength(Number(el.customWidth.value), lastUnit, el.customUnit.value);
    el.customHeight.value = convertLength(Number(el.customHeight.value), lastUnit, el.customUnit.value);
    lastUnit = el.customUnit.value;
  }
  syncSettingsUi();
  // Wait for a valid custom size before saving or re-processing.
  if (el.sizePreset.value === 'custom' && !(el.customWidth.checkValidity() && el.customHeight.checkValidity())) return;
  saveSettings(readForm(ui.form));
  clearTimeout(debounce);
  debounce = setTimeout(() => { if (jobs.length) processQueue(); }, 350);
}

ui.form.addEventListener('submit', (e) => e.preventDefault());
ui.form.addEventListener('input', settingsChanged);
ui.form.addEventListener('change', settingsChanged);

ui.resetBtn.addEventListener('click', () => {
  clearSettings();
  writeForm(ui.form, DEFAULTS);
  lastUnit = DEFAULTS.customUnit;
  syncSettingsUi();
  setStatus('Settings reset to defaults.');
  if (jobs.length) processQueue();
});

// ---------- Start ----------

const initial = loadSettings();
writeForm(ui.form, initial);
lastUnit = initial.customUnit;
syncSettingsUi();
render();
if (!libsLoaded()) setStatus('The PDF libraries did not load. Check your connection and reload the page.', true);
