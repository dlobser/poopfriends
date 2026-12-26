// Files in and out: projects, autosave, pictures, drag and drop, and every export. See CONTRACT.md, "io".
import { newDoc } from '../core/doc.js';
import { toProjectBlob, parseFile, decodeAssets } from './project.js';
import { FORMATS, resolveOptions, notes } from './formats.js';
import { fileName } from './read.js';
import { parseSVG } from './svg.js';
import { zip } from './zip.js';
import { pause } from './bytes.js';
import * as autosave from './autosave.js';

const MAX_PICTURE = 4096;

function download(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
/** What a project came without, or ''. */
const missing = (pictures, paint) => [paint ? 'Some of the paint in it is damaged and is missing.' : '', pictures ? `${pictures > 1 ? pictures + ' pictures' : 'A picture'} in it could not be read.` : ''].filter(Boolean).join(' ');
const say = e => (e && e.message) || String(e);

export async function init(app) {
  const S = app.store; let unsaved = false, busy = false, edits = 0;     // edits counts changes, to see those made while a file is being written
  // store.dirty does not see strokes that only change particles, nor work restored by autosave: keep track here as well
  S.subscribe((kind, info) => {
    if (kind === 'doc' || kind === 'paint') edits++;
    if (kind === 'doc') unsaved = !info.load;
    else if (kind === 'paint') unsaved = true;
    else if (kind === 'ui' && info.keys && info.keys.includes('saved')) unsaved = false;
  });
  const dirty = () => S.dirty || unsaved;
  const mayDiscard = () => !dirty() || window.confirm(`"${S.doc.name}" has changes that are not saved to a file. Discard them?`);

  const toFile = () => toProjectBlob(S);
  const saved = since => { S.markSaved(); if (edits !== since) unsaved = true; };
  async function saveProject() {
    try { const since = edits, name = fileName(S.doc.name) + '.claycraft'; app.status(`Saving ${name}...`); const blob = await toFile(); download(blob, name); saved(since); app.status(`Saved ${name}`); return true; }
    catch (e) { app.status('The project could not be saved: ' + say(e), 'error'); return false; }
  }
  /** ask: false when the caller has already asked about unsaved work. */
  function newProject({ ask = true } = {}) {
    if (ask && !mayDiscard()) return false;
    S.load(newDoc(), new Map(), new Map()); S.markSaved(); app.fitView(); app.status('New project'); return true;
  }
  /** Resolves to true when it was opened. On failure the current document is untouched. ask: check first when there is unsaved work. */
  async function openProject(file, { ask = false } = {}) {
    try {
      const p = await parseFile(file), { map, failed } = await decodeAssets(p.assets);
      if (ask && !mayDiscard()) return false;
      S.load(p.doc, p.paint, map); S.markSaved(); app.fitView();
      const what = missing(p.lost + failed, p.damaged); app.status(`Opened ${S.doc.name}` + (what ? '. ' + what : ''), what ? 'warn' : 'info');
      return true;
    } catch (e) { app.status('Could not open ' + ((file && file.name) || 'the file') + ': ' + say(e), 'error'); return false; }
  }
  function openDialog({ ask = true } = {}) {
    return new Promise(done => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = '.claycraft,application/json'; i.style.display = 'none'; document.body.appendChild(i);
      const end = v => { i.remove(); done(v); };
      i.addEventListener('change', () => { const f = i.files[0]; if (f) openProject(f, { ask }).then(end); else end(false); });
      i.addEventListener('cancel', () => end(false)); i.click();
    });
  }

  async function readPicture(file) {
    const url = URL.createObjectURL(file);
    try {
      let src; try { src = await createImageBitmap(file); } catch { const im = new Image(); im.src = url; await im.decode(); src = im; }     // vector pictures need an <img>
      const w0 = src.width || src.naturalWidth || 1024, h0 = src.height || src.naturalHeight || 1024, k = Math.min(1, MAX_PICTURE / Math.max(w0, h0));
      let blob = file;
      if (k < 1 || !/^image\/(png|jpeg|webp)$/.test(file.type)) {
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w0 * k)); c.height = Math.max(1, Math.round(h0 * k));
        const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
        blob = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('it could not be resized')), file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.92));
      }
      if (src.close) src.close();
      return await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
    } finally { URL.revokeObjectURL(url); }
  }
  /** as: 'background' | 'reference'. Resolves to the asset id, or null. */
  async function importImage(file, as = 'reference') {
    try {
      if (!file || !/^image\//.test(file.type)) throw new Error('it is not a picture.');
      let data; try { data = await readPicture(file); } catch { throw new Error('this kind of picture cannot be read.'); }
      const id = await S.addAsset(data, file.name || 'image'), a = S.assets.get(id), c = S.doc.canvas;
      if (as === 'background') app.cmd.editScene('Background picture', d => { d.canvas.bg.mode = 'image'; d.canvas.bg.image = id; });
      else { const s = Math.min(c.w / a.w, c.h / a.h); app.cmd.editScene('Reference picture', d => { Object.assign(d.reference, { image: id, show: true, scale: s, x: (c.w - a.w * s) / 2, y: (c.h - a.h * s) / 2 }); }); }
      app.status(`${a.name} (${a.w} x ${a.h}) is now the ${as === 'background' ? 'background' : 'reference'} picture`); return id;
    } catch (e) { app.status('Could not use ' + ((file && file.name) || 'the picture') + ': ' + say(e), 'error'); return null; }
  }

  /** An SVG (a File, a Blob or its text) becomes clay on a new layer: one undo step, everything selected. fit: 'fit' to the canvas | 'actual' size. Resolves to null when it cannot be read. */
  async function importSVG(source, { fit } = {}) {
    const file = (source && source.name) || 'the SVG';
    try {
      if (source == null) throw new Error('there is no file.');
      const r = parseSVG(typeof source === 'string' ? source : await source.text(), { canvas: S.doc.canvas, surface: S.ui.shape.surface, materials: S.doc.materials, fit: fit || 'fit' }), { items, materials, notes, stats } = r;
      app.cmd.addImport('Import SVG', { name: file === 'the SVG' ? r.name || 'SVG' : file.replace(/\.svg$/i, ''), materials, items });
      const n = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`; app.status([`Imported ${file}: ${n(stats.shapes, 'shape')}, ${n(materials.length, 'material')}.`, ...notes].join(' '), notes.length ? 'warn' : 'info'); return { items, materials, notes };
    } catch (e) { app.status('Could not import ' + file + ': ' + say(e), 'error'); return null; }
  }

  // ---- drag and drop ----
  const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  window.addEventListener('dragover', e => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  window.addEventListener('drop', e => {
    if (!hasFiles(e)) return; e.preventDefault(); const f = e.dataTransfer.files[0]; if (!f) return;
    if (/\.(claycraft|json)$/i.test(f.name)) openProject(f, { ask: true }); else if (/\.svg$/i.test(f.name) || f.type === 'image/svg+xml') importSVG(f); else if (/^image\//.test(f.type)) importImage(f, 'reference');
    else app.status(`${f.name} is neither a clayCraft project nor a picture`, 'error');
  });

  // ---- export ----
  /** Throws with a readable message when it cannot be done (also shown in the status bar). */
  async function runExport(id, options, { download: dl = true } = {}) {
    try {
      if (busy) throw new Error('Another export is still running.');
      const f = FORMATS.find(x => x.id === id); if (!f) throw new Error(`There is no export format "${id}".`);
      const o = resolveOptions(f, options || {}); busy = true;
      try {
        const name = fileName(S.doc.name), ctx = { name, lost: [], async step(t) { app.status(`Exporting ${f.label}: ${t}`); await pause(); } };
        await ctx.step('starting');
        const since = edits, files = await f.run(app, o, ctx); let out = files[0].name;
        if (dl) {
          if (files.length > 1) { await ctx.step('packing the files'); out = `${name}_${id}.zip`; download(await zip(files), out); } else download(files[0].blob, out);
          if (id === 'project') saved(since);
        }
        const note = notes(ctx); app.status((note ? note + ' ' : '') + (dl ? `Exported ${out}${files.length > 1 ? ` (${files.length} files)` : ''}` : `Export ready: ${files.length} file${files.length > 1 ? 's' : ''}`), note ? 'warn' : 'info');
        return { files };
      } finally { busy = false; }
    } catch (e) { app.status('Export failed: ' + say(e), 'error'); throw e; }
  }

  const io = {
    newProject, saveProject, toFile, openProject, openDialog, importImage, importSVG, readPicture, export: runExport,
    formats: FORMATS.map(({ id, label, description, options }) => ({ id, label, description, options })),
    get dirty() { return dirty(); }, autosaving: false,
  };

  // ---- autosave: completely off for tests and samples ----
  const q = new URLSearchParams(location.search);
  // manual and mods are the test switches: nothing is restored or kept. fresh, demo and open only decide what the page STARTS with:
  // the work done after that is kept like any other, and the switch leaves the address so that a refresh brings the work back
  // instead of starting over.
  if (!q.has('manual') && !q.has('mods') && typeof indexedDB !== 'undefined') {
    const start = ['fresh', 'demo', 'open'].filter(k => q.has(k));
    const box = autosave.slot();
    if (start.length) { try { for (const k of start) q.delete(k); const s = q.toString(); history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash); } catch { /* the address stays */ } }
    else try { const r = await autosave.restore(app, 4000, box); if (r) { unsaved = true; const what = missing(r.lost, r.damaged); app.status('Restored your last work' + (what ? '. ' + what : ''), what ? 'warn' : 'info'); } }
    catch (e) { console.warn('[claycraft] the last work could not be restored', e); app.status('Your last work could not be restored: ' + say(e), 'warn'); }
    autosave.watch(app, null, box); io.autosaving = true;
  }
  return io;
}
