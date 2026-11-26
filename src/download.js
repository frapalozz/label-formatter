/**
 * Triggers a browser download for generated data.
 */

export function downloadBlob(data, filename, type = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  // Give the browser time to start the download before releasing the blob.
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** ("label.pdf", "4x6in") -> "label_4x6in.pdf" */
export function outputName(name, tag) {
  return `${name.replace(/\.pdf$/i, '')}_${tag}.pdf`;
}
