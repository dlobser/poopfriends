// Poop Quest: boot, the save, the app object and the frame loop (CONTRACT.md section 10). Every module is `js/<name>/index.js`.
// A module that is missing or throws is replaced by a stand-in, so the rest still runs.
//   ?manual        no animation loop: app.step(n) advances n sixtieths of a second, and the clock with them (tests; a hidden tab gets no animation frames)
//   ?timer         frames from a timer instead of the screen (tests in a covered window)
//   ?start         straight into the game (the save if there is one)      &area=pond   start there
//   ?fresh         ignore the save and save nothing        ?mute   no sound        ?q=0|1|2   picture quality
//   ?render=debug  outlines on the 2D canvas instead of the real renderer (also what you get if it fails)
//   ?debug         a stats line in the corner (and the UI shows a button for the ~ menu)
//
// HEAT (the owner, 2026-12-29, about another game: "my phone got hotter than i wanted to"). The frame loop does no more than it has to:
//   - it only runs while the game is being played;
//   - paused: one last picture, then no frames at all until play goes on. The menus draw nothing;
//   - it draws at most 60 times a second, also on a 120 Hz screen (the game itself has always gone in sixtieths of a second);
//   - whatever changes a picture that is standing still draws it once itself: still().
import * as catalog from './core/catalog.js';
import { writeSaveString } from './core/savestring.js';

const VIEW = catalog.VIEW, STEP = 1 / 60, SAVE_KEY = 'pooquest.save', ASIDE_KEY = 'pooquest.aside', TAG = '[pooquest]', NAME = 'Poop Quest', SAVE_EVERY = 10;
const params = new URLSearchParams(location.search);
const nextFrame = params.has('timer') ? (f) => setTimeout(() => f(performance.now()), 16) : (f) => requestAnimationFrame(f);
const MANUAL = params.has('manual'), DEBUG = params.has('debug'), NOSAVE = params.has('fresh');
const FRAME_MS = 1000 / 60;      // a picture every sixtieth of a second at most
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const now = () => performance.now(), NONE = Object.freeze([]);

function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal'; d.textContent = msg; document.body.appendChild(d); }
async function load(name) {
  try { return await import(`./${name}/index.js`); } catch (err) { console.error(`${TAG} module "${name}" did not load`, err); return null; }
}
const safe = (fn, what) => { try { return fn(); } catch (err) { if ((safe.n = (safe.n || 0) + 1) < 12) console.error(`${TAG} ${what}`, err); return undefined; } };

/* ------------------------------------------------------------------ saved progress */
/** A save out of anything. game: the game's own snapshot (CONTRACT.md 3), or null. seen: hints already shown. */
function cleanSave(v) {
  const s = { v: 1, vol: { music: 0.7, fx: 0.8 }, quality: 1, seen: {}, game: null };
  if (v && typeof v === 'object') {
    if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1);
    if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2);
    if (v.seen && typeof v.seen === 'object') s.seen = v.seen;
    if (v.game && typeof v.game === 'object') s.game = v.game;
  }
  return s;
}
const stored = (key) => { if (NOSAVE) return null; try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; /* private mode, or a save that is not ours */ } };
/** copies: { at: when this player last took a copy of the save, told: the reminder was shown }. It belongs to this browser, so it is not in the string. */
function readSave() { const v = stored(SAVE_KEY), s = cleanSave(v), c = (v && v.copies) || {}; s.copies = { at: +c.at || 0, told: !!c.told }; return s; }

/* ------------------------------------------------------------------ stand-ins */
const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6);
/** If the stage module is missing: the game as plain sprites, the camera on you, so the rules can still be played and judged. */
function createFallbackStage({ game }) {
  const items = [], st = { game, items, itemN: 0, figures: [], fx: { parts: [], partN: 0, bands: [], texts: [] }, paint: { stamps: [], stampN: 0, reset: true }, shake: { x: 0, y: 0 },
    cam: { x: 0, y: 0, zoom: 1 }, arena: game.arena, room: game.area, state: { busy: false, scene: 'play' }, layout: { player: { x: 0, y: 0 }, labels: [], off: [] }, events: [], isStandIn: true };
  const put = (s, x, y, layer, k, tint) => { const it = items[st.itemN] || (items[st.itemN] = {}); st.itemN++; it.s = s; it.fig = undefined; it.x = x; it.y = y; it.a = 0; it.k = k || 1; it.kx = it.ky = 1; it.fx = 1; it.al = 1; it.tint = tint || 0; it.glow = 0; it.layer = layer; return it; };
  st.toSheet = (x, y) => [(x - st.cam.x) * st.cam.zoom + VIEW.w / 2, (y - st.cam.y) * st.cam.zoom + VIEW.h / 2];
  st.toFloor = (sx, sy) => [(sx - VIEW.w / 2) / st.cam.zoom + st.cam.x, (sy - VIEW.h / 2) / st.cam.zoom + st.cam.y];
  st.resize = () => {}; st.setInset = () => {};
  st.step = () => {
    st.itemN = 0; st.events.length = 0; st.figures.length = 0; st.arena = game.arena;
    if (st.room !== game.area) { st.room = game.area; st.paint.reset = true; st.paint.stampN = 0; }
    const m = game.mess; if (m) for (let i = 0; i < (m.stampN || 0); i++) st.paint.stamps[st.paint.stampN++] = { ...m.stamps[i] };
    const p = game.player || { x: 0, y: 0 }, A = game.arena || { w: 2400, h: 1500 };
    st.cam.x = clamp(p.x, Math.min(VIEW.w / 2, A.w / 2), Math.max(A.w - VIEW.w / 2, A.w / 2)); st.cam.y = clamp(p.y, Math.min(VIEW.h / 2 - 200, A.h / 2), Math.max(A.h - VIEW.h / 2, A.h / 2));
    for (const w of game.water || NONE) { const it = put('water', w[0], w[1], 0); it.kx = w[2] / 200; it.ky = w[3] / 120; }
    for (const w of game.islands || NONE) { const it = put('island', w[0], w[1], 0); it.kx = w[2] / 200; it.ky = w[3] / 120; }
    for (const z of game.zones || NONE) put(z.kind === 'mark' ? 'zone.mark' : 'zone.pat', z.x, z.y, 0, z.r / (z.kind === 'mark' ? 60 : 110), z.color);
    for (const t of game.things || NONE) put(t.s, t.x, t.y, catalog.THINGS[t.kind] && catalog.THINGS[t.kind].flat ? 0 : 1);
    for (const d of game.drops || NONE) put('drop.' + d.kind, d.x, d.y - (d.z || 0), 1);
    for (const a of game.animals || NONE) { const it = put('a.' + a.kind + (a.state === 'dazed' ? '.z' : a.state === 'wind' || a.state === 'act' || a.state === 'flee' ? '.b' : ''), a.x, a.y, 1); it.fx = a.face || 1; it.glow = a.hitT < 0.08 ? 1 : 0; }
    const fig = (id, x, y, pose, face, turn, extra) => { st.figures.push({ id, x, y, face: face || 1, turn: turn || 0, pose, poseT: game.time, scale: catalog.PLAYER.tall / 150, player: 0, ...extra }); const it = put('fig', x, y, 1); it.fig = st.figures.length - 1; };
    fig(p.suit && catalog.SUITS[p.suit] ? catalog.SUITS[p.suit].figure : catalog.HERO.figure, p.x, p.y - (p.z || 0), p.out > 0 ? 'down' : p.moving ? 'waddle' : 'idle', p.face, p.dirY, { fat: p.fat || 0 });
    for (const f of game.friends || NONE) if (f.state !== 'gone') fig(f.figure, f.x, f.y, f.state === 'found' ? 'cheer' : 'idle', 1, 1);
    st.items.length = Math.max(st.items.length, st.itemN);
    for (let i = 0, n = st.itemN; i < n; i++) for (let j = i + 1; j < n; j++) if (items[j].layer === items[i].layer && items[j].y < items[i].y) { const t = items[i]; items[i] = items[j]; items[j] = t; }      // few things: a plain sort by y
    for (const s of game.shots || NONE) { const it = put(s.sprite || 'shot.blob', s.x, s.y - (s.z || 0), 2, 1, s.color); it.a = s.a || 0; }
    const q = st.toSheet(p.x, p.y - 120); st.layout.player.x = q[0]; st.layout.player.y = q[1];
    st.layout.labels = (game.exits || NONE).map((e) => { const c = st.toSheet(e.x + e.w / 2, e.y + e.h / 2); return { x: c[0], y: c[1], text: e.name || e.to, kind: 'exit' }; });
  };
  return st;
}

function createDebugRenderer() {
  let painted = [];
  return {
    isStandIn: true, stats: { ms: 0 }, figures: null,
    setRoom() { painted = []; }, repaint() {}, setQuality() {}, resize() {},
    draw(stage, ctx) {
      const c = stage.cam || { x: 0, y: 0, zoom: 1 }, A = stage.arena || { w: 2400, h: 1500 }, P = stage.paint;
      if (P) { if (P.reset) { painted = []; P.reset = false; } for (let i = 0; i < P.stampN; i++) painted.push({ ...P.stamps[i] }); P.stampN = 0; if (painted.length > 3000) painted.splice(0, 1000); }
      ctx.save(); ctx.fillStyle = '#1c2a1c'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      ctx.translate(VIEW.w / 2, VIEW.h / 2); ctx.scale(c.zoom, c.zoom); ctx.translate(-c.x, -c.y);
      ctx.fillStyle = '#b9cf9a'; ctx.fillRect(0, 0, A.w, A.h);
      for (const s of painted) { ctx.fillStyle = hex(s.color || 0x683e22); ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.lineWidth = 2; ctx.font = '600 13px system-ui'; ctx.textAlign = 'center';
      const COL = { a: '#e9ddc6', prop: '#8d7a86', drop: '#f6c434', shot: '#8a5a2c', zone: 'rgba(120,70,30,.45)', water: '#5aa7c7', island: '#9bbf7c', mat: '#c9a06a' };
      for (let L = 0; L <= 3; L++) for (let i = 0; i < (stage.itemN || 0); i++) {
        const it = stage.items[i]; if (!it || (it.layer || 0) !== L) continue;
        if (it.s === 'fig') { const f = (stage.figures || [])[it.fig]; if (!f) continue; const h = 150 * (f.scale || 0.6), w = 36 * (1 + 0.4 * (f.fat || 0)); ctx.fillStyle = f.id === 'kengo' ? '#289a9c' : '#f0227a'; ctx.fillRect(f.x - w / 2, f.y - h, w, h); ctx.fillStyle = '#fff'; ctx.fillText(`${f.id} ${f.pose}`, f.x, f.y - h - 4); continue; }
        const kind = (it.s || '').split('.')[0], sz = catalog.SIZES[it.s], flat = !sz, [w, h] = sz || (kind === 'water' || kind === 'island' ? [400, 240] : kind === 'zone' ? [220, 220] : kind === 'mat' ? [200, 70] : [26, 26]), k = it.k || 1;
        ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a || 0); ctx.scale(k * (it.kx || 1), k * (it.ky || 1)); ctx.globalAlpha = it.al == null ? 1 : it.al;
        ctx.fillStyle = it.glow > 0.5 ? '#fff' : it.tint ? hex(it.tint) : COL[kind] || '#ff66cc'; ctx.strokeStyle = '#2f212b';
        if (flat) { ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, 7); ctx.fill(); } else { ctx.fillRect(-w / 2, -h, w, h); ctx.strokeRect(-w / 2, -h, w, h); ctx.fillStyle = '#2f212b'; ctx.fillText(it.s, 0, -h / 2); }
        ctx.restore();
      }
      ctx.globalAlpha = 1; ctx.restore();
    },
  };
}

/* ------------------------------------------------------------------ boot */
async function boot() {
  const sheet = $('sheet'), glCanvas = $('gl'), overlay = $('overlay'), veil = $('veil');
  const octx = overlay.getContext('2d');
  const save = readSave();
  if (params.has('q')) save.quality = clamp(Number(params.get('q')) | 0, 0, 2);

  const app = {
    catalog, params, save, debug: DEBUG, manual: MANUAL,
    game: null, stage: null, renderer: null, audio: null, ui: null, art: null, figures: null, mods: {},
    screen: 'loading', paused: false, time: 0,
    view: { left: 0, top: 0, width: 0, height: 0, scale: 1, dpr: 1, upright: false },     // the sheet in CSS px; scale = CSS px per sheet unit
  };
  window.app = app;
  let manualMs = 0; const T0 = Date.now();
  app.clock = () => (MANUAL ? T0 + manualMs : Date.now());      // the wall clock the kitchen bakes by
  const writeSave = () => { if (NOSAVE) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); app.keeps = true; } catch { app.keeps = false; /* private mode, or full */ } };
  /** the game's snapshot into the save, and the save to disk */
  let alive = false, last = 0, due = 0, drawnAt = 0;      // the frame loop (below): is it running, and when it last drew
  app.saveNow = () => { if (app.game && app.game.snapshot) { const s = safe(() => app.game.snapshot(), 'game.snapshot'); if (s) save.game = s; } writeSave(); };

  const setGLSize = () => { const k = [0.6, 0.8, 1][save.quality] || 0.8, pw = Math.round(VIEW.w * k), ph = Math.round(VIEW.h * k); if (glCanvas.width !== pw || glCanvas.height !== ph) { glCanvas.width = pw; glCanvas.height = ph; } };
  setGLSize();
  function layout() {
    // The sheet takes the window's shape: 1600 x 900 lying down (fitted, with bars if the window is another shape), 900 wide and as tall as the window when it stands upright
    const W0 = window.innerWidth, H0 = window.innerHeight, v = app.view, e = getComputedStyle($('safe'));
    const ins = [e.paddingTop, e.paddingRight, e.paddingBottom, e.paddingLeft].map((q) => parseFloat(q) || 0);
    const X0 = ins[3], Y0 = ins[0], W = Math.max(1, W0 - ins[1] - ins[3]), H = Math.max(1, H0 - ins[0] - ins[2]);
    const upright = H > W * 1.15, vw = upright ? 900 : 1600, vh = upright ? clamp(Math.round(900 * H / W), 1035, 2000) : 900, changed = VIEW.w !== vw || VIEW.h !== vh;
    VIEW.w = vw; VIEW.h = vh; v.upright = upright; document.documentElement.classList.toggle('is-upright', upright);
    const s = Math.min(W / vw, H / vh), w = Math.floor(vw * s), h = Math.floor(vh * s);
    v.left = Math.floor(X0 + (W - w) / 2); v.top = Math.floor(Y0 + (H - h) / 2); v.width = w; v.height = h; v.scale = w / vw; v.dpr = Math.min(2, window.devicePixelRatio || 1);
    sheet.style.left = v.left + 'px'; sheet.style.top = v.top + 'px'; sheet.style.width = w + 'px'; sheet.style.height = h + 'px'; sheet.style.setProperty('--u', v.scale + 'px');
    const ow = Math.max(1, Math.round(w * v.dpr)), oh = Math.max(1, Math.round(h * v.dpr)); if (overlay.width !== ow || overlay.height !== oh) { overlay.width = ow; overlay.height = oh; }
    if (changed) { setGLSize(); if (app.renderer && app.renderer.resize) safe(() => app.renderer.resize(), 'renderer.resize'); if (app.stage && app.stage.resize) safe(() => app.stage.resize(), 'stage.resize'); }
    if (app.ui && app.ui.resize) safe(() => app.ui.resize(), 'ui.resize');
    if (app.stage) still();
  }
  window.addEventListener('resize', layout); layout();
  app.toSheet = (e) => [(e.clientX - app.view.left) / app.view.scale, (e.clientY - app.view.top) / app.view.scale];

  /* loading line */
  const veilLine = $('veilline'), veilBar = $('veilbar');
  const progress = (f, label) => { if (veilBar) veilBar.style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; if (label && veilLine) veilLine.textContent = label; if (app.ui && app.ui.progress) safe(() => app.ui.progress(f, label), 'ui.progress'); };

  /* ---- modules ---- */
  const [gameM, stageM, artM, figureM, renderM, audioM, uiM] = await Promise.all(['game', 'stage', 'art', 'figure', 'render', 'audio', 'ui'].map(load));
  Object.assign(app.mods, { game: gameM, stage: stageM, art: artM, figure: figureM, render: renderM, audio: audioM, ui: uiM });

  if (uiM && uiM.createUI) app.ui = safe(() => uiM.createUI(app), 'createUI') || null;
  const ui = (fn, ...a) => (app.ui && app.ui[fn] ? safe(() => app.ui[fn](...a), 'ui.' + fn) : undefined);
  if (app.ui) ui('show', 'loading');
  progress(0.02, 'Rolling out the clay');

  const noArt = { atlas: null, frames: {}, icons: {}, floor: async () => null, missing: true };
  app.art = noArt;
  if (artM && artM.bakeArt) { try { app.art = (await artM.bakeArt({ progress: (f, l) => progress(0.05 + 0.8 * f, l) })) || noArt; } catch (err) { console.error(`${TAG} the art did not bake`, err); } }
  progress(0.84, 'Laying the ground');
  const grounds = {};      // every area's ground, baked now (a few tenths of a second each, less from the cupboard), so walking through an exit never shows the old ground
  if (app.art.floor) await Promise.all([...new Set(catalog.AREA_IDS.map((a) => catalog.AREAS[a].floor || a))].map(async (id) => { try { grounds[id] = await app.art.floor(id); } catch (err) { console.error(`${TAG} no ground for ${id}`, err); } }));
  progress(0.88, 'Waking the friends');

  if (params.get('render') !== 'debug' && renderM && renderM.createRenderer) {
    try { app.renderer = renderM.createRenderer(glCanvas, { art: app.art, quality: save.quality, figures: (gl) => (figureM && figureM.createFigures ? safe(() => figureM.createFigures(gl), 'createFigures') || null : null) }); } catch (err) { console.error(`${TAG} the renderer did not start`, err); }
  }
  if (!app.renderer) app.renderer = createDebugRenderer();
  app.figures = app.renderer.figures || null;
  progress(0.96, 'Preheating the oven');

  const noAudio = { unlock() {}, handle() {}, music() {}, setVolume() {}, play() {}, volumes: {}, stats: {}, isStandIn: true };
  app.audio = (!params.has('mute') && audioM && audioM.createAudio && safe(() => audioM.createAudio(), 'createAudio')) || noAudio;
  for (const bus of ['music', 'fx']) safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume');
  app.setVolume = (bus, v) => { save.vol[bus] = clamp(v, 0, 1); safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume'); writeSave(); };
  app.setQuality = (q) => { save.quality = clamp(q | 0, 0, 2); setGLSize(); safe(() => app.renderer.setQuality(save.quality), 'renderer.setQuality'); writeSave(); still(); };
  const wake = () => safe(() => app.audio.unlock(), 'audio.unlock');
  for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, wake, true);

  const unveil = () => { veil.classList.add('gone'); setTimeout(() => { if (veil.classList.contains('gone')) veil.hidden = true; }, 600); };      // its fade does not run in a hidden tab: make sure it is gone
  /* ---- the game ---- */
  let gen = 0, musicOf = '', roomGen = 0, saveT = 0;
  const music = (scene, extra) => { const k = scene + ':' + (extra || ''); if (k === musicOf) return; musicOf = k; safe(() => app.audio.music(scene, extra), 'audio.music'); };
  const point = (fig, name) => (app.figures && app.figures.point ? safe(() => app.figures.point(fig, name), 'figures.point') || null : null);

  /** A new area: its ground to the renderer (which wipes the painted ground clean). Every ground was baked while loading (`grounds`), so the new one is there in the same frame. */
  async function setRoom(area) {
    const my = ++roomGen, stage = app.stage, A = catalog.AREAS[area], id = (A && A.floor) || area; let floor = grounds[id] || null;
    if (!floor) { try { floor = app.art.floor ? await app.art.floor(id) : null; } catch (err) { console.error(`${TAG} no ground for ${area}`, err); } if (my !== roomGen || stage !== app.stage) return; grounds[id] = floor; }
    app.floor = floor;
    safe(() => app.renderer.setRoom(stage, floor), 'renderer.setRoom');
    still();
  }

  /** start a game: from a snapshot, or new */
  function start(snap) {
    if (!gameM || !gameM.createGame) { fatal('The game itself did not load. Reload to try again.'); return null; }
    let game, stage; gen++;
    try { game = gameM.createGame({ save: snap || null, now: app.clock() }); } catch (err) { console.error(`${TAG} the game did not start`, err); if (snap) { try { game = gameM.createGame({ save: null, now: app.clock() }); } catch { /* below */ } } if (!game) { fatal('The game would not start. Reload to try again.'); return null; } }
    if (params.has('area') && catalog.AREAS[params.get('area')] && game.debug && game.debug.goto) safe(() => game.debug.goto(params.get('area')), 'debug.goto');
    if (stageM && stageM.createStage) stage = safe(() => stageM.createStage({ game, point }), 'createStage');
    if (!stage) stage = createFallbackStage({ game });
    app.game = game; app.stage = stage; app.paused = false; saveT = 0;
    app.screen = 'play'; ui('show', 'play');
    setRoom(game.area); music('area', game.area);
    app.saveNow(); unveil();
    still(); kick();
    return game;
  }
  app.hasSave = () => !!save.game;
  app.newGame = () => { save.game = null; save.seen = {}; return start(null); };
  app.carryOn = () => (save.game ? start(save.game) : null);
  app.menu = (screen = 'title') => { app.saveNow(); gen++; roomGen++; app.game = null; app.stage = null; app.paused = false; app.screen = screen; ui('show', screen); music('title'); if (!app.ui) { veil.hidden = false; veil.classList.remove('gone'); } still(); };
  app.pause = (on = !app.paused) => { if (!app.game || (app.screen !== 'play' && app.screen !== 'pause')) return; app.paused = !!on; app.screen = on ? 'pause' : 'play'; if (on) app.saveNow(); ui('show', on ? 'pause' : 'play'); kick(); };
  /** throw the save away and go back to the title (the ~ menu asks first) */
  app.reset = () => { gen++; roomGen++; app.game = null; app.stage = null; app.paused = false; save.game = null; save.seen = {}; writeSave(); app.screen = 'title'; ui('show', 'title'); music('title'); if (!app.ui) start(null); still(); };
  /* ---- the save as a string, and the one kept aside (CONTRACT.md section 15; the screen is js/ui/save.js) ---- */
  const wasAside = stored(ASIDE_KEY); let aside = wasAside && wasAside.save && wasAside.save.game ? { at: +wasAside.at || 0, save: cleanSave(wasAside.save) } : null;
  const whole = () => JSON.parse(JSON.stringify({ ...save, copies: undefined }));
  app.keeps = app.keeps !== false;      // false: this browser refuses to store anything
  app.aside = () => aside;
  app.saveString = () => { if (app.game) app.saveNow(); return writeSaveString(whole(), app.clock()); };
  app.markCopied = () => { save.copies.at = app.clock(); writeSave(); };
  /** Does the game start from it? -> '' or why not. (start() would begin a new game if not, and write that over the save.) */
  app.trySave = (v) => { try { const s = cleanSave(v); if (s.game && s.game.v > gameM.SNAPSHOT) return 'newer'; gameM.createGame({ save: s.game, now: app.clock() }).snapshot(); return ''; } catch (err) { console.warn(`${TAG} that save does not load`, err); return 'wontload'; } };
  /** Another save in place of this one, which is kept aside. Back to the title: its clock runs on from when it was last played, as after any absence. */
  app.takeSave = (v) => {
    const s = cleanSave(v); if (!s.game) return false;
    if (app.game) app.saveNow(); if (save.game) { aside = { at: app.clock(), save: whole() }; if (!NOSAVE) try { localStorage.setItem(ASIDE_KEY, JSON.stringify(aside)); } catch { /* kept until the page closes */ } }
    gen++; roomGen++; app.game = null; app.stage = null; app.paused = false; app.screen = 'title'; music('title');
    Object.assign(save, s); app.setQuality(save.quality); for (const bus of ['music', 'fx']) app.setVolume(bus, save.vol[bus]);      // (each writes the save)
    return true;
  };
  /** The two change places, so this can be undone as well. */
  app.putBack = () => !!aside && app.takeSave(aside.save);
  /** Once, ever: should the player hear that a save can be copied? -> '' or why */
  const APPLE = /Apple/.test(navigator.vendor || '') && !navigator.standalone && !window.IN_APP;      // Safari, and every browser on an iPhone, forgets a page's storage after a week without a visit
  app.copyDue = () => { const c = save.copies, t = app.game ? app.game.time : 0; if (NOSAVE || c.at || c.told) return ''; return !app.keeps && t > 120 ? 'lost' : APPLE && t > 600 ? 'week' : t > 1800 ? 'far' : ''; };
  app.copyTold = () => { save.copies.told = true; writeSave(); };
  const live = () => app.game && !app.paused && app.screen === 'play';
  app.move = (x, y) => { if (app.game) safe(() => app.game.move(live() ? +x || 0 : 0, live() ? +y || 0 : 0), 'game.move'); };
  /** act('poop'), act('tap', 0), act('debug.give', 'corn', null, 100): calls the game (CONTRACT.md 3). The ~ menu's calls start a game if there is none. */
  app.act = (name, ...args) => {
    const dbg = typeof name === 'string' && name.startsWith('debug.');
    if (!app.game && dbg) { if (!app.carryOn()) start(null); }
    const g = app.game; if (!g || (!dbg && !live())) return undefined;
    const host = dbg ? g.debug : g, fn = host && host[dbg ? name.slice(6) : name];
    if (typeof fn !== 'function') { console.warn(`${TAG} no such action: ${name}`); return undefined; }
    const out = safe(() => fn.apply(host, args), 'game.' + name);
    if (MANUAL && dbg) app.step(1); else if (dbg) still();
    return out;
  };

  /* ---- one tick of the game, and one picture ---- */
  const evs = [];
  function logic(dt) {
    const g = app.game, s = app.stage; if (!g || !s || app.paused) return;
    if (MANUAL) manualMs += dt * 1000;
    safe(() => g.step(dt, app.clock()), 'game.step');
    safe(() => s.step(dt), 'stage.step');
    evs.length = 0; for (const e of g.events || NONE) evs.push(e); for (const e of s.events || NONE) evs.push(e);
    safe(() => app.audio.handle(evs, g, s), 'audio.handle');
    if (evs.length) ui('handle', evs, g, s);
    let moved = false; for (const e of evs) if (e.type === 'area') moved = true;
    if (moved) { setRoom(g.area); music('area', g.area); app.saveNow(); saveT = 0; }
    saveT += dt; if (saveT >= SAVE_EVERY) { saveT = 0; app.saveNow(); }
  }
  let drawMs = 0, simMs = 0;
  function draw(dt) {
    const s = app.stage, g = app.game, v = app.view, t0 = now();
    octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, overlay.width, overlay.height);
    octx.setTransform(v.scale * v.dpr, 0, 0, v.scale * v.dpr, 0, 0);            // from here on the 2D canvas is in sheet units
    if (s) {
      if (app.renderer.isStandIn) safe(() => app.renderer.draw(s, octx), 'debug draw'); else safe(() => app.renderer.draw(s, app.time, dt), 'renderer.draw');
      ui('update', g, s, dt); octx.save(); ui('overlay', octx, g, s, v); octx.restore();
      if (!app.ui) fallbackHud(g);
    }
    drawMs += (now() - t0 - drawMs) * 0.1;
  }
  function fallbackHud(g) {      // no UI module: enough words to play by
    const p = g.player || {}, k = g.kitchen || {}; octx.save(); octx.font = '600 20px system-ui'; octx.fillStyle = '#fff'; octx.textAlign = 'left'; octx.shadowColor = '#000'; octx.shadowBlur = 6;
    const L = [`${g.area}   hearts ${p.hp}/${p.hpMax}   gut ${JSON.stringify(p.gut)} of ${p.gutCap} (next: ${p.sel})   corn ${p.corn}   suit ${p.suit || 'none'}   pack ${JSON.stringify((p.pack || []).map((s) => s && s.id))}`,
      `basket ${JSON.stringify(p.basket)}   pantry ${JSON.stringify(k.pantry)} ${k.pantryN}/${k.cap}   stock ${JSON.stringify(k.stock)}   crew ${Object.keys(g.crew || {}).join(',') || 'none'}`,
      `ovens: ` + (k.ovens || []).map((o, i) => `[${i + 1}] ${o.recipe} ${o.state} ${Math.round(100 * o.t / (o.need || 1))}%`).join('  '),
      `WASD walk  Space poop (kitchen: tap ovens)  Shift jump  E use  Q next kind  1-4 pack` + (g.area === 'kitchen' ? `   kitchen: B eat a bun, N eat all, U buy cheapest, O oven, R next recipe` : '') + `   ~: G corn, F fill, 7 8 9 0 areas, T +1 h`];
    L.forEach((t, i) => octx.fillText(t, 20, 30 + 26 * i));
    for (const b of (app.stage.layout && app.stage.layout.labels) || NONE) { octx.textAlign = 'center'; octx.fillText(b.text, b.x, b.y); }
    octx.restore();
  }

  let acc = 0, fpsT = 0, fpsN = 0, stat = null;
  if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  /* The loop (HEAT, at the top of this file). moving(): is there anything on the sheet that moves? The title used to clear the empty 2D canvas sixty times a second; now nothing runs there. */
  const moving = () => !!app.game && !!app.stage && !app.paused && app.screen === 'play';
  /** Is a picture due? Every frame on a 60 Hz screen; 60 a second on a faster one (120 Hz: every other frame, 90 Hz: two of three). */
  const beat = (t) => { if (t - drawnAt < FRAME_MS - 3 && t < due - 3) return false; due = t - due > FRAME_MS ? t + FRAME_MS : Math.min(due + FRAME_MS, t + FRAME_MS); drawnAt = t; return true; };
  function kick() { if (MANUAL || alive || !moving()) return; alive = true; last = 0; nextFrame(frame); }
  /** The picture stands still and something about it has changed (its size, the quality, the screen over it): draw it once. */
  function still() { if (!alive) draw(0); }
  function frame(t) {
    if (!moving()) { alive = false; draw(0); return; }      // paused, over and at rest, or back in the menus: one last picture, and no more frames
    nextFrame(frame);
    if (!beat(t)) return;
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t; app.time += dt;
    if (app.game && !app.paused) { acc = Math.min(acc + dt, STEP * 4); const t0 = now(); while (acc >= STEP - 1e-6) { acc -= STEP; logic(STEP); } simMs += (now() - t0 - simMs) * 0.1; } else acc = 0;
    draw(dt);
    if (stat) { fpsN++; fpsT += dt; if (fpsT > 0.5) { const g = app.game, s = app.stage; stat.textContent = `${Math.round(fpsN / fpsT)} fps  sim ${simMs.toFixed(1)} draw ${drawMs.toFixed(1)} ms  ${g ? `${g.area} animals ${(g.animals || NONE).length} shots ${(g.shots || NONE).length} items ${s.itemN}` : app.screen}`; fpsN = fpsT = 0; } }
  }
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { app.time += STEP; logic(STEP); } draw(STEP * n); return app.game ? app.game.area : app.screen; };
  app.bench = (n = 120) => { let a = 0, b = 0, worst = 0; for (let i = 0; i < n; i++) { const t0 = now(); app.time += STEP; logic(STEP); const t1 = now(); draw(STEP); if (app.renderer.gl) app.renderer.gl.finish(); const t2 = now(); a += t1 - t0; b += t2 - t1; worst = Math.max(worst, t2 - t1); } return { frames: n, simMs: +(a / n).toFixed(3), drawMs: +(b / n).toFixed(3), worstDrawMs: +worst.toFixed(1) }; };

  /* ---- input. With a UI, keys, fingers and gamepads are the UI's (js/ui/input.js): main only hands it every keydown and keyup through ui.key(e).
     With no UI at all, a bare keyboard so the rules can be played ---- */
  const held = new Set(), K = catalog.KEYS, on = (list) => list.some((c) => held.has(c));
  const bareMove = () => { const x = (on(K.right) ? 1 : 0) - (on(K.left) ? 1 : 0), y = (on(K.down) ? 1 : 0) - (on(K.up) ? 1 : 0), l = Math.hypot(x, y) || 1; app.move(x / l, y / l); };
  const onKey = (down) => (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (app.ui) { if (app.ui.key && safe(() => app.ui.key(e), 'ui.key') === true) e.preventDefault(); return; }
    if (down) held.add(e.code); else held.delete(e.code);
    if (!app.game) return;
    bareMove();
    if (!down || e.repeat) return;
    const c = e.code, g = app.game, is = (list) => list.includes(c);
    if (is(K.pause)) { app.pause(); return; }
    if (is(K.poop)) { e.preventDefault(); app.act('poop'); } else if (is(K.jump)) app.act('jump'); else if (is(K.use)) app.act('use'); else if (is(K.next)) { e.preventDefault(); app.act('next'); }
    else if (is(K.pack)) app.act('slot', K.pack.indexOf(c));
    else if (c === 'KeyB') app.act('eat', 'bun', 1); else if (c === 'KeyN') for (const r of catalog.RECIPE_IDS) app.act('eat', r, 99);
    else if (c === 'KeyU') { const u = catalog.UPGRADE_IDS.map((id) => [id, catalog.UPGRADES[id].cost[(g.up || {})[id] | 0]]).filter((q) => q[1] != null).sort((a, b) => a[1] - b[1])[0]; if (u) app.act('buy', u[0]); }
    else if (c === 'KeyO') app.act('buy', 'oven'); else if (c === 'KeyR') { const o = g.kitchen.ovens[0]; app.act('recipe', 0, catalog.RECIPE_IDS[(catalog.RECIPE_IDS.indexOf(o.recipe) + 1) % catalog.RECIPE_IDS.length]); }
    else if (c === 'KeyG') app.act('debug.give', 'corn', null, 100); else if (c === 'KeyF') app.act('debug.fill'); else if (c === 'KeyT') app.act('debug.skip', 3600);
    else if (/^Digit[7890]$/.test(c)) app.act('debug.goto', catalog.AREA_IDS['7890'.indexOf(c.slice(5))]);
  };
  window.addEventListener('keydown', onKey(true)); window.addEventListener('keyup', onKey(false));
  window.addEventListener('blur', () => { held.clear(); if (!app.ui && app.game) bareMove(); });
  glCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
  let finger = false; window.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; }, true);
  const text = (e) => !!e.target && e.target.tagName === 'TEXTAREA';      // the save's boxes: selecting, and the phone's own Copy and Paste, work in them
  document.addEventListener('contextmenu', (e) => { if (finger && !text(e)) e.preventDefault(); });
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, (e) => { if (!text(e)) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.cancelable && !(e.target && (e.target.type === 'range' || e.target.closest('.pf-scroll,[data-scroll]')))) e.preventDefault(); }, { passive: false });
  /** The phone app's Back button: play -> pause -> title; any other screen goes back the way Escape does. false: not used, leave the page. */
  window.appBack = () => {
    const at = app.ui ? app.ui.screen : app.screen; if (at === 'title' || at === 'loading') return false;
    if (app.ui && app.ui.wiping) return true;
    if (at === 'play') { app.pause(true); return true; }
    if (at === 'pause') { app.menu('title'); return true; }
    return !!(app.ui && app.ui.key({ type: 'keydown', code: 'Escape', key: 'Escape' }));
  };
  // an idle game: nothing is paused when the page is hidden (the kitchen goes by the clock); it is only saved
  document.addEventListener('visibilitychange', () => { if (document.hidden) app.saveNow(); });
  window.addEventListener('pagehide', () => app.saveNow());
  glCanvas.addEventListener('webglcontextrestored', () => setTimeout(still, 80));      // the picture was lost while it stood still (the renderer has built itself again by now)

  /* ---- go ---- */
  progress(1, 'Ready');
  if (!app.ui || params.has('start')) { if (!app.carryOn()) start(null); }
  else { app.screen = 'title'; ui('show', 'title'); music('title'); unveil(); }
  if (!app.game && !app.ui) { veil.hidden = false; veil.classList.remove('gone'); if (veilLine) veilLine.textContent = 'Still being built. Come back in a bit.'; }
  kick();
}

boot().catch((err) => { console.error(err); fatal(NAME + ' could not start. ' + (err && err.message ? err.message : '')); });
