// Paint mode: a little screen of its own over the whole window. The face lies in the middle (a picture of everything else on it, then
// the paint of last time, then Poopainter's wet paint), tools round it. Resolves with the finished see-through picture, or null.
import { addTools, coarse, createHost, maxPixels } from './host.js';
import { AUTOS } from './autos.js';
import { recipe } from './auto.js';
import { player } from './pen.js';
import { ICONS } from './icons.js';
import { POO_COLORS } from '../core/catalog.js';

const TOOLS = [['tube', 'Squirt', 0.42], ['spray', 'Spray', 0.4], ['pellets', 'Pellets', 0.4], ['fling', 'Fling', 0.55], ['drip', 'Drip', 0.45], ['stamp', 'Swirl', 0.62], ['finger', 'Smear', 0.4], ['wipe', 'Wipe', 0.4]];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const el = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const button = (cls, html, label, fn) => { const b = el('button', 'pf-btn ' + cls, html); b.type = 'button'; if (label) { b.setAttribute('aria-label', label); b.title = label; } b.onclick = fn; return b; };
const flat = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** our own style sheet, if the page has not brought it */
function dressed() {
  if ([...document.styleSheets].some((s) => /\/css\/paint\.css/.test(s.href || ''))) return Promise.resolve();
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('../../css/paint.css', import.meta.url).href;
  return new Promise((r) => { l.onload = l.onerror = r; document.head.append(l); });
}

export async function openPaintMode({ aspect = 5 / 7, under = null, existing = null, title = '', thumb, hook = () => {} }) {
  await dressed();
  const before = document.activeElement, root = el('div', 'pc pf-table'); root.tabIndex = -1;
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Paint with poop');
  const top = el('div', 'pc-top'), stage = el('div', 'pc-stage'), face = el('div', 'pc-face' + (under ? '' : ' bare')), over = el('canvas', 'pc-over'), tools = el('div', 'pc-tools'), side = el('div', 'pc-side');
  const wait = el('div', 'pc-wait', '<span>Warming up the paint</span>'), glc = document.createElement('canvas');
  root.append(top, stage, tools, side); stage.append(face, over, wait);
  const name = el('div', 'pc-name'); name.textContent = title || 'Paint';
  let finish; const ended = new Promise((r) => { finish = r; });
  top.append(button('', 'Cancel', '', () => cancel()), name, button('pink pc-done', 'Done', '', () => done()));
  const page = document.documentElement, wasOver = page.style.overflow; page.style.overflow = 'hidden';
  document.body.append(root); root.focus({ preventScroll: true });

  // the screen shows first, then the paint is warmed up (a second or so the first time on a cold machine)
  await new Promise((r) => { const t = setTimeout(r, 120); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); });
  const stop = new AbortController(), on = (t, type, fn, o = {}) => t.addEventListener(type, fn, { signal: stop.signal, ...o });
  let host = null, raf = 0, awake = 0, over_ = 0, lastT = 0, changed = false, job = null, again = null, closed = false;
  const close = (result) => { if (closed) return; closed = true; cancelAnimationFrame(raf); stop.abort(); if (host) host.destroy(); root.remove(); page.style.overflow = wasOver; if (before && before.focus) before.focus({ preventScroll: true }); finish(result); };
  try { host = createHost({ aspect, pixels: maxPixels(), canvas: glc }); } catch (err) { console.error('[paint] could not start', err); close(null); return ended; }
  const { app, doc, R } = host, { store } = app;

  /* ---- what was painted before: a flat picture under the wet paint. It can be wiped, and undone. Never drawn on while an undo step still holds it. */
  const old = { c: null, held: false };
  const mount = (c) => { if (old.c) old.c.remove(); old.c = c; if (c) glc.before(c); };
  const lay = (src) => { const c = flat(doc.pw, doc.ph); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c; };
  if (under) { const c = lay(under); face.append(c); }
  face.append(glc); if (existing) mount(lay(existing));
  const brush = R.brush;
  R.brush = (op, x, y, r, s = 1, dx = 0, dy = 0) => {
    brush(op, x, y, r, s, dx, dy); if (op !== 'erase' || !old.c) return;
    if (old.held) { mount(lay(old.c)); old.held = false; }
    const g = old.c.getContext('2d'), k = doc.pxPerUnit, f = g.createRadialGradient(x * k, y * k, r * k * 0.5, x * k, y * k, r * k);
    f.addColorStop(0, `rgba(0,0,0,${s})`); f.addColorStop(1, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = f; g.fillRect((x - r) * k, (y - r) * k, 2 * r * k, 2 * r * k); g.globalCompositeOperation = 'source-over';
  };
  addTools(host, { stage, overlay: over, extra: { save: () => { old.held = true; return old.c; }, load: (c) => { mount(c); old.held = true; } }, onUndo: () => { changed = true; forget(); buttons(); wake(); } });

  /* ---- where the face lies */
  function layout() {
    const s = stage.getBoundingClientRect(), pad = 6, k = Math.max(0.01, Math.min((s.width - pad * 2) / doc.w, (s.height - pad * 2) / doc.h)), v = app.view, w = doc.w * k, h = doc.h * k, x = (s.width - w) / 2, y = (s.height - h) / 2;
    Object.assign(face.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    Object.assign(v, { scale: k, left: s.left + x, top: s.top + y, padX: x, padY: y, dpr: Math.min(2, window.devicePixelRatio || 1) });
    const ow = Math.round(s.width * v.dpr), oh = Math.round(s.height * v.dpr); if (over.width !== ow || over.height !== oh) { over.width = ow; over.height = oh; } wake(0.1);
  }

  /* ---- the loop: runs while something moves, then stops */
  let safe = null; // the picture as it last lay still: what is left if the phone takes the graphics away
  function frame(dt) {
    if (job) { if (!job.more(job.rate)) { job = null; app.ui.isOpen = false; if (again) again.hidden = false; } awake = 0.4; }
    if (awake > 0 || app.tools.busy) { const moving = host.tick(dt); if (moving) awake = 0.4; else if ((awake -= dt) <= 0 && changed) safe = picture(); }
    else app.tools.update(dt);
    host.drawOver(); over_ -= dt;
    return !!job || awake > 0 || over_ > 0 || app.tools.busy;
  }
  const FRAME = 1000 / 60; let due = 0;
  function loop(t) {
    raf = 0; if (closed || mode.manual) return;
    if (t - lastT < FRAME - 3 && t < due - 3) { raf = requestAnimationFrame(loop); return; } // sixty a second is plenty on a faster screen
    due = t - due > FRAME ? t + FRAME : Math.min(due + FRAME, t + FRAME); const dt = Math.min(0.05, Math.max(0.001, (t - lastT) / 1000)); lastT = t;
    if (frame(dt)) raf = requestAnimationFrame(loop);
  }
  function wake(s = 0.4) { awake = Math.max(awake, s); start(); }
  function start() { if (!raf && !closed && !mode.manual) { lastT = performance.now() - FRAME; due = 0; raf = requestAnimationFrame(loop); } }
  /** the whole of it, see-through: last time's paint, then this time's */
  function picture() { const p = R.exportImage({ transparent: true }); if (!old.c) return p; const c = lay(old.c); c.getContext('2d').drawImage(p, 0, 0); return c; }
  on(glc, 'webglcontextrestored', () => { app.undo.reset(); R.clear(); app.sim.clear(); if (safe) mount(lay(safe)); buttons(); wake(); });

  /* ---- the tools */
  const size = Object.fromEntries(TOOLS.map(([id, , s]) => [id, s])), toolB = {};
  function pick(id) { store.set('tool', id); store.patch('brush', { size: size[id] }); sizeS.value = size[id] * 100; for (const k in toolB) { toolB[k].classList.toggle('on', k === id); toolB[k].setAttribute('aria-pressed', k === id); } }
  for (const [id, label] of TOOLS) tools.append(toolB[id] = button('pc-tool', ICONS[id] + `<span>${label}</span>`, label, () => pick(id)));
  const cols = el('div', 'pc-cols'), colB = {}; let colour = POO_COLORS[0];
  function dip(h) { colour = h; store.patch('brush', { color: rgb(h) }); for (const k in colB) { colB[k].classList.toggle('on', k === h); colB[k].setAttribute('aria-pressed', k === h); } const t = store.state.tool; if (t === 'finger' || t === 'wipe') pick('tube'); }
  POO_COLORS.forEach((h, i) => { const b = colB[h] = el('button', 'pc-col'); b.type = 'button'; b.style.setProperty('--c', h); b.setAttribute('aria-label', 'Colour ' + (i + 1)); b.onclick = () => dip(h); cols.append(b); });
  const slider = (label, min, max, step, fn) => { const l = el('label', '', `<span>${label}</span>`), s = el('input', 'pf-slider yel'); Object.assign(s, { type: 'range', min, max, step }); s.oninput = () => fn(+s.value); l.append(s); sl.append(l); return s; };
  const sl = el('div', 'pc-sliders'), sizeS = slider('Size', 5, 100, 1, (v) => { size[store.state.tool] = v / 100; store.patch('brush', { size: v / 100 }); });
  const thick = slider('Thick', 1, 7, 1, (v) => store.patch('brush', { consistency: 8 - v }));
  const acts = el('div', 'pc-acts'), flip = (key, on_, off) => function () { const now = !store.state.brush[key]; store.patch('brush', { [key]: now ? on_ : off }); this.classList.toggle('on', now); this.setAttribute('aria-pressed', now); };
  const undoB = button('', ICONS.undo, 'Undo', () => { rush(); app.undo.undo(); }), clearB = button('', ICONS.clear, 'Clear it all', wipeAll);
  acts.append(undoB, clearB, button('', ICONS.corn, 'Corn in it', flip('corn', 0.55, 0)), button('', ICONS.sparkle, 'Sparkle', flip('sparkle', true, false)), button('sky pc-auto', ICONS.auto + 'Auto', 'It paints itself', openSheet));
  side.append(cols, sl, acts);
  const buttons = () => { undoB.disabled = !app.undo.canUndo; };
  function wipeAll() { rush(); app.undo.checkpoint(); app.tools.cancel(); app.sim.clear(); R.clear(); mount(null); old.held = false; changed = true; wake(); }

  /* ---- it paints itself */
  const rush = () => { if (job) { job.more(); job = null; app.ui.isOpen = false; if (again) again.hidden = false; } };
  const forget = () => { if (again) { again.remove(); again = null; } };
  function auto(kind, { seed = 1 + Math.floor(Math.random() * 1e6), text = '' } = {}) {
    rush(); app.tools.cancel(); app.undo.checkpoint(); R.age(3.6); // it lies on top of what is there
    const steps = recipe(doc, { kind, seed, color: colour, text }), n = steps.reduce((s, q) => s + (q.t === 'bake' ? q.n : q.t === 'smear' ? q.pts.length * 60 : 0), 0);
    app.ui.isOpen = true; job = { more: player(R, steps), rate: Math.max(30, n / 130) };
    again = el('div', 'pc-again'); again.hidden = true; again.append(button('', ICONS.dice + 'Another', 'The same again, but different', () => { rush(); app.undo.undo(); auto(kind, { text }); })); for (const t of ['pointerdown', 'pointermove']) again.addEventListener(t, (e) => e.stopPropagation());
    stage.append(again); wake();
  }
  on(stage, 'pointerdown', (e) => { if (job) rush(); else if (!e.target.closest('.pc-again')) forget(); }, { capture: true });
  let shut = null;
  const cover = (box, fn) => { const veil = el('div', 'pc-veil'); veil.onclick = () => shut(); root.append(veil, box); shut = () => { veil.remove(); box.remove(); shut = null; if (fn) fn(); root.focus({ preventScroll: true }); }; };
  const pics = new Map(); let words = '';
  function openSheet() {
    rush(); if (shut) shut();
    const box = el('div', 'pf-slab pc-sheet'), head = el('div', 'pf-row', '<h2>Paint it for me</h2>'), grid = el('div', 'pf-scroll pc-kinds'), inp = el('input', 'pc-words'); let live = true;
    Object.assign(inp, { type: 'text', maxLength: 120, placeholder: 'Words to write in poop', value: words, enterKeyHint: 'done' }); inp.oninput = () => { words = inp.value; }; inp.onkeydown = (e) => { if (e.key === 'Enter' && words.trim()) go('words'); };
    const go = (kind) => { shut(); auto(kind, { text: words.trim() || 'Oh poop!' }); };
    head.append(button('sm', 'Close', '', () => shut())); box.append(head, inp, grid);
    const spots = AUTOS.map((a) => { const b = button('pc-kind', '', a.hint, () => go(a.id)), c = flat(1, 1), s = el('span'); s.textContent = a.name; b.append(c, s); grid.append(b); return [a, b]; });
    cover(box, () => { live = false; });
    (async () => { for (const [a, b] of spots) { if (!live || closed || !thumb) return; const key = a.id + colour; try { if (!pics.has(key)) pics.set(key, await thumb({ kind: a.id, seed: 3, color: colour, text: 'Oh poop!' }, { w: Math.min(1.4, Math.max(0.7, aspect)), h: 1 }, 184)); } catch { return; } b.firstChild.replaceWith(pics.get(key)); } })();
  }

  /* ---- leaving */
  function done() {
    if (shut) shut(); rush(); if (!changed) return close(null); // nothing was touched: nothing to change
    host.settle(); const c = picture(), t = flat(48, 48), g = t.getContext('2d'); g.drawImage(c, 0, 0, 48, 48);
    const a = g.getImageData(0, 0, 48, 48).data; c.empty = true; for (let i = 3; i < a.length; i += 4) if (a[i] > 2) { c.empty = false; break; }
    close(c);
  }
  function cancel() {
    if (shut) shut(); rush(); if (!changed) return close(null);
    const box = el('div', 'pf-slab pc-ask', '<p>Throw this painting away?</p>'), row = el('div', 'pf-row'); row.append(button('mint', 'Keep painting', '', () => shut()), button('pink pc-bin', 'Throw it away', '', () => close(null))); box.append(row); cover(box); row.firstChild.focus();
  }

  /* ---- keys: ours while we are open, the page behind hears none of them */
  on(window, 'keydown', (e) => {
    e.stopImmediatePropagation();
    if (e.key === 'Escape') { e.preventDefault(); if (shut) shut(); else cancel(); return; }
    if (e.key === 'Tab') { const all = [...root.querySelectorAll('button:not(:disabled),input')].filter((b) => b.offsetParent && (!shut || b.closest('.pc-sheet,.pc-ask'))), i = all.indexOf(document.activeElement), n = i < 0 ? (e.shiftKey ? all.length - 1 : 0) : (i + (e.shiftKey ? all.length - 1 : 1)) % all.length; e.preventDefault(); if (all[n]) all[n].focus(); return; }
    if (e.target.matches?.('input[type=text]')) { if (e.key === 'Enter') e.target.onkeydown?.(e); return; }
    if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) { e.preventDefault(); rush(); if (/y/i.test(e.key) || e.shiftKey) app.undo.redo(); else app.undo.undo(); return; }
    if (shut || e.ctrlKey || e.metaKey) return;
    if (e.key === '[' || e.key === ']') { sizeS.value = +sizeS.value + (e.key === ']' ? 7 : -7); sizeS.oninput(); } else if (/^[1-8]$/.test(e.key)) pick(TOOLS[+e.key - 1][0]);
  }, { capture: true });
  on(window, 'keyup', (e) => e.stopImmediatePropagation(), { capture: true });

  const mode = { root, host, app, manual: false, step: (dt = 1 / 60) => frame(dt), done, cancel, auto, pick, dip, get painting() { return !!job; }, get changed() { return changed; }, get asleep() { return !raf; } };
  store.patch('brush', { consistency: 4, flow: 0.65, color: rgb(colour) }); thick.value = 4; pick('tube'); dip(colour); buttons();
  layout(); wait.remove(); host.show(0, 0);
  new ResizeObserver(() => { if (!closed) layout(); }).observe(stage); on(window, 'resize', layout);
  // once the tools have heard a pointer, the loop has something to do; a hand that only hovers moves the nozzle and nothing else
  on(stage, 'pointerdown', () => { wake(); }); on(stage, 'pointermove', () => { over_ = 0.5; start(); }); on(stage, 'pointerleave', () => { over_ = 0.3; start(); });
  for (const t of ['touchstart', 'touchmove', 'gesturestart']) on(stage, t, (e) => { if (!e.target.closest?.('.pc-again')) e.preventDefault(); }, { passive: false });
  if (coarse()) for (const t of ['touchmove']) on(root, t, (e) => { if (!e.target.closest?.('.pc-cols,.pc-kinds,input')) e.preventDefault(); }, { passive: false });
  hook(mode); start();
  return ended;
}
