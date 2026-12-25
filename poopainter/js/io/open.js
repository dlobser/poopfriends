// Opening things: a living PNG wakes up, any other picture becomes the surface. Picker, drop, paste.
import { extract, isPNG } from './png.js';
import { unpack } from './pack.js';
import { cleanState } from './validate.js';
import { PoopFileError, explain } from './errors.js';
import { decodeImage, coarse } from './images.js';

const MAX_FILE = 400 * 1024 * 1024;
const MAX_PHOTO = 120 * 1024 * 1024;
const NOTHING = new Float32Array(0);

export function createOpener(app, surface, track) {
  const { bus, store } = app;
  const toast = (text, kind) => bus.emit('toast', text, { kind });
  let job = 0, flushing = false;
  bus.on('flush:start', () => { flushing = true; });
  bus.on('flush:end', () => { flushing = false; });

  const flushDone = () => new Promise((ok) => {
    if (!flushing) { ok(); return; }
    const off = bus.on('flush:end', () => { off(); ok(); });
    setTimeout(() => { off(); ok(); }, 6000);
  });

  /** May the current painting be thrown away? */
  async function mayReplace() {
    if (!track.changed || app.ui.stub || typeof app.ui.confirm !== 'function') return true;
    try {
      const r = await app.ui.confirm('Swap your painting for this one? You have not saved it.', { yes: 'Swap it', no: 'Keep mine' });
      return r !== false;
    } catch (err) { console.warn('[io] confirm', err); return true; }
  }

  /** Put a checked state into the app, all in one task. Returns the parts that would not go in. */
  function wakeUp(s, photo) {
    const lost = [];
    const tryIt = (what, fn) => { try { fn(); } catch (err) { console.error(`[io] opening: ${what}`, err); lost.push(what); } };
    const has = (name, method) => !app[name].stub && typeof app[name][method] === 'function';

    tryIt('the brush', () => { if (has('tools', 'cancel')) app.tools.cancel(); });
    surface.hold = true;
    try { app.setDoc(s.doc); } finally { surface.hold = false; }
    tryIt('the room', () => store.set('env', s.env));
    tryIt('the brush', () => store.patch('brush', s.brush));
    tryIt('the wall', () => {
      if (s.surface === 'image') { if (photo) surface.use(photo); else { lost.push('the photo'); app.actions.run('surface', 'tile'); } }
      else if (s.surface === 'color') app.actions.run('surface', { color: s.surfaceColor });
      else app.actions.run('surface', s.surface);
    });
    // The loose bits first: they bring the clock. Paint dries against that clock, and the renderer learns
    // the time from render(), so show it one empty frame before the layers go in; otherwise everything
    // would age by the difference between the two paintings.
    if (s.sim && has('sim', 'deserialize')) tryIt('the loose bits', () => app.sim.deserialize(s.sim));
    if (!app.sim.stub) { try { if (app.sim.time !== s.time) app.sim.time = s.time; } catch { /* read-only: its own business */ } }
    if (has('renderer', 'render')) {
      tryIt('the paint', () => app.renderer.render(NOTHING, 0, {
        time: app.sim.stub ? performance.now() / 1000 : app.sim.time, dt: 0, gas: app.gas.stub ? null : app.gas,
      }));
    }
    if (s.layers && has('renderer', 'importLayers')) tryIt('the paint', () => app.renderer.importLayers(s.layers));
    if (s.gas && has('gas', 'importPaint')) tryIt('the gas', () => app.gas.importPaint(s.gas));
    if (s.life && has('life', 'deserialize')) tryIt('the flies', () => app.life.deserialize(s.life));
    if (s.smell && s.smell.length === app.smell.data.length) {
      const to = app.smell.data;
      for (let i = 0; i < to.length; i++) { const v = s.smell[i]; to[i] = v > 0 ? Math.min(4, v) : 0; }
    }
    // main throws an untouched sheet away when the window changes shape; this one is not untouched
    app.dirty = true;
    return [...new Set(lost)];
  }

  /**
   * @param {Blob} file
   * @param {{quiet?: boolean, name?: string, paintingOnly?: boolean, still?: () => boolean}} o
   *   still: checked after every wait; false = somebody started painting, forget it
   * @returns {Promise<boolean>} never rejects
   */
  async function open(file, o = {}) {
    const mine = ++job;
    const stale = () => mine !== job || (o.still && !o.still());
    const say = (t, kind) => { if (!o.quiet) toast(t, kind); };
    try {
      if (!(file instanceof Blob)) throw new PoopFileError('not-png', 'not a file');
      if (!file.size) throw new PoopFileError('empty');
      if (file.size > MAX_FILE) throw new PoopFileError('too-big', 'file too big');
      const png = isPNG(new Uint8Array(await file.slice(0, 8).arrayBuffer()));
      let payload = null;
      if (png) payload = extract(new Uint8Array(await file.arrayBuffer()));
      if (stale()) return false;

      if (!payload) {
        if (o.paintingOnly) throw new PoopFileError('corrupt', 'no painting inside');
        if (file.size > MAX_PHOTO) throw new PoopFileError('too-big', 'photo too big');
        const photo = await decodeImage(file, coarse() ? 2.2e6 : 4.2e6);
        await flushDone();
        if (stale()) return false;
        surface.use(photo);
        say('New wall. Now ruin it.', 'good');
        return true;
      }

      say('Warming it up...', 'info');
      const raw = await unpack(payload);
      const s = cleanState(raw, (app.gl && app.gl.getParameter(app.gl.MAX_TEXTURE_SIZE)) || 4096);
      let photo = null;
      if (s.surface === 'image' && s.surfaceImage) {
        try { photo = await decodeImage(new Blob([s.surfaceImage], { type: 'image/png' }), 6e6); } catch (err) { console.warn('[io] photo', err); }
      }
      if (stale()) return false;
      if (!o.quiet && !(await mayReplace())) return false;
      await flushDone();
      if (stale()) return false;

      const lost = wakeUp(s, photo);
      // an autosave that came back is still not saved anywhere the player can find it
      if (o.quiet) track.touch(); else track.settle();
      if (lost.length) toast(`It woke up, but lost ${lost.join(' and ')} on the way.`, 'bad');
      else say('It lives. And it still smells.', 'good');
      bus.emit('loaded', { name: o.name || file.name || '', w: s.doc.w, h: s.doc.h, autosave: !!o.quiet, lost });
      return true;
    } catch (err) {
      console.warn('[io] open failed:', err);
      say(explain(err), 'bad');
      return false;
    }
  }

  /* ── file picker ── */
  let input = null, settle = null;
  function pick() {
    if (!input) {
      input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*,.png';
      input.style.display = 'none';
      input.tabIndex = -1;
      input.setAttribute('aria-hidden', 'true');
      document.body.appendChild(input); // iOS forgets inputs that are not in the page
      const done = (r) => { const f = settle; settle = null; if (f) f(r); };
      input.addEventListener('change', () => {
        const f = input.files && input.files[0];
        done(f ? open(f) : false);
        input.value = ''; // so the same file can be picked again
      });
      input.addEventListener('cancel', () => done(false));
    }
    if (settle) settle(false);
    return new Promise((ok) => { settle = ok; input.click(); });
  }

  /* ── drop and paste ── */
  let hint = null;
  function showHint(on) {
    if (!on && !hint) return;
    if (!hint) {
      hint = document.createElement('div');
      hint.setAttribute('aria-hidden', 'true');
      hint.style.cssText = 'position:absolute;inset:14px;pointer-events:none;z-index:60;display:grid;place-items:center;'
        + 'border:5px dashed #ffb3c4;border-radius:28px;background:rgba(29,19,12,.55);color:#fff4e4;text-align:center;'
        + 'font:800 clamp(24px,5vw,54px)/1.15 ui-rounded,"Arial Rounded MT Bold",system-ui,sans-serif;'
        + 'text-shadow:0 3px 0 #3b2414;opacity:0;transition:opacity .12s';
      hint.textContent = 'Drop it. Right here.';
      app.els.ui.appendChild(hint);
    }
    hint.style.opacity = on ? '1' : '0';
  }
  const carriesFiles = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
  let hideTimer = 0;
  window.addEventListener('dragover', (e) => {
    if (!carriesFiles(e)) return;
    e.preventDefault(); // without this the browser leaves the page to show the file
    e.dataTransfer.dropEffect = 'copy';
    showHint(true);
    // dragover repeats while the file is overhead, dragleave is unreliable: silence means it went away
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => showHint(false), 700);
  });
  window.addEventListener('drop', (e) => {
    clearTimeout(hideTimer);
    showHint(false);
    if (!carriesFiles(e)) return;
    e.preventDefault();
    const files = Array.from(e.dataTransfer.files);
    const f = files.find((x) => /^image\//.test(x.type) || /\.png$/i.test(x.name));
    if (f) open(f);
    else if (files.length) toast(explain({ code: 'not-png' }), 'bad');
  });
  window.addEventListener('paste', (e) => {
    const t = e.target;
    if (t && t.closest && t.closest('input,textarea,[contenteditable=""],[contenteditable="true"]')) return;
    const f = Array.from((e.clipboardData && e.clipboardData.files) || []).find((x) => /^image\//.test(x.type));
    if (f) { e.preventDefault(); open(f); }
  });

  return {
    open, pick,
    get flushing() { return flushing; },
    /** how many files have been opened (or tried) so far */
    get jobs() { return job; },
  };
}
