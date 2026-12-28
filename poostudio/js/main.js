// Poop Friends Studio: boot, the save, the app object, the clock (CONTRACT.md section 9). Every module is `js/<name>/index.js`.
// A module that is missing or throws is replaced by a stand-in, so the rest still runs.
//   ?manual        no animation loop: app.step(n) advances the film n steps (tests; a hidden tab throttles rAF)
//   ?play          start playing at once        ?t=<seconds>   be at that moment        ?f=upright|square|wide
//   ?starter=<id>  open that starter            ?bare          no editor: the frame alone, filling the window
//   ?fresh         ignore the save and save nothing        ?mute   no sound        ?q=0|1|2   picture quality
//   ?render=debug  outlines on the 2D canvas instead of the real renderer (also what you get if it fails)
//   ?debug         a stats line in the corner
//   #s=<packed>    a script in the address (script.pack), &f=<format>
import * as catalog from './core/catalog.js';

const VIEW = catalog.VIEW, FORMATS = catalog.FORMATS, STEP = 1 / 60, SAVE_KEY = 'poostudio.save', TAG = '[poostudio]';
const params = new URLSearchParams(location.search);
// ?timer: frames from a timer instead of the screen (a hidden or covered window gets no animation frames at all: tests only)
const nextFrame = params.has('timer') ? (f) => setTimeout(() => f(performance.now()), 16) : (f) => requestAnimationFrame(f);
const MANUAL = params.has('manual'), DEBUG = params.has('debug'), NOSAVE = params.has('fresh'), BARE = params.has('bare');
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const now = () => performance.now(), NONE = Object.freeze([]);

function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal'; d.textContent = msg; document.body.appendChild(d); }
async function load(name) {
  try { return await import(`./${name}/index.js`); } catch (err) { console.error(`${TAG} module "${name}" did not load`, err); return null; }
}
const safe = (fn, what) => { try { return fn(); } catch (err) { if ((safe.n = (safe.n || 0) + 1) < 12) console.error(`${TAG} ${what}`, err); return undefined; } };

/* ------------------------------------------------------------------ what is kept in this browser */
function readSave() {
  // films: [{ id, name, text, format, at (ms) }]; current: the id of the one that is open
  const s = { v: 1, films: [], current: null, vol: { music: 0.5, fx: 0.8, voice: 0.8 }, quality: 1, seen: {}, visits: 0 };
  if (NOSAVE) return s;
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (v && typeof v === 'object') {
      if (Array.isArray(v.films)) for (const f of v.films) if (f && typeof f.text === 'string' && f.id) s.films.push({ id: String(f.id), name: String(f.name || 'A film').slice(0, 60), text: f.text.slice(0, 20000), format: FORMATS[f.format] ? f.format : 'upright', at: +f.at || 0 });
      if (s.films.some((f) => f.id === v.current)) s.current = v.current;
      if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1);
      if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2);
      if (v.seen && typeof v.seen === 'object') s.seen = v.seen;
      if (isFinite(v.visits)) s.visits = v.visits | 0;
    }
  } catch { /* private mode, or a save that is not ours */ }
  return s;
}

/* ------------------------------------------------------------------ stand-ins */
const emptyProgram = (text = '') => ({ ok: true, lines: text.split('\n').map((t, n) => ({ n, text: t, kind: 'blank', error: '', fix: [], t0: -1, dur: 0, cues: [] })), cues: [], duration: 1, cast: [], set: 'bathroom', music: 'none', title: '', tooLong: false, isStandIn: true });
const noScript = { compile: emptyProgram, complete: () => ({ from: 0, to: 0, options: [], expects: '' }), describe: (l) => l, starters: [], surprise: () => '', pack: async (t) => encodeURIComponent(t), unpack: async (s) => { try { return decodeURIComponent(s); } catch { return null; } }, words: {}, isStandIn: true };

/** If the stage module is missing: an empty stage with the right fields, so the page and the renderer still run. */
function createFallbackStage() {
  const st = { items: [], itemN: 0, fx: { bands: [], dots: { n: 0, xy: new Float32Array(0) }, parts: [], partN: 0, texts: [] }, figures: [], fluids: [], bubbles: [], cards: [], signs: [], events: [],
    theme: 'bathroom', cam: { x: VIEW.w / 2, y: VIEW.h / 2, zoom: 1 }, W: VIEW.w, H: VIEW.h, time: 0, duration: 1, done: false, line: -1, isStandIn: true };
  st.load = (p) => { st.theme = (p && p.set) || 'bathroom'; st.duration = (p && p.duration) || 1; st.time = 0; st.done = false; st.cards = p && p.title ? [{ how: 'title', text: p.title, al: 1 }] : []; };
  st.step = (dt) => { st.events.length = 0; st.time += dt; st.done = st.time >= st.duration; };
  st.seek = (t) => { st.time = clamp(t, 0, st.duration); st.done = st.time >= st.duration; };
  st.resize = () => { st.W = VIEW.w; st.H = VIEW.h; st.cam.x = VIEW.w / 2; st.cam.y = VIEW.h / 2; };
  return st;
}

/** Outlines on the 2D canvas: enough to judge a stage by before (or without) the real renderer. */
function createDebugRenderer(overlay) {
  const ctx = overlay.getContext('2d');
  const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6);
  const sizeOf = (s) => { const p = s.split('.'); if (p[0] === 'prop' && catalog.PROPS[p[1]]) return [catalog.PROPS[p[1]].w, catalog.PROPS[p[1]].h, 1]; if (p[0] === 'pile') return p[1] === 'huge' ? [380, 420, 1] : [[70, 60], [100, 90], [140, 130]][+p[1] || 0].concat(1); if (s === 'cube') return [60, 60, 0]; if (s === 'shadow') return [160, 40, 0]; return [28, 28, 0]; };
  return {
    isStandIn: true, stats: { ms: 0 }, figures: null,
    setLevel() {}, setStills() {}, setQuality() {}, resize() {}, picture: () => overlay,
    draw(stage) {
      const k = overlay.width / VIEW.w, cam = stage.cam || { x: VIEW.w / 2, y: VIEW.h / 2, zoom: 1 }, z = cam.zoom || 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#3a2d38'; ctx.fillRect(0, 0, overlay.width, overlay.height);
      ctx.setTransform(k * z, 0, 0, k * z, k * (VIEW.w / 2 - cam.x * z), k * (VIEW.h / 2 - cam.y * z));
      ctx.strokeStyle = '#7d6a78'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, catalog.STAGE.floor * VIEW.h); ctx.lineTo(VIEW.w, catalog.STAGE.floor * VIEW.h); ctx.stroke();
      ctx.lineWidth = 2; ctx.font = '600 16px system-ui'; ctx.textAlign = 'center';
      const one = (it) => {
        const s = it.s || '', [w, h, foot] = sizeOf(s), kk = it.k || 1; ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a || 0); ctx.scale((it.fx || 1) * kk * (it.kx || 1), kk * (it.ky || 1));
        ctx.globalAlpha = it.al == null ? 1 : it.al; ctx.fillStyle = it.tint ? hex(it.tint) : s.startsWith('prop') ? '#e9ddc6' : '#f0227a'; ctx.strokeStyle = '#2f212b';
        ctx.fillRect(-w / 2, foot ? -h : -h / 2, w, h); ctx.strokeRect(-w / 2, foot ? -h : -h / 2, w, h); ctx.restore();
      };
      const fluid = (f) => { if (!f || !f.data || !f.cols) return; const cw = f.w / f.cols, ch = f.h / f.rows, c = f.color || [100, 66, 34]; ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; for (let r = 0; r < f.rows; r++) for (let q = 0; q < f.cols; q++) if (f.data[r * f.cols + q] >= 128) ctx.fillRect(f.x + q * cw, f.y + r * ch, cw + 0.5, ch + 0.5); };
      const list = []; for (let i = 0; i < (stage.itemN || 0); i++) list.push(stage.items[i]);
      for (let L = 0; L <= 4; L++) {
        for (const it of list) if (it && (it.layer || 0) === L) one(it);
        for (const f of stage.figures || []) if ((f.layer == null ? 1 : f.layer) === L) { ctx.save(); ctx.translate(f.x, f.y); const h = catalog.STAGE.figure * Math.min(VIEW.w, VIEW.h) * (f.scale || 1), w = h * 0.5; ctx.globalAlpha = f.al == null ? 1 : f.al; ctx.fillStyle = '#d07c84'; ctx.strokeStyle = '#2f212b'; ctx.fillRect(-w / 2, -h, w, h); ctx.strokeRect(-w / 2, -h, w, h); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc((f.face || 1) * w * 0.2, -h * 0.75, 6, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(`${f.id} ${f.pose}`, 0, -h - 8); ctx.restore(); }
        for (const f of stage.fluids || []) if (f && (f.layer == null ? 2 : f.layer) === L) fluid(f);
      }
      const fx = stage.fx || {};
      for (let i = 0; i < (fx.partN || 0); i++) { const p = fx.parts[i]; ctx.globalAlpha = p.al == null ? 1 : p.al; ctx.fillStyle = p.tint ? hex(p.tint) : '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 5 * (p.k || 1), 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      for (const b of stage.bubbles || []) { const t = String(b.text || '').slice(0, b.shown == null ? 999 : b.shown), w = Math.max(60, ctx.measureText(t).width + 30); ctx.globalAlpha = b.al == null ? 1 : b.al; ctx.fillStyle = b.how === 'think' ? '#dfe9f0' : '#f4eee0'; ctx.fillRect(b.x - w / 2, b.y - 46, w, 40); ctx.fillStyle = '#2f212b'; ctx.fillText(t, b.x, b.y - 20); }
      for (const s of stage.signs || []) { ctx.fillStyle = '#2f212b'; ctx.fillText(String(s.text || ''), s.x + s.w / 2, s.y + s.h / 2); }
      ctx.setTransform(k, 0, 0, k, 0, 0); ctx.globalAlpha = 1;
      for (const c of stage.cards || []) { ctx.globalAlpha = c.al == null ? 1 : c.al; ctx.fillStyle = 'rgba(0,0,0,.6)'; const y = c.how === 'title' ? VIEW.h * 0.42 : VIEW.h * 0.9; ctx.fillRect(0, y - 40, VIEW.w, 70); ctx.fillStyle = '#fff'; ctx.font = `800 ${c.how === 'title' ? 44 : 28}px system-ui`; ctx.fillText(String(c.text || ''), VIEW.w / 2, y + 6); }
      ctx.globalAlpha = 1;
    },
  };
}

/* ------------------------------------------------------------------ boot */
async function boot() {
  const sheet = $('sheet'), glCanvas = $('gl'), overlay = $('overlay'), veil = $('veil'), holder = $('stage');
  const save = readSave();
  if (params.has('q')) save.quality = clamp(Number(params.get('q')) | 0, 0, 2);
  save.visits++;

  const app = {
    catalog, params, save, debug: DEBUG, manual: MANUAL,
    script: noScript, stage: null, renderer: null, audio: null, film: null, ui: null, art: null, figures: null, mods: {},
    program: emptyProgram(''), text: '', format: 'upright', playing: false, time: 0, duration: 1, line: -1, clock: 0,
    view: { left: 0, top: 0, width: 0, height: 0, scale: 1, dpr: 1 },       // the frame in CSS px, within the window; scale = CSS px per sheet unit
  };
  window.app = app;
  let saveT = 0;
  app.saveNow = () => { if (NOSAVE) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(app.save)); } catch { /* private mode, or full */ } };
  const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(app.saveNow, 600); };
  window.addEventListener('pagehide', () => { clearTimeout(saveT); app.saveNow(); });

  /* ---- the frame: its shape is the film's format; it sits in the editor's #screen ---- */
  let forced = null;      // [w, h] while a film is being recorded
  const setGLSize = () => {
    const F = FORMATS[app.format], v = app.view; let w, h;
    if (forced) [w, h] = forced;
    else { const q = [0.6, 0.8, 1][save.quality] || 0.8; w = Math.round(clamp(Math.max(v.width * v.dpr, 360) * q, 240, F.px[0])); h = Math.round(w * F.h / F.w); }
    if (glCanvas.width !== w || glCanvas.height !== h) { glCanvas.width = w; glCanvas.height = h; return true; }
    return false;
  };
  function layout() {
    const v = app.view, F = FORMATS[app.format], full = document.fullscreenElement === sheet;
    let slot = $('screen');
    if (slot && sheet.parentNode !== slot && !full) { slot.appendChild(sheet); holder.hidden = true; }
    if (!slot) { slot = holder; holder.hidden = false; holder.style.pointerEvents = 'auto'; if (sheet.parentNode !== holder) holder.appendChild(sheet); }
    const r = full ? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight } : slot.getBoundingClientRect();
    const W = Math.max(1, r.width), H = Math.max(1, r.height), changed = VIEW.w !== F.w || VIEW.h !== F.h;
    VIEW.w = F.w; VIEW.h = F.h;
    const s = Math.min(W / F.w, H / F.h), w = Math.max(1, Math.floor(F.w * s)), h = Math.max(1, Math.floor(F.h * s));
    v.left = Math.floor(r.left + (W - w) / 2); v.top = Math.floor(r.top + (H - h) / 2); v.width = w; v.height = h; v.scale = w / F.w; v.dpr = Math.min(2, window.devicePixelRatio || 1);
    sheet.style.left = Math.floor((W - w) / 2) + 'px'; sheet.style.top = Math.floor((H - h) / 2) + 'px'; sheet.style.width = w + 'px'; sheet.style.height = h + 'px'; sheet.style.setProperty('--u', v.scale + 'px');
    document.documentElement.dataset.format = app.format;
    const sized = setGLSize();
    if (overlay.width !== glCanvas.width || overlay.height !== glCanvas.height) { overlay.width = glCanvas.width; overlay.height = glCanvas.height; }
    if (changed && app.stage && app.stage.resize) safe(() => app.stage.resize(), 'stage.resize');
    if ((changed || sized) && app.renderer && app.renderer.resize) safe(() => app.renderer.resize(), 'renderer.resize');
    if (MANUAL || !app.playing) draw(0);
  }
  let laying = false;
  const relayout = () => { if (laying) return; laying = true; try { layout(); if (app.ui && app.ui.resize) safe(() => app.ui.resize(), 'ui.resize'); } finally { laying = false; } };
  window.addEventListener('resize', relayout);
  document.addEventListener('fullscreenchange', relayout);
  /** A film is being recorded: the canvas takes exactly this size. With no arguments: back to what fits the screen. */
  app.setCanvasSize = (w, h) => { forced = w && h ? [Math.round(w), Math.round(h)] : null; if (app.figures && app.figures.setFilm) safe(() => app.figures.setFilm(!!forced), 'figures.setFilm'); layout(); };      // while recording the figures may take more time a frame
  app.fullscreen = (on = document.fullscreenElement !== sheet) => { try { return on ? sheet.requestFullscreen() : document.exitFullscreen(); } catch { return null; } };

  /* loading line */
  const veilLine = $('veilline'), veilBar = $('veilbar');
  const progress = (f, label) => { if (veilBar) veilBar.style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; if (label && veilLine) veilLine.textContent = label; if (app.ui && app.ui.progress) safe(() => app.ui.progress(f, label), 'ui.progress'); };

  /* ---- modules ---- */
  const names = ['script', 'stage', 'art', 'figure', 'render', 'audio', 'film', 'ui'];
  const mods = await Promise.all(names.map((n) => (n === 'ui' && BARE ? null : load(n))));
  names.forEach((n, i) => { app.mods[n] = mods[i]; });
  const M = app.mods;

  if (M.script && M.script.createScript) app.script = safe(() => M.script.createScript(), 'createScript') || noScript;
  const ui = (fn, ...a) => (app.ui && app.ui[fn] ? safe(() => app.ui[fn](...a), 'ui.' + fn) : undefined);

  layout();
  progress(0.02, 'Rolling out the clay');
  const noArt = { atlas: null, frames: {}, icons: {}, backdrop: async () => ({ layers: [], sky: null }), missing: true };
  app.art = noArt;
  if (M.art && M.art.bakeArt) { try { app.art = (await M.art.bakeArt({ progress: (f, l) => progress(0.05 + 0.8 * f, l) })) || noArt; } catch (err) { console.error(`${TAG} the art did not bake`, err); } }
  progress(0.88, 'Waking the friends');

  if (params.get('render') !== 'debug' && M.render && M.render.createRenderer) {
    try { app.renderer = M.render.createRenderer(glCanvas, { art: app.art, quality: save.quality, figures: (gl) => (M.figure && M.figure.createFigures ? safe(() => M.figure.createFigures(gl), 'createFigures') || null : null) }); } catch (err) { console.error(`${TAG} the renderer did not start`, err); }
  }
  if (!app.renderer) app.renderer = createDebugRenderer(overlay);
  app.figures = app.renderer.figures || null;
  if (app.figures && app.figures.stills && app.renderer.setStills) { try { app.stills = await app.figures.stills(); app.renderer.setStills(app.stills); } catch (err) { console.error(`${TAG} no stills`, err); } }
  progress(0.95, 'Tuning the band');

  const noAudio = { unlock() {}, handle() {}, music() {}, setVolume() {}, stream: () => null, names: [], volumes: {}, stats: {}, isStandIn: true };
  app.audio = (!params.has('mute') && M.audio && M.audio.createAudio && safe(() => M.audio.createAudio(), 'createAudio')) || noAudio;
  for (const bus in save.vol) safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume');
  const named = await import('./audio/named.js').catch(() => ({}));      // the names stand even when the sound is off (?mute), so a script reads the same
  const soundNames = Array.isArray(app.audio.names) && app.audio.names.length ? app.audio.names : named.NAMES;
  if (app.script.setSounds && Array.isArray(soundNames)) safe(() => app.script.setSounds(soundNames, named.ALSO), 'script.setSounds');      // what `sound: <name>` may ask for
  app.setVolume = (bus, v) => { save.vol[bus] = clamp(v, 0, 1); safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume'); saveSoon(); };
  app.setQuality = (q) => { save.quality = clamp(q | 0, 0, 2); layout(); safe(() => app.renderer.setQuality(save.quality), 'renderer.setQuality'); saveSoon(); };
  const wake = () => safe(() => app.audio.unlock(), 'audio.unlock');
  for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, wake, true);

  const point = (fig, name) => (app.figures && app.figures.point ? safe(() => app.figures.point(fig, name), 'figures.point') || null : null);
  app.stage = (M.stage && M.stage.createStage && safe(() => M.stage.createStage({ point }), 'createStage')) || createFallbackStage();

  /* ---- the script and the film it makes ---- */
  let setOf = '', levelGen = 0, tune = 'none', levelP = Promise.resolve();
  const music = (t) => { if (t === tune) return; tune = t; safe(() => app.audio.music(t), 'audio.music'); };
  async function setLevel() {       // the set changed (or the frame's shape): a new backdrop for the renderer
    const theme = catalog.THEMES[app.program.set] ? app.program.set : 'bathroom', key = theme + ':' + app.format;
    if (key === setOf) return; setOf = key;      // (the count goes up only for a real change: typing on while a set bakes must not throw its picture away)
    const my = ++levelGen;
    let backdrop = null; try { backdrop = await app.art.backdrop(theme, app.format); } catch (err) { console.error(`${TAG} no backdrop`, err); }
    if (my !== levelGen) return;
    safe(() => app.renderer.setLevel(app.stage, backdrop), 'renderer.setLevel'); if (MANUAL || !app.playing) draw(0);
  }
  /** The film's time jumped (a seek, another script): the figures must take their new poses at once, not blend from the old ones. */
  const snap = () => { if (app.figures && app.figures.snap) safe(() => app.figures.snap(), 'figures.snap'); };
  const sync = () => { const s = app.stage; app.time = s.time || 0; app.duration = s.duration || app.program.duration || 1; app.line = s.line == null ? -1 : s.line; };
  const film = () => save.films.find((f) => f.id === save.current) || null;
  /** The text changed (typing, a starter, another film). Compiles, hands the program to the stage, and stays at the same moment. */
  app.setText = (text, { keep = true } = {}) => {
    text = String(text == null ? '' : text); app.text = text;
    app.program = safe(() => app.script.compile(text), 'script.compile') || emptyProgram(text);
    const at = keep ? app.time : 0;
    safe(() => app.stage.load(app.program), 'stage.load');
    if (at > 0) safe(() => app.stage.seek(Math.min(at, app.program.duration || at)), 'stage.seek');
    if (!keep) snap();
    sync(); levelP = setLevel();
    if (app.audio.prepare) safe(() => app.audio.prepare(app.program), 'audio.prepare');      // renders the tune ahead, so it comes in on time
    const f = film(); if (f && f.text !== text) { f.text = text; f.at = Date.now(); saveSoon(); }
    if (app.playing) music(app.program.music || 'none');
    if (MANUAL || !app.playing) draw(0);
    return app.program;
  };
  app.setFormat = (id) => { if (!FORMATS[id] || id === app.format) return; app.format = id; const f = film(); if (f) { f.format = id; saveSoon(); } relayout(); levelP = setLevel(); };
  /** Resolves when the set on screen is the script's (a new room takes up to half a second to bake). Await it before recording. */
  app.settled = () => levelP.catch(() => {});
  app.play = (from) => {
    if (from != null || app.stage.done) { safe(() => app.stage.seek(clamp(from || 0, 0, app.duration)), 'stage.seek'); snap(); }
    app.playing = true; sync(); music(app.program.music || 'none'); ui('handle', [{ type: 'play' }]);
  };
  app.pause = () => { if (!app.playing) return; app.playing = false; music('none'); ui('handle', [{ type: 'pause' }]); };
  app.stop = () => { app.playing = false; music('none'); safe(() => app.stage.seek(0), 'stage.seek'); snap(); sync(); draw(0); ui('handle', [{ type: 'stop' }]); };
  app.seek = (t) => { safe(() => app.stage.seek(clamp(+t || 0, 0, app.duration)), 'stage.seek'); snap(); sync(); if (MANUAL || !app.playing) draw(0); };
  /** Where a line starts, in seconds (for "play from this line"); -1 if it does not play. */
  app.timeOfLine = (n) => { const l = app.program.lines && app.program.lines[n]; return l && l.t0 >= 0 ? l.t0 : -1; };

  /* films kept here */
  const newId = () => 'f' + Date.now().toString(36) + ((Math.random() * 1e6) | 0).toString(36);
  app.newFilm = (name, text = '', format = app.format) => { const f = { id: newId(), name: String(name || 'A film').slice(0, 60), text, format, at: Date.now() }; save.films.unshift(f); app.openFilm(f.id); return f; };
  app.openFilm = (id) => { const f = save.films.find((q) => q.id === id); if (!f) return null; app.pause(); save.current = f.id; if (FORMATS[f.format] && f.format !== app.format) { app.format = f.format; relayout(); } app.setText(f.text, { keep: false }); saveSoon(); ui('handle', [{ type: 'film', id: f.id }]); return f; };
  app.deleteFilm = (id) => { const i = save.films.findIndex((q) => q.id === id); if (i < 0) return null; const [f] = save.films.splice(i, 1); if (save.current === id) { save.current = null; if (save.films[0]) app.openFilm(save.films[0].id); } saveSoon(); return f; };
  /** Put back a film that deleteFilm returned (an undo). */
  app.restoreFilm = (f, open = true) => { if (!f || !f.id || save.films.some((q) => q.id === f.id)) return null; save.films.unshift(f); saveSoon(); if (open) app.openFilm(f.id); return f; };
  app.link = async () => { const packed = await app.script.pack(app.text); return `${window.IN_APP ? 'https://poopfriends.com' : location.origin}${location.pathname}#s=${packed}&f=${app.format}`; };
  app.picture = async () => {
    draw(0);
    const p = app.renderer.picture ? await app.renderer.picture() : glCanvas;
    if (p instanceof Blob) return p;
    return new Promise((ok) => (p && p.toBlob ? p : glCanvas).toBlob(ok, 'image/png'));
  };

  /* ---- one tick of the film, and one picture ---- */
  function logic() {
    const s = app.stage; if (!s) return;
    safe(() => s.step(STEP), 'stage.step');
    const evs = s.events || NONE;
    safe(() => app.audio.handle(evs, s), 'audio.handle');
    if (evs.length) ui('handle', evs, s);
    sync();
    if (s.done && app.playing) { app.playing = false; music('none'); ui('handle', [{ type: 'end' }]); }
  }
  let drawMs = 0;
  function draw(dt) {
    const s = app.stage; if (!s || !app.renderer) return; const t0 = now();
    safe(() => app.renderer.draw(s, app.clock, dt), 'renderer.draw');
    ui('update', dt);
    drawMs += (now() - t0 - drawMs) * 0.1;
  }

  let acc = 0, last = 0, fpsT = 0, fpsN = 0, stat = null;
  if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  function frame(t) {
    nextFrame(frame);
    const dt = Math.min(0.17, (t - last) / 1000 || 0); last = t; app.clock += dt;
    if (app.playing) { acc += dt; let n = 0; while (acc >= STEP && n < 10) { logic(); acc -= STEP; n++; } if (acc > STEP) acc = 0; } else acc = 0;
    draw(dt);
    if (stat) { fpsN++; fpsT += dt; if (fpsT > 0.5) { const s = app.stage; stat.textContent = `${Math.round(fpsN / fpsT)} fps  draw ${drawMs.toFixed(1)} ms  ${glCanvas.width}x${glCanvas.height}  t ${app.time.toFixed(2)} / ${app.duration.toFixed(2)}  items ${s.itemN} figures ${(s.figures || []).length}`; fpsN = fpsT = 0; } }
  }
  /** Tests: advance the film n steps whether it is "playing" or not, then draw. */
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { app.clock += STEP; logic(); } draw(STEP * n); return +app.time.toFixed(3); };
  app.bench = (n = 120) => { let a = 0, b = 0, worst = 0; for (let i = 0; i < n; i++) { const t0 = now(); app.clock += STEP; logic(); const t1 = now(); draw(STEP); if (app.renderer.gl) app.renderer.gl.finish(); const t2 = now(); a += t1 - t0; b += t2 - t1; worst = Math.max(worst, t2 - t1); } return { frames: n, simMs: +(a / n).toFixed(3), drawMs: +(b / n).toFixed(3), worstDrawMs: +worst.toFixed(1) }; };

  if (M.film && M.film.createFilm) app.film = safe(() => M.film.createFilm(app), 'createFilm') || null;

  /* ---- the editor ---- */
  if (M.ui && M.ui.createUI) app.ui = safe(() => M.ui.createUI(app), 'createUI') || null;
  relayout();
  if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(relayout); const sc = $('screen'); if (sc) ro.observe(sc); }
  if (!app.ui) {      // the frame alone: space plays and pauses, a tap too
    window.addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); app.playing ? app.pause() : app.play(); } });
    sheet.addEventListener('pointerup', () => (app.playing ? app.pause() : app.play()));
  }
  glCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden && app.playing && !MANUAL && !(app.film && app.film.busy)) app.pause(); });

  /* ---- what to open: a script in the address, the film that was open, or (a first visit) a starter, already playing ---- */
  const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  const fmt = params.get('f') || hash.get('f'); if (FORMATS[fmt]) app.format = fmt;
  let opened = false, first = false;
  if (hash.get('s')) {
    const text = await app.script.unpack(hash.get('s')).catch(() => null);
    if (typeof text === 'string' && text.trim()) { const same = save.films.find((f) => f.text === text); if (same) app.openFilm(same.id); else app.newFilm('From a link', text, app.format); opened = true; }
  }
  const starters = app.script.starters || [];
  if (!opened && params.has('starter')) { const st = starters.find((s) => s.id === params.get('starter')) || starters[0]; if (st) { app.newFilm(st.name, st.text, app.format); opened = true; } }
  if (!opened && film()) { app.openFilm(save.current); opened = true; }
  if (!opened) { const st = starters[0]; app.newFilm(st ? st.name : 'My first film', st ? st.text : '', app.format); first = true; }
  relayout();
  await app.settled();
  if (params.has('t')) app.seek(Number(params.get('t')) || 0);
  progress(1, 'Ready');
  veil.classList.add('gone'); setTimeout(() => { veil.hidden = true; }, 600);      // its fade does not run in a hidden tab: make sure it is gone
  ui('show', 'edit', { first });
  if (params.has('play') || (first && !MANUAL)) app.play(params.has('t') ? undefined : 0);
  draw(0);
  if (!MANUAL) nextFrame(frame);
}

boot().catch((err) => { console.error(err); fatal('The studio could not start. ' + (err && err.message ? err.message : '')); });
