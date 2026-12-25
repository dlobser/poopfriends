// "My masterpieces", and the autosave that puts the painting back after a reload.
import { db } from './db.js';

const AUTO = 'autosave';
const AUTO_DELAY = 4000;
const FAILS = 'poopainter.autosaveFails';
const NAMES = ['Untitled (Number Two)', 'Still Life With Fibre', 'The Big One', 'Study in Brown', 'What the Dog Did',
  'Portrait of a Lunch', 'Regret, 6 a.m.', 'Do Not Touch', 'After the Burrito', 'The Unflushable', 'Composition in Corn', 'A Quiet Moment'];

export function createGallery(app, builder, opener, track, recorder) {
  const { bus } = app;
  const toast = (text, kind) => bus.emit('toast', text, { kind });
  const urls = new Map(); // id -> object URL of its thumbnail
  const dropUrl = (id) => { if (urls.has(id)) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); } };

  const gallery = {
    async list() {
      let all = [];
      try { all = await db.list(); } catch (err) { console.warn('[io] gallery unavailable:', err); }
      all = all.filter((m) => m.id !== AUTO).sort((a, b) => b.time - a.time);
      const alive = new Set(all.map((m) => m.id));
      for (const id of [...urls.keys()]) if (!alive.has(id)) dropUrl(id);
      return all.map((m) => {
        if (m.thumb && !urls.has(m.id)) urls.set(m.id, URL.createObjectURL(m.thumb));
        return { id: m.id, name: m.name, time: m.time, w: m.w, h: m.h, thumbUrl: urls.get(m.id) || '' };
      });
    },
    /** Resolves with the new id, or null when there is nowhere to keep it (the player has been told). */
    async save(name) {
      toast('Hanging it on the wall...', 'info');
      try {
        let rev = 0;
        const { blob, thumb, w, h } = await builder.build({ thumb: true, onCapture: () => { rev = track.rev; } });
        const time = Date.now();
        const id = `p${time.toString(36)}${Math.floor(Math.random() * 1679616).toString(36)}`;
        const title = String(name || '').trim().slice(0, 80) || NAMES[Math.floor(Math.random() * NAMES.length)];
        await db.put({ id, name: title, time, w, h, thumb }, blob);
        track.savedAt(rev);
        toast(`"${title}" is in the gallery now. Forever.`, 'good');
        return id;
      } catch (err) {
        console.warn('[io] gallery save:', err);
        toast(err && err.name === 'QuotaExceededError' ? 'The gallery is full. Flush an old one first.' : 'The gallery is shut. Save a picture file instead.', 'bad');
        return null;
      }
    },
    async load(id) {
      try {
        const [file, meta] = await Promise.all([db.file(id), db.meta(id)]);
        if (!file) throw new Error(`no painting ${id}`);
        // quiet: the gallery panel (ui/) has already asked whether the current painting may go
        return await opener.open(file, { paintingOnly: true, quiet: true, name: meta && meta.name });
      } catch (err) {
        console.warn('[io] gallery load:', err);
        toast('That one has gone missing.', 'bad');
        return false;
      }
    },
    async remove(id) {
      try { await db.remove(id); dropUrl(id); return true; } catch (err) {
        console.warn('[io] gallery remove:', err);
        toast('It will not come off the wall.', 'bad');
        return false;
      }
    },
  };

  /* ── autosave ── */
  let timer = 0, writing = false, lastRev = -1, lastTime = -1, restoring = false;
  const later = (ms) => { clearTimeout(timer); timer = setTimeout(autosave, ms); };

  async function autosave() {
    clearTimeout(timer);
    // no renderer or no sim: saving now would replace a good painting with half of one
    if (!app.dirty || writing || restoring || app.renderer.stub || app.sim.stub) return;
    if (track.rev === lastRev && app.sim.time === lastTime) return;
    // the frames it costs would show in a stroke or a video
    if (!document.hidden && (app.tools.busy || recorder.recording || opener.flushing || builder.active)) { later(1500); return; }
    if (opener.flushing) return;
    writing = true;
    try {
      let rev = 0, time = 0;
      // nobody looks at the picture part of an autosave, so make it a small one
      const { blob, w, h } = await builder.build({ maxSide: 512, onCapture: () => { rev = track.rev; time = app.sim.time; } });
      await db.put({ id: AUTO, name: AUTO, time: Date.now(), w, h, thumb: null }, blob);
      lastRev = rev; lastTime = time;
      if (track.rev !== rev) later(AUTO_DELAY);
    } catch (err) { console.warn('[io] autosave skipped:', err); }
    writing = false;
  }
  bus.on('stroke:start', () => clearTimeout(timer));
  bus.on('stroke:end', () => later(AUTO_DELAY));
  bus.on('flush:end', () => later(AUTO_DELAY));
  bus.on('action', (id) => { if (id === 'undo' || id === 'redo') later(AUTO_DELAY); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) autosave(); });

  const memo = {
    get() { try { return Number(localStorage.getItem(FAILS)) || 0; } catch { return 0; } },
    set(n) { try { if (n) localStorage.setItem(FAILS, String(n)); else localStorage.removeItem(FAILS); } catch { /* no storage, no memory */ } },
  };

  /** Put the last painting back. Never throws; gives way the moment somebody starts painting. */
  async function restore() {
    if (app.renderer.stub || app.sim.stub) return false;
    restoring = true;
    const before = memo.get();
    // Counted BEFORE trying, so a painting that takes the whole tab down is counted too. Leaving the page
    // halfway is not a failure: pagehide does not fire when a tab crashes, so it can take the mark back.
    const left = () => memo.set(before);
    try {
      const file = await db.file(AUTO);
      if (!file) { memo.set(0); return false; }
      if (before >= 2) { await db.remove(AUTO); memo.set(0); return false; }
      window.addEventListener('pagehide', left);
      memo.set(before + 1);
      const started = track.rev, jobs = opener.jobs;
      let gaveWay = false;
      const still = () => { if (track.rev !== started || app.dirty) gaveWay = true; return !gaveWay; };
      const ok = await opener.open(file, { quiet: true, paintingOnly: true, still });
      // a real failure must stay counted when the page is left later
      if (!ok) window.removeEventListener('pagehide', left);
      if (ok) {
        lastRev = track.rev; lastTime = app.sim.time;
        // survived its first frames too: then it is a healthy one
        const healthy = () => { memo.set(0); window.removeEventListener('pagehide', left); };
        let n = 0;
        if (document.hidden) healthy(); // no frames to wait for
        else { const off = bus.on('frame', () => { if (++n >= 20) { off(); healthy(); } }); }
      } else if (gaveWay || opener.jobs !== jobs + 1) memo.set(before); // interrupted, not broken
      else if (before + 1 >= 2) { await db.remove(AUTO); memo.set(0); }
      return ok;
    } catch (err) {
      console.warn('[io] no autosave to restore:', err);
      return false;
    } finally { restoring = false; }
  }

  return { gallery, restore };
}
