// Poo Golf: boot, the save, the app object, the frame loop (CONTRACT.md section 9). Every module is `js/<name>/index.js`.
// A module that is missing or throws is replaced by a stand-in, so the rest still runs.
//   ?manual        no animation loop: call app.step(n) yourself (tests; a hidden tab throttles rAF)
//   ?hole=<n>      jump to hole n of the course (nothing is saved)      ?seed=<n>   that course (nothing is saved)
//   ?dev=<i>       one of the world's own dev holes (nothing is saved)  ?animal=<id>
//   ?fresh         ignore the save and save nothing                     ?play       straight into the game, past the title
//   ?mute          no sound                                             ?q=0|1|2    picture quality
//   ?render=debug  outlines on the 2D canvas instead of the real renderer (also what you get if it fails)
//   ?debug         a stats line in the corner
//
// HEAT (the owner, 2026-12-29, about another game: "my phone got hotter than i wanted to"). The frame loop does no more than it has to:
//   - it only runs while a hole is being played;
//   - paused: one last picture, then no frames at all until play goes on. The menus draw nothing;
//   - it draws at most 60 times a second, also on a 120 Hz screen (the game itself has always gone in sixtieths of a second);
//   - whatever changes a picture that is standing still draws it once itself: still().
import * as catalog from './core/catalog.js';
import { setupPad } from './pad.js';

const VIEW = catalog.VIEW, STEP = 1 / 60, SAVE_KEY = 'poogolf.save';
const params = new URLSearchParams(location.search);
const MANUAL = params.has('manual'), DEBUG = params.has('debug');
const FRAME_MS = 1000 / 60;      // a picture every sixtieth of a second at most
const GOLF = catalog.GOLF, NOSAVE = ['fresh', 'hole', 'seed', 'dev'].some((k) => params.has(k));      // a visit that must leave the saved game alone
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const now = () => performance.now(), NONE = Object.freeze([]);

function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal'; d.textContent = msg; document.body.appendChild(d); }
async function load(name) {
  try { return await import(`./${name}/index.js`); } catch (err) { console.error(`[poogolf] module "${name}" did not load`, err); return null; }
}
const safe = (fn, what) => { try { return fn(); } catch (err) { if ((safe.n = (safe.n || 0) + 1) < 12) console.error(`[poogolf] ${what}`, err); return undefined; } };

/* ------------------------------------------------------------------ saved progress */
const int = (v, d, lo, hi) => (Number.isFinite(+v) ? clamp(Math.round(+v), lo, hi) : d);
const newSeed = () => ((Math.random() * 0x7fffffff) | 0) || 1;
function readSave() {
  // seed 0: no course yet. lie null: he is on the tee. card: the holes played, newest last
  const s = { v: 1, seed: 0, hole: 1, strokes: 0, lie: null, from: 'tee', held: [], animal: 'rabbit', total: { holes: 0, strokes: 0, par: 0 },
    aces: 0, run: 0, bestRun: 0, bestNine: null, card: [], vol: { music: 0.6, fx: 0.8 }, quality: 1, seen: {} };
  if (params.has('fresh')) return s;
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (v && typeof v === 'object') {
      s.seed = int(v.seed, 0, 0, 0x7fffffff); s.hole = int(v.hole, 1, 1, 1e7); s.strokes = int(v.strokes, 0, 0, 999);
      if (v.lie && Number.isFinite(+v.lie.x) && Number.isFinite(+v.lie.y)) { s.lie = { x: +v.lie.x, y: +v.lie.y }; s.from = v.from === 'lie' ? 'lie' : 'tee'; }
      if (Array.isArray(v.held)) s.held = v.held.filter((f) => catalog.FOOD[f]).slice(0, 3);
      if (catalog.ANIMALS[v.animal]) s.animal = v.animal;
      if (v.total) s.total = { holes: int(v.total.holes, 0, 0, 1e7), strokes: int(v.total.strokes, 0, 0, 1e9), par: int(v.total.par, 0, 0, 1e9) };
      s.aces = int(v.aces, 0, 0, 1e7); s.run = int(v.run, 0, 0, 1e7); s.bestRun = int(v.bestRun, 0, 0, 1e7); s.bestNine = v.bestNine == null ? null : int(v.bestNine, null, -99, 999);
      if (Array.isArray(v.card)) s.card = v.card.filter((c) => c && Number.isFinite(+c.n) && Number.isFinite(+c.par) && Number.isFinite(+c.strokes)).slice(-36).map((c) => ({ n: c.n | 0, par: c.par | 0, strokes: c.strokes | 0, gaveUp: !!c.gaveUp }));
      if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1);
      if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2);
      if (v.seen && typeof v.seen === 'object') s.seen = v.seen;
    }
  } catch { /* private mode, or a save that is not ours */ }
  return s;
}

/* ------------------------------------------------------------------ the stand-in picture: outlines on the 2D canvas */
function createDebugRenderer() {
  let tcv = null, tver = -1;
  const sizeOf = (s) => {
    const p = s.split('.');
    if (p[0] === 'b') { const q = catalog.SHAPES[p[2]]; return q ? (q.shape === 'circle' ? { r: q.r } : q.shape === 'poly' ? { pts: q.pts } : { w: q.w, h: q.h }) : null; }
    if (p[0] === 'static') { const q = catalog.STATICS[p[1]]; return q ? (q.pts ? { pts: q.pts } : { w: q.w, h: q.h }) : null; }
    if (p[0] === 'toilet') { const q = catalog.TOILETS[p[1]]; return q && !p[2] ? { w: q.w, h: q.h, toilet: q } : p[2] === 'lid' && q && q.lid ? { w: q.lid.len, h: q.lid.thick } : null; }
    if (p[0] === 'critter') { const q = catalog.CRITTERS[p[1]]; return q ? (q.r ? { r: q.r } : { w: q.w, h: q.h }) : null; }
    if (p[0] === 'gadget') { const q = catalog.GADGETS[p[1]]; return q && !p[2] ? (q.r ? { r: q.r } : { w: q.w, h: q.h }) : null; }
    if (p[0] === 'poo') { const q = catalog.ANIMALS[p[1]]; if (!q) return null; const k = p[2] === 's' ? 0.45 : 1; return q.poo.shape === 'box' ? { w: q.poo.w * k, h: q.poo.h * k } : { r: q.poo.r * k }; }
    if (p[0] === 'food') return { r: 22 };
    if (p[0] === 'fig') return { w: 70, h: 120 };
    if (p[0] === 'golf') return p[1] === 'flag' ? { w: 46, h: 210 } : p[1] === 'tee' ? { w: 150, h: 26 } : { w: 130, h: 170 };
    return null;
  };
  const COL = { b: '#e9ddc6', static: '#8a7f8c', toilet: '#f4eee0', critter: '#fabc34', gadget: '#56c8c2', poo: '#8a5a2c', food: '#f0227a', fig: '#d07c84', sling: '#8c5636' };
  return {
    isStandIn: true, stats: { ms: 0 }, figures: null,
    setLevel() { tver = -1; }, setStills() {}, setQuality() {},
    draw(world, ctx) {
      const cam = world.cam, z = cam.zoom;
      ctx.save(); ctx.fillStyle = '#3a2d38'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      ctx.translate(VIEW.w / 2, VIEW.h / 2); ctx.scale(z, z); ctx.translate(-cam.x, -cam.y);
      ctx.fillStyle = '#4a3a47'; ctx.fillRect(0, 0, world.W, world.H);
      const T = world.terrain;
      if (T && T.data) {
        if (!tcv || tver !== T.version || tcv.width !== T.w) {
          tcv = tcv && tcv.width === T.w && tcv.height === T.h ? tcv : Object.assign(document.createElement('canvas'), { width: T.w, height: T.h });
          const c = tcv.getContext('2d'), im = c.createImageData(T.w, T.h), th = catalog.THEMES[world.theme] || catalog.THEMES.bathroom;
          for (let i = 0; i < T.data.length; i++) { const on = T.data[i] >= 128, o = i * 4; im.data[o] = th.dirt[0]; im.data[o + 1] = th.dirt[1]; im.data[o + 2] = th.dirt[2]; im.data[o + 3] = on ? 255 : 0; }
          c.putImageData(im, 0, 0); tver = T.version;
        }
        ctx.imageSmoothingEnabled = false; ctx.drawImage(tcv, 0, 0, T.w * T.cell, T.h * T.cell);
      }
      ctx.lineWidth = 2 / z; ctx.font = `${12 / Math.min(1, z)}px monospace`; ctx.textAlign = 'center';
      const one = (it) => {
        const sz = sizeOf(it.s || ''), k = it.k || 1; ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a || 0); ctx.scale((it.fx || 1) * k, k);
        ctx.globalAlpha = it.al == null ? 1 : it.al; const col = it.tint ? '#' + it.tint.toString(16).padStart(6, '0') : COL[(it.s || '').split('.')[0]] || '#ff66cc';
        ctx.strokeStyle = '#2f212b'; ctx.fillStyle = col;
        if (!sz) { ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill(); }
        else if (sz.r) { ctx.beginPath(); ctx.arc(0, 0, sz.r, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(sz.r, 0); ctx.stroke(); }
        else if (sz.pts) { ctx.beginPath(); sz.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill(); ctx.stroke(); }
        else if (sz.toilet) { ctx.globalAlpha *= 0.9; for (const b of sz.toilet.solids) { ctx.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); ctx.strokeRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); } ctx.strokeStyle = '#f0227a'; const s = sz.toilet.sensor; ctx.strokeRect(s[0], s[1], s[2] - s[0], s[3] - s[1]); }
        else { ctx.fillRect(-sz.w / 2, -sz.h / 2, sz.w, sz.h); ctx.strokeRect(-sz.w / 2, -sz.h / 2, sz.w, sz.h); }
        if (it.dmg > 0) { ctx.strokeStyle = `rgba(0,0,0,${it.dmg})`; ctx.beginPath(); ctx.moveTo(-10, -8); ctx.lineTo(4, 2); ctx.lineTo(-3, 9); ctx.stroke(); }
        ctx.restore();
      };
      const list = []; for (let i = 0; i < (world.itemN || 0); i++) list.push(world.items[i]);
      list.sort((a, b) => (a.layer || 0) - (b.layer || 0)); for (const it of list) if (it && (it.layer || 0) < 2) one(it);
      for (const f of world.figures || []) { ctx.save(); ctx.translate(f.x, f.y); const h = 150 * (f.scale || 1); ctx.fillStyle = '#d07c84'; ctx.strokeStyle = '#2f212b'; ctx.fillRect(-30, -h, 60, h); ctx.strokeRect(-30, -h, 60, h); ctx.fillStyle = '#fff'; ctx.fillText(`${f.id} ${f.pose}`, 0, -h - 6 / z); ctx.fillRect(f.face > 0 ? 12 : -22, -h + 20, 10, 10); ctx.restore(); }
      for (const it of list) if (it && (it.layer || 0) >= 2) one(it);
      const fx = world.fx || {};
      ctx.fillStyle = 'rgba(86,200,194,.5)'; for (const p of fx.ponds || []) ctx.fillRect(p.x0, p.y, p.x1 - p.x0, p.depth || 60);
      for (let i = 0; i < (fx.partN || 0); i++) { const p = fx.parts[i]; ctx.globalAlpha = p.al == null ? 1 : p.al; ctx.fillStyle = p.tint ? '#' + p.tint.toString(16).padStart(6, '0') : '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 5 * (p.k || 1), 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      for (const b of fx.bands || []) { ctx.strokeStyle = '#' + (b.color || 0x46203f).toString(16).padStart(6, '0'); ctx.lineWidth = b.w || 6; ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke(); }
      if (fx.dots) { ctx.fillStyle = '#fff'; for (let i = 0; i < fx.dots.n; i++) { ctx.beginPath(); ctx.arc(fx.dots.xy[i * 2], fx.dots.xy[i * 2 + 1], 4 / z, 0, 7); ctx.fill(); } }
      ctx.restore();
    },
  };
}

/* ------------------------------------------------------------------ boot */
async function boot() {
  const stage = $('stage'), sheet = $('sheet'), glCanvas = $('gl'), overlay = $('overlay'), veil = $('veil');
  const octx = overlay.getContext('2d');
  const save = readSave();
  if (params.has('q')) save.quality = clamp(Number(params.get('q')) | 0, 0, 2);

  const app = {
    catalog, params, save, debug: DEBUG, manual: MANUAL,
    world: null, renderer: null, audio: null, ui: null, art: null, figures: null, golf: null, mods: {},
    screen: 'loading', paused: false, time: 0,
    view: { left: 0, top: 0, width: 0, height: 0, scale: 1, dpr: 1, upright: false },     // the sheet in CSS px; scale = CSS px per sheet unit; upright: the sheet is 900 wide and taller than that
  };
  window.app = app;
  app.saveNow = () => { if (NOSAVE && !app.forceSave) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(app.save)); } catch { /* private mode */ } };
  let alive = false, last = 0, due = 0, drawnAt = 0;      // the frame loop (below): is it running, when it last drew

  const setGLSize = () => { const k = [0.6, 0.8, 1][save.quality] || 0.8, pw = Math.round(VIEW.w * k), ph = Math.round(VIEW.h * k); if (glCanvas.width !== pw || glCanvas.height !== ph) { glCanvas.width = pw; glCanvas.height = ph; } };
  setGLSize();
  function layout() {
    // The sheet takes the window's shape: 1600 x 900 lying down (fitted, with bars if the window is another shape), 900 wide and as tall as the window when it stands upright
    const W0 = window.innerWidth, H0 = window.innerHeight, v = app.view, e = getComputedStyle($('safe'));
    const ins = [e.paddingTop, e.paddingRight, e.paddingBottom, e.paddingLeft].map((q) => parseFloat(q) || 0);       // notch and home bar: the field stays out of them
    const X0 = ins[3], Y0 = ins[0], W = Math.max(1, W0 - ins[1] - ins[3]), H = Math.max(1, H0 - ins[0] - ins[2]);
    const upright = H > W * 1.15, vw = upright ? 900 : 1600, vh = upright ? clamp(Math.round(900 * H / W), 1035, 2000) : 900, changed = VIEW.w !== vw || VIEW.h !== vh;
    VIEW.w = vw; VIEW.h = vh; v.upright = upright; document.documentElement.classList.toggle('is-upright', upright);
    const s = Math.min(W / vw, H / vh), w = Math.floor(vw * s), h = Math.floor(vh * s);
    v.left = Math.floor(X0 + (W - w) / 2); v.top = Math.floor(Y0 + (H - h) / 2); v.width = w; v.height = h; v.scale = w / vw; v.dpr = Math.min(2, window.devicePixelRatio || 1);
    sheet.style.left = v.left + 'px'; sheet.style.top = v.top + 'px'; sheet.style.width = w + 'px'; sheet.style.height = h + 'px'; sheet.style.setProperty('--u', v.scale + 'px');
    const ow = Math.max(1, Math.round(w * v.dpr)), oh = Math.max(1, Math.round(h * v.dpr)); if (overlay.width !== ow || overlay.height !== oh) { overlay.width = ow; overlay.height = oh; }
    if (changed) { setGLSize(); if (app.renderer && app.renderer.resize) safe(() => app.renderer.resize(), 'renderer.resize'); if (app.world && app.world.resize) safe(() => app.world.resize(), 'world.resize'); }
    if (app.ui && app.ui.resize) app.ui.resize();
    if (app.world) still();
  }
  window.addEventListener('resize', layout); layout();

  /* where things are: sheet units (0..1600, 0..900) <-> world units, through the world's camera */
  app.toScreen = (x, y) => { const c = app.world ? app.world.cam : { x: VIEW.w / 2, y: VIEW.h / 2, zoom: 1 }; return [VIEW.w / 2 + (x - c.x) * c.zoom, VIEW.h / 2 + (y - c.y) * c.zoom]; };
  app.toWorld = (sx, sy) => { const c = app.world ? app.world.cam : { x: VIEW.w / 2, y: VIEW.h / 2, zoom: 1 }; return [c.x + (sx - VIEW.w / 2) / c.zoom, c.y + (sy - VIEW.h / 2) / c.zoom]; };
  const sheetXY = (e) => [(e.clientX - app.view.left) / app.view.scale, (e.clientY - app.view.top) / app.view.scale];

  /* loading line */
  const veilLine = $('veilline'), veilBar = $('veilbar');
  const progress = (f, label) => { if (veilBar) veilBar.style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; if (label && veilLine) veilLine.textContent = label; if (app.ui && app.ui.progress) safe(() => app.ui.progress(f, label), 'ui.progress'); };

  /* ---- modules ---- */
  const [gameM, courseM, artM, figureM, renderM, audioM, uiM] = await Promise.all(['game', 'course', 'art', 'figure', 'render', 'audio', 'ui'].map(load));
  Object.assign(app.mods, { game: gameM, course: courseM, art: artM, figure: figureM, render: renderM, audio: audioM, ui: uiM });
  let devHoles = [];
  try { const m = await import('./game/devholes.js'); devHoles = m.DEVHOLES || m.default || []; } catch { /* not yet */ }
  app.devHoles = devHoles;

  if (uiM && uiM.createUI) app.ui = safe(() => uiM.createUI(app), 'createUI') || null;
  const ui = (fn, ...a) => (app.ui && app.ui[fn] ? safe(() => app.ui[fn](...a), 'ui.' + fn) : undefined);
  if (app.ui) { ui('show', 'loading'); }
  progress(0.02, 'Rolling out the clay');

  const noArt = { atlas: null, frames: {}, icons: {}, backdrop: async () => ({ layers: [], sky: null }), missing: true };
  app.art = noArt;
  if (artM && artM.bakeArt) { try { app.art = (await artM.bakeArt({ progress: (f, l) => progress(0.05 + 0.8 * f, l) })) || noArt; } catch (err) { console.error('[poogolf] the art did not bake', err); } }
  progress(0.88, 'Waking the cast');

  if (params.get('render') !== 'debug' && renderM && renderM.createRenderer) {
    try { app.renderer = renderM.createRenderer(glCanvas, { art: app.art, quality: save.quality, figures: (gl) => (figureM && figureM.createFigures ? safe(() => figureM.createFigures(gl), 'createFigures') || null : null) }); } catch (err) { console.error('[poogolf] the renderer did not start', err); }
  }
  if (!app.renderer) app.renderer = createDebugRenderer();
  app.figures = app.renderer.figures || null;
  if (app.figures && app.figures.stills && app.renderer.setStills) { try { app.stills = await app.figures.stills(); app.renderer.setStills(app.stills); } catch (err) { console.error('[poogolf] no stills', err); } }
  progress(0.96, 'Tuning the band');

  const noAudio = { unlock() {}, handle() {}, music() {}, setVolume() {}, volumes: {}, stats: {}, isStandIn: true };
  app.audio = (!params.has('mute') && audioM && audioM.createAudio && safe(() => audioM.createAudio(), 'createAudio')) || noAudio;
  for (const bus of ['music', 'fx']) safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume');
  app.setVolume = (bus, v) => { save.vol[bus] = clamp(v, 0, 1); safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume'); app.saveNow(); };
  app.setQuality = (q) => { save.quality = clamp(q | 0, 0, 2); setGLSize(); safe(() => app.renderer.setQuality(save.quality), 'renderer.setQuality'); app.saveNow(); still(); };
  const wake = () => safe(() => app.audio.unlock(), 'audio.unlock');
  for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, wake, true);       // a finger only counts as a gesture (and may start sound) when it lifts

  /* ---- the round: a hole, the next hole, the card ---- */
  let gen = 0, ending = false, banked = false, lastSnap = '', phaseKey = '', musicOf = '', jump = params.has('hole') ? Math.max(1, Number(params.get('hole')) | 0) : 0;
  const music = (scene, theme) => { const k = scene + ':' + (theme || ''); if (k === musicOf) return; musicOf = k; safe(() => app.audio.music(scene, theme), 'audio.music'); };
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const wipe = async (on) => { const p = ui('wipe', on); if (p && p.then) await Promise.race([p, wait(1600)]); };      // a UI that never answers must not hold the game
  const devIndex = params.has('dev') ? Number(params.get('dev')) || 0 : -1;
  const courseSeed = () => (params.has('seed') ? Number(params.get('seed')) | 0 || 1 : save.seed);
  const holeOf = (n) => {
    if (devIndex >= 0 && devHoles.length) return devHoles[(devIndex + n - 1) % devHoles.length];
    return courseM && courseM.hole ? safe(() => courseM.hole(courseSeed(), n), 'course.hole') || null : devHoles.length ? devHoles[(n - 1) % devHoles.length] : null;
  };

  /** Build hole n and put the golfer on it. resume: { lie, strokes, held } (lie null: the tee). arrive: 'pipe' (a new hole) or 'pop'. */
  async function startHole(n, { resume = null, arrive = 'pipe' } = {}) {
    if (!gameM || !gameM.createWorld) { fatal('Poo Golf could not start: the game itself did not load.'); return null; }
    const my = ++gen, level = holeOf(n);
    if (!level) { fatal('Poo Golf has no course yet.'); return null; }
    let world;
    try { world = gameM.createWorld({ level, animal: save.animal, seed: (Math.imul(courseSeed() | 0, 2654435761) ^ n) >>> 0 || 1, resume, arrive }); } catch (err) { console.error('[poogolf] the hole did not start', err); fatal('That hole would not start. Reload to try again.'); return null; }
    let backdrop = null; try { backdrop = await app.art.backdrop(level.theme); } catch (err) { console.error('[poogolf] no backdrop', err); }
    if (my !== gen) return null;
    app.world = world; app.golf = { hole: n, par: level.par, name: level.name || `Hole ${n}`, place: level.theme, level }; app.paused = false; ending = false; banked = false; lastSnap = '';
    app.backdrop = backdrop; safe(() => app.renderer.setLevel(world, backdrop), 'renderer.setLevel');
    if (devIndex < 0 && catalog.placeOf(n + 1) !== level.theme) Promise.resolve().then(() => app.art.backdrop(catalog.placeOf(n + 1))).catch(() => {});      // the next place's backdrop bakes a hole early, so the change of place does not wait for it
    app.screen = 'play'; ui('show', 'play', app.golf); music('level', level.theme);
    veil.classList.add('gone');
    still(); kick();
    return world;
  }

  /** Start, or go on from where the save says he is. */
  app.play = () => {
    if (!save.seed) { save.seed = newSeed(); save.hole = 1; save.strokes = 0; save.lie = null; }
    if (jump) { save.hole = jump; save.strokes = 0; save.lie = null; jump = 0; }
    const here = !!save.lie || save.strokes > 0;
    return startHole(save.hole, { resume: { lie: save.lie, from: save.from, strokes: save.strokes, held: save.held.slice() }, arrive: here ? 'pop' : 'pipe' });
  };
  /** A new course: hole 1, the totals at nothing. The records (holes in one, best run, best nine) stay. */
  app.newCourse = () => { Object.assign(save, { seed: newSeed(), hole: 1, strokes: 0, lie: null, from: 'tee', held: [], total: { holes: 0, strokes: 0, par: 0 }, run: 0, card: [] }); app.saveNow(); return app.play(); };
  app.setAnimal = (id) => { if (!catalog.ANIMALS[id]) return false; save.animal = id; const w = app.world; if (w && w.setAnimal) safe(() => w.setAnimal(id), 'world.setAnimal'); app.saveNow(); still(); return true; };
  app.giveUp = () => { const w = app.world; if (w && w.giveUp && !ending) safe(() => w.giveUp(), 'world.giveUp'); };
  app.menu = (screen = 'title') => { persist(); gen++; banked = false; app.world = null; app.golf = null; app.paused = false; app.screen = screen; ui('show', screen); music(screen === 'card' ? 'card' : 'title'); if (!app.ui) veil.classList.remove('gone'); still(); };
  app.pause = (on = !app.paused) => { if (!app.world || app.screen !== 'play' && app.screen !== 'pause') return; app.paused = !!on; app.screen = on ? 'pause' : 'play'; ui('show', on ? 'pause' : 'play', app.golf); kick(); };

  /** Write down where he is, if that has changed. */
  function persist() {
    const w = app.world; if (!w || !w.snapshot || ending || banked) return;
    const sn = safe(() => w.snapshot(), 'world.snapshot'); if (!sn) return;
    const k = JSON.stringify(sn); if (k === lastSnap) return; lastSnap = k;
    save.strokes = sn.strokes | 0; save.lie = sn.lie && sn.from !== 'tee' ? { x: Math.round(sn.lie.x), y: Math.round(sn.lie.y) } : null; save.from = sn.from === 'lie' ? 'lie' : 'tee'; save.held = (sn.held || []).slice(0, 3);
    app.saveNow();
  }

  /** The poo is in the cup (or he gave up): the card and the totals are written down at once, so closing the page during the flush loses nothing. */
  function bank() {
    const w = app.world, g = app.golf, st = w.state;
    const r = st.result || { strokes: st.strokes || 0, par: g.par, gaveUp: false }, n = g.hole, T = save.total;
    save.card.push({ n, par: r.par, strokes: r.strokes, gaveUp: !!r.gaveUp }); if (save.card.length > 36) save.card.splice(0, save.card.length - 36);
    T.holes++; T.strokes += r.strokes; T.par += r.par;
    if (r.strokes <= 1 && !r.gaveUp && !r.gimme) save.aces++;
    save.run = r.strokes <= r.par && !r.gaveUp ? save.run + 1 : 0; save.bestRun = Math.max(save.bestRun, save.run);
    const last = save.card.slice(-GOLF.nine);
    if (n % GOLF.nine === 0 && last.length === GOLF.nine && last[0].n === n - GOLF.nine + 1) { const d = last.reduce((a, c) => a + c.strokes - c.par, 0); save.bestNine = save.bestNine == null ? d : Math.min(save.bestNine, d); }
    const sn = (w.snapshot && safe(() => w.snapshot(), 'world.snapshot')) || {};
    Object.assign(save, { hole: n + 1, strokes: 0, lie: null, from: 'tee', held: (sn.held || st.held || []).slice(0, 3) });
    app.saveNow();
  }
  /** The flush and the dive are over: the wipe, then the next hole (or the card after a nine). */
  async function holeOver() {
    const n = app.golf.hole, my = gen, nine = n % GOLF.nine === 0;
    if (!banked) { banked = true; bank(); }
    await wipe(true); if (my !== gen) return;
    if (nine && app.ui) { app.world = null; app.golf = null; app.screen = 'card'; ui('show', 'card', { nine: true, next: catalog.placeOf(n + 1), from: n - GOLF.nine + 1 }); music('card'); await wipe(false); still(); return; }      // the card's button calls app.play()
    await startHole(n + 1, { resume: { lie: null, from: 'tee', strokes: 0, held: save.held.slice() }, arrive: 'pipe' }); if (my + 1 !== gen) return;
    await wipe(false);
  }

  /* ---- one tick of the game, and one picture ---- */
  function logic() {
    const w = app.world; if (!w || app.paused) return;
    safe(() => w.step(STEP), 'world.step');
    const ev = w.events || NONE; safe(() => app.audio.handle(ev, w), 'audio.handle');      // every step, even with nothing new: hums and the wind run on it
    if (ev.length) ui('handle', ev, w);
    const st = w.state || {}, k = `${st.phase}|${st.strokes}|${(st.held || []).length}`; if (ev.length || k !== phaseKey) { phaseKey = k; persist(); }      // not only on events: what a press emits between two steps can be gone by the time we look
    if (!banked && st.result) { banked = true; bank(); }
    if (!ending && w.state && w.state.done) { ending = true; holeOver().catch((err) => console.error('[poogolf] the next hole', err)); }
  }
  let drawMs = 0;
  function draw(dt) {
    const w = app.world, v = app.view, t0 = now();
    octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, overlay.width, overlay.height);
    octx.setTransform(v.scale * v.dpr, 0, 0, v.scale * v.dpr, 0, 0);            // from here on the 2D canvas is in sheet units, 1600 x 900
    if (w) {
      if (app.renderer.isStandIn) safe(() => app.renderer.draw(w, octx), 'debug draw'); else safe(() => app.renderer.draw(w, app.time, dt), 'renderer.draw');
      if (app.screen === 'play' || app.screen === 'pause') { ui('update', w, dt); octx.save(); ui('overlay', octx, w, v); octx.restore(); }
      if (!app.ui) fallbackHud(w);
    }
    drawMs += (now() - t0 - drawMs) * 0.1;
  }
  function fallbackHud(w) {      // no UI module: enough words to play by
    const st = w.state || {}, g = app.golf || {}; octx.save(); octx.font = '600 22px system-ui'; octx.fillStyle = '#fff'; octx.textAlign = 'left';
    octx.fillText(`hole ${g.hole}  par ${g.par}  strokes ${st.strokes}  ${st.phase}  ${st.last || ''}  ${Math.round(st.dist || 0)} to go   held ${(st.held || []).join(',')}`, 20, 34);
    if (st.result) { octx.textAlign = 'center'; octx.font = '900 60px system-ui'; octx.fillText(st.result.name || 'In!', VIEW.w / 2, VIEW.h / 2); }
    octx.restore();
  }

  let acc = 0, fpsT = 0, fpsN = 0, stat = null;
  if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  /* The loop (HEAT, at the top of this file). moving(): is there anything on the sheet that moves? */
  const moving = () => !!app.world && !app.paused && app.screen === 'play';
  /** Is a picture due? Every frame on a 60 Hz screen; 60 a second on a faster one (120 Hz: every other frame, 90 Hz: two of three). */
  const beat = (t) => { if (t - drawnAt < FRAME_MS - 3 && t < due - 3) return false; due = t - due > FRAME_MS ? t + FRAME_MS : Math.min(due + FRAME_MS, t + FRAME_MS); drawnAt = t; return true; };
  function kick() { if (MANUAL || alive || !moving()) return; alive = true; last = 0; requestAnimationFrame(frame); }
  /** The picture stands still and something about it has changed (its size, the quality, the screen over it): draw it once. */
  function still() { if (!alive) draw(0); }
  function frame(t) {
    if (!moving()) { alive = false; draw(0); return; }      // paused, over and at rest, or back in the menus: one last picture, and no more frames
    requestAnimationFrame(frame);
    if (!beat(t)) return;
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t; app.time += dt; acc += dt;
    let n = 0; while (acc >= STEP && n < 4) { logic(); acc -= STEP; n++; } if (acc > STEP) acc = 0;
    draw(dt);
    if (stat) { fpsN++; fpsT += dt; if (fpsT > 0.5) { const w = app.world; stat.textContent = `${Math.round(fpsN / fpsT)} fps  draw ${drawMs.toFixed(1)} ms  ${w ? `${w.state.phase} items ${w.itemN} parts ${w.fx ? w.fx.partN : 0}` : app.screen}`; fpsN = fpsT = 0; } }
  }
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { app.time += STEP; logic(); } draw(STEP * n); return app.world ? app.world.state.phase : app.screen; };
  app.bench = (n = 120) => { let a = 0, b = 0, worst = 0; for (let i = 0; i < n; i++) { const t0 = now(); app.time += STEP; logic(); const t1 = now(); draw(STEP); if (app.renderer.gl) app.renderer.gl.finish(); const t2 = now(); a += t1 - t0; b += t2 - t1; worst = Math.max(worst, t2 - t1); } return { frames: n, simMs: +(a / n).toFixed(3), drawMs: +(b / n).toFixed(3), worstDrawMs: +worst.toFixed(1) }; };

  /* ---- input: the pointer in world units, straight to the world. info also says where it is on the sheet (sx, sy: sheet units), which does not
     move when the camera does: the world pulls the sling by that. Two fingers look around: they pinch to zoom and slide to pan (world.pan) ---- */
  const touches = new Map(); let pinch = 0, mid = null, lead = null;
  const touchy = (e) => e.pointerType !== 'mouse', info = (e) => { const [sx, sy] = sheetXY(e); return { id: e.pointerId, button: e.button, touch: touchy(e), px: app.view.scale, sx, sy }; };
  const toW = (e) => { const [sx, sy] = sheetXY(e); return app.toWorld(sx, sy); };
  const live = () => app.world && app.screen === 'play' && !app.paused;
  const two = () => { const p = [...touches.values()]; return [Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]) || 1, (p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2]; };
  glCanvas.addEventListener('pointerdown', (e) => {
    if (!live()) return; e.preventDefault(); try { glCanvas.setPointerCapture(e.pointerId); } catch { /* gone */ }
    const touch = e.pointerType === 'touch', pull = app.world.pull;
    if (touch && pull && lead != null && lead !== e.pointerId && (pull.len || 0) > 14) return;      // another finger lands while one is really pulling: it is not there
    if (touch) touches.set(e.pointerId, sheetXY(e));
    if (touch && touches.size === 2) { if (lead != null) { const [x, y] = toW(e); safe(() => app.world.pointer('cancel', x, y, { ...info(e), id: lead }), 'world.pointer'); lead = null; } const t = two(); pinch = t[0]; mid = [t[1], t[2]]; return; }      // a pull that had barely begun gives way to looking around
    if (touches.size > 2) return;
    lead = e.pointerId; const [x, y] = toW(e); safe(() => app.world.pointer('down', x, y, info(e)), 'world.pointer');
  });
  glCanvas.addEventListener('pointermove', (e) => {
    if (!live()) return; const touch = e.pointerType === 'touch';
    if (touch && touches.has(e.pointerId)) {
      touches.set(e.pointerId, sheetXY(e));
      if (touches.size === 2) {
        const [d, mx, my] = two(), w = app.world, z = (w.cam && w.cam.zoom) || 1;
        if (mid && w.pan) safe(() => w.pan((mid[0] - mx) / z, (mid[1] - my) / z), 'world.pan');
        const [x, y] = app.toWorld(mx, my); safe(() => w.wheel(-Math.log(d / pinch) * 600, x, y), 'world.wheel'); pinch = d; mid = [mx, my]; return;
      }
    }
    if (lead !== e.pointerId && e.pointerType !== 'mouse') return;
    const [x, y] = toW(e); safe(() => app.world.pointer('move', x, y, info(e)), 'world.pointer');
  });
  const up = (kind) => (e) => {
    touches.delete(e.pointerId); mid = null; if (!app.world) return; if (lead !== e.pointerId) return; lead = null;
    const [x, y] = toW(e); safe(() => app.world.pointer(app.paused ? 'cancel' : kind, x, y, info(e)), 'world.pointer');
  };
  glCanvas.addEventListener('pointerup', up('up')); glCanvas.addEventListener('pointercancel', up('cancel'));
  const letGo = () => { touches.clear(); mid = null; if (lead == null) return; const id = lead; lead = null; if (app.world) safe(() => app.world.pointer('cancel', 0, 0, { id, button: 0 }), 'world.pointer'); };
  glCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // the page itself holds still: no menu on a long press, no page zoom (Safari has its own events for that), no pull-to-refresh. A slider still slides
  let finger = false; window.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; }, true);
  document.addEventListener('contextmenu', (e) => { if (finger) e.preventDefault(); });
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.cancelable && !(e.target && e.target.type === 'range')) e.preventDefault(); }, { passive: false });
  glCanvas.addEventListener('wheel', (e) => { if (!live()) return; e.preventDefault(); const [x, y] = toW(e); safe(() => app.world.wheel(e.deltaMode ? e.deltaY * 30 : e.deltaY, x, y), 'world.wheel'); }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (app.ui && app.ui.key && safe(() => app.ui.key(e), 'ui.key') === true) { e.preventDefault(); return; }
    if (app.screen === 'play' || app.screen === 'pause') {
      if (e.code === 'Escape' || e.code === 'KeyP') { app.pause(); e.preventDefault(); return; }
    }
    if (live()) { if (/^(Space|Arrow|Digit[1-3]$|Equal|Minus|KeyV$)/.test(e.code)) e.preventDefault(); safe(() => app.world.key(e.code, true), 'world.key'); }
  });
  window.addEventListener('keyup', (e) => { if (app.world) safe(() => app.world.key(e.code, false), 'world.key'); });
  /** The phone app's Back button: play -> pause -> title; any other screen goes back the way Escape does. false: not used, leave the page. */
  window.appBack = () => {
    const at = app.ui ? app.ui.screen : app.screen; if (at === 'title' || at === 'loading') return false;
    if (app.ui && app.ui.wiping) return true;
    if (at === 'play') { letGo(); app.pause(true); return true; }
    if (at === 'pause') { app.menu('title'); return true; }
    return !!(app.ui && app.ui.key({ type: 'keydown', code: 'Escape', key: 'Escape' }));
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { still(); return; } letGo(); persist(); if (app.screen === 'play' && !MANUAL) app.pause(true); });
  window.addEventListener('pagehide', () => persist());
  glCanvas.addEventListener('webglcontextrestored', () => setTimeout(still, 80));      // the picture was lost while it stood still (the renderer has built itself again by now)

  safe(() => setupPad(app), 'setupPad');

  /* ---- go ---- */
  progress(1, 'Ready');
  if (catalog.ANIMALS[params.get('animal')]) save.animal = params.get('animal');
  if (!app.ui || ['play', 'hole', 'dev'].some((k) => params.has(k))) await app.play();
  else { app.screen = 'title'; ui('show', 'title'); music('title'); veil.classList.add('gone'); }
  if (!app.world && !app.ui) { veil.classList.remove('gone'); if (veilLine) veilLine.textContent = 'Still being built. Come back in a bit.'; }
  kick();
}

boot().catch((err) => { console.error(err); fatal('Poo Golf could not start. ' + (err && err.message ? err.message : '')); });
