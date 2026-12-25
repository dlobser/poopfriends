// Getting a finished file to the player: a real save dialog, the phone's share sheet, or a download.
import { coarse } from './images.js';

const two = (n) => String(n).padStart(2, '0');
export function fileName(ext, d = new Date()) {
  return `poopainter-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.${ext}`;
}

const gestureLeft = () => !navigator.userActivation || navigator.userActivation.isActive;

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000); // slow disks and iOS read it well after the click
}

/**
 * Call it straight from the click. The save dialog only opens while the click is fresh, so it is asked
 * for first and the file is made behind it.
 * @param {{name: string, type: string, what: string, make: Promise<Blob>}} o
 * @returns {Promise<'saved'|'shared'|'downloaded'|'cancelled'>}  rejects when `make` does
 */
export async function deliver({ name, type, what, make }) {
  make.catch(() => {}); // awaited below, maybe much later
  if (!coarse() && typeof window.showSaveFilePicker === 'function' && gestureLeft()) {
    let handle = null;
    try {
      handle = await window.showSaveFilePicker({
        suggestedName: name,
        types: [{ description: what, accept: { [type]: [name.slice(name.lastIndexOf('.'))] } }],
      });
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled';
      console.warn('[io] no save dialog:', err);
    }
    if (handle) {
      let blob;
      try { blob = await make; } catch (err) {
        // the dialog has already made an empty file; do not leave it lying around
        try { if (handle.remove && (await handle.getFile()).size === 0) await handle.remove(); } catch { /* it stays */ }
        throw err;
      }
      let out = null;
      try {
        out = await handle.createWritable();
        await out.write(blob);
        await out.close(); // only now does the file on disk change
        return 'saved';
      } catch (err) {
        console.warn('[io] could not write there, downloading instead:', err);
        try { if (out) await out.abort(); } catch { /* already closed */ }
        download(blob, name);
        return 'downloaded';
      }
    }
  }
  const blob = await make;
  if (coarse() && navigator.share && navigator.canShare && gestureLeft()) {
    try {
      const data = { files: [new File([blob], name, { type })] };
      if (navigator.canShare(data)) { await navigator.share(data); return 'shared'; }
    } catch (err) {
      if (err && err.name === 'AbortError') return 'cancelled';
      console.warn('[io] sharing failed, downloading instead:', err);
    }
  }
  download(blob, name);
  return 'downloaded';
}
