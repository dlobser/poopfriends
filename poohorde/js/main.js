// Skid Marks: boot, the save, the app object and the frame loop (CONTRACT.md section 9). Every module is `js/<name>/index.js`.
// A module that is missing or throws is replaced by a stand-in, so the rest still runs.
//   ?manual        no animation loop: app.step(n) advances n sixtieths of a second (tests; a hidden tab gets no animation frames)
//   ?timer         frames from a timer instead of the screen (tests in a covered window)
//   ?start         straight into a run      &f=rabbit,cow (one or two friends)   &wave=1..12   &seed=<n>
//   ?mode=keep|one Keep going, or One life
//   ?bot[=1..4]    bots play (the game's own; 4 is the one most like a person)
//   ?fresh         ignore the save and save nothing        ?mute   no sound        ?q=0|1|2   picture quality
//   ?render=debug  outlines on the 2D canvas instead of the real renderer (also what you get if it fails)
//   ?debug         a stats line in the corner
//
// HEAT (the owner, 2026-12-29, about another game: "my phone got hotter than i wanted to"). The frame loop does no more than it has to:
//   - it only runs while a run is being played (the break between waves is part of it), and for a few seconds after its result has come up;
//   - paused, or with the result up and the room at rest: one last picture, then no frames at all until play goes on. The menus draw nothing;
//   - it draws at most 60 times a second, also on a 120 Hz screen (the game itself has always gone in sixtieths of a second);
//   - whatever changes a picture that is standing still draws it once itself: still().
import * as catalog from './core/catalog.js';

const VIEW = catalog.VIEW, STEP = 1 / 60, SAVE_KEY = 'poohorde.save', TAG = '[poohorde]', NAME = 'Skid Marks';
const params = new URLSearchParams(location.search);
const nextFrame = params.has('timer') ? (f) => setTimeout(() => f(performance.now()), 16) : (f) => requestAnimationFrame(f);
const MANUAL = params.has('manual'), DEBUG = params.has('debug'), NOSAVE = params.has('fresh');
const FRAME_MS = 1000 / 60, REST_AFTER = 4;      // a picture every sixtieth of a second at most; seconds the picture goes on behind a result before it stands still
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const now = () => performance.now(), NONE = Object.freeze([]);

function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal'; d.textContent = msg; document.body.appendChild(d); }
async function load(name) {
  try { return await import(`./${name}/index.js`); } catch (err) { console.error(`${TAG} module "${name}" did not load`, err); return null; }
}
const safe = (fn, what) => { try { return fn(); } catch (err) { if ((safe.n = (safe.n || 0) + 1) < 12) console.error(`${TAG} ${what}`, err); return undefined; } };

/* ------------------------------------------------------------------ saved progress */
function readSave() {
  // best: the furthest anybody got. byFriend[id]: { wave (1..12 reached), won (runs won) }. run: the snapshot of a run in progress (taken at each break), or null
  const s = { v: 1, best: { wave: 0, won: 0, kills: 0, covered: 0, time: 0 }, byFriend: {}, vol: { music: 0.7, fx: 0.8 }, quality: 1, keys: null, seen: {}, last: { friends: ['rabbit'], friend2: 'cow', mode: 'keep' }, runs: 0, run: null,
    keep: { best: { wave: 0, won: 0, kills: 0, covered: 0, time: 0, tries: 0 }, byFriend: {} } };      // best and byFriend are One life's; Keep going has its own (tries: the fewest a won run took)
  if (NOSAVE) return s;
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (v && typeof v === 'object') {
      const table = (from, to) => {
        if (from.best && typeof from.best === 'object') for (const k in to.best) if (isFinite(from.best[k])) to.best[k] = +from.best[k];
        if (from.byFriend && typeof from.byFriend === 'object') for (const id of catalog.ANIMAL_IDS) if (from.byFriend[id] && typeof from.byFriend[id] === 'object') to.byFriend[id] = { wave: from.byFriend[id].wave | 0, won: from.byFriend[id].won | 0 };
      };
      table(v, s); if (v.keep && typeof v.keep === 'object') table(v.keep, s.keep);
      if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1);
      if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2);
      if (v.keys && typeof v.keys === 'object') s.keys = v.keys;
      if (v.seen && typeof v.seen === 'object') s.seen = v.seen;
      if (v.last && typeof v.last === 'object') { const f = (Array.isArray(v.last.friends) ? v.last.friends : []).filter((id) => catalog.ANIMALS[id]).slice(0, 2); if (f.length) s.last.friends = f; if (catalog.ANIMALS[v.last.friend2]) s.last.friend2 = v.last.friend2; if (v.last.mode === 'one') s.last.mode = 'one'; }
      if (isFinite(v.runs)) s.runs = v.runs | 0;
      if (v.run && typeof v.run === 'object') s.run = v.run;
    }
  } catch { /* private mode, or a save that is not ours */ }
  return s;
}

/* ------------------------------------------------------------------ stand-ins */
const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6);
/** If the stage module is missing: the run as plain sprites, the camera on the first friend, so the rules can still be played and judged. */
function createFallbackStage({ run }) {
  const items = [], st = { run, items, itemN: 0, figures: [], fx: { parts: [], partN: 0, bands: [], texts: [] }, paint: { stamps: [], stampN: 0, reset: true }, shake: { x: 0, y: 0 },
    cam: { x: 0, y: 0, zoom: 1 }, arena: run.arena, room: run.room, state: { busy: false, scene: 'wave' }, layout: { players: [], boss: null, off: [] }, events: [], isStandIn: true };
  const put = (s, x, y, layer, k, tint) => { const it = items[st.itemN] || (items[st.itemN] = {}); st.itemN++; it.s = s; it.fig = undefined; it.x = x; it.y = y; it.a = 0; it.k = k || 1; it.kx = it.ky = 1; it.fx = 1; it.al = 1; it.tint = tint || 0; it.glow = 0; it.layer = layer; return it; };
  st.toSheet = (x, y) => [(x - st.cam.x) * st.cam.zoom + VIEW.w / 2, (y - st.cam.y) * st.cam.zoom + VIEW.h / 2];
  st.toFloor = (sx, sy) => [(sx - VIEW.w / 2) / st.cam.zoom + st.cam.x, (sy - VIEW.h / 2) / st.cam.zoom + st.cam.y];
  st.resize = () => {};
  st.step = () => {
    st.itemN = 0; st.events.length = 0; st.figures.length = 0; st.arena = run.arena;
    if (st.room !== run.room) { st.room = run.room; st.paint.reset = true; st.paint.stampN = 0; }
    const m = run.mess; if (m) for (let i = 0; i < (m.stampN || 0); i++) st.paint.stamps[st.paint.stampN++] = { ...m.stamps[i] };
    const P = run.players || NONE, a = P[0] || { x: 0, y: 0 }, b = P[1] || a;
    st.cam.x = (a.x + b.x) / 2; st.cam.y = (a.y + b.y) / 2; st.cam.zoom = P.length > 1 ? clamp(Math.min(VIEW.w / (Math.abs(a.x - b.x) + 500), VIEW.h / (Math.abs(a.y - b.y) + 400)), 0.5, 1) : 1;
    for (let i = 0; i < (run.zoneN || 0); i++) { const z = run.zones[i]; put('ring', z.x, z.y, 0, z.r / 100, z.color); }
    for (const p of run.props || NONE) put(p.s, p.x, p.y, 1);
    for (let i = 0; i < (run.dropN || 0); i++) { const d = run.drops[i]; put('drop.' + d.kind, d.x, d.y, 1); }
    for (let i = 0; i < (run.enemyN || 0); i++) { const e = run.enemies[i]; const it = put((e.boss ? 'b.' : 'e.') + e.type, e.x, e.y, 1, e.k || 1); it.fx = e.face || 1; it.glow = e.hitT < 0.08 ? 1 : 0; }
    P.forEach((p, i) => { st.figures.push({ id: p.friend, x: p.x, y: p.y, face: p.face || 1, turn: 0, pose: p.down ? 'down' : p.moving ? 'waddle' : 'squat', poseT: run.time, scale: catalog.PLAYER.tall / 150, player: i }); const it = put('fig', p.x, p.y, 1); it.fig = i; });
    for (let i = 0; i < (run.shotN || 0); i++) { const s = run.shots[i]; const it = put(s.sprite || 'shot.drop', s.x, s.y - (s.z || 0), 2, s.k || 1, s.color); it.a = s.a || 0; }
    st.layout.players = P.map((p) => { const q = st.toSheet(p.x, p.y - 110); return { x: q[0], y: q[1] }; });
    const ph = run.state.phase; st.state.scene = ph === 'won' || ph === 'lost' ? 'end' : ph;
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
      if (P) { if (P.reset) { painted = []; P.reset = false; } for (let i = 0; i < P.stampN; i++) painted.push({ ...P.stamps[i] }); P.stampN = 0; if (painted.length > 6000) painted.splice(0, 2000); }
      ctx.save(); ctx.fillStyle = '#1c161b'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      ctx.translate(VIEW.w / 2, VIEW.h / 2); ctx.scale(c.zoom, c.zoom); ctx.translate(-c.x, -c.y);
      ctx.fillStyle = '#e9d9d4'; ctx.fillRect(0, 0, A.w, A.h);
      for (const s of painted) { ctx.fillStyle = s.color ? hex(s.color) : '#e9d9d4'; ctx.globalAlpha = s.color ? 0.75 : 0.9; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.lineWidth = 2; ctx.font = '600 12px system-ui'; ctx.textAlign = 'center';
      const size = (s) => { const p = (s || '').split('.'); const t = p[0] === 'e' ? catalog.ENEMIES[p[1]] : p[0] === 'b' ? catalog.BOSSES[p[1]] : null; return t ? t.size : p[0] === 'prop' ? [90, 110] : p[0] === 'ring' ? [200, 200] : [22, 22]; };
      const COL = { e: '#56c8c2', b: '#f0227a', prop: '#8d7a86', drop: '#f6c434', shot: '#8a5a2c', ring: 'rgba(255,255,255,.25)' };
      for (let L = 0; L <= 3; L++) for (let i = 0; i < (stage.itemN || 0); i++) {
        const it = stage.items[i]; if (!it || (it.layer || 0) !== L) continue;
        if (it.s === 'fig') { const f = (stage.figures || [])[it.fig]; if (!f) continue; const h = 150 * (f.scale || 0.6); ctx.fillStyle = `rgb(${catalog.PLAYER_COLORS[f.player || 0]})`; ctx.fillRect(f.x - 18, f.y - h, 36, h); ctx.fillStyle = '#fff'; ctx.fillText(f.pose, f.x, f.y - h - 4); continue; }
        const [w, h] = size(it.s), k = it.k || 1, kind = (it.s || '').split('.')[0], foot = kind === 'e' || kind === 'b' || kind === 'prop';
        ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a || 0); ctx.scale(k * (it.kx || 1), k * (it.ky || 1)); ctx.globalAlpha = it.al == null ? 1 : it.al;
        ctx.fillStyle = it.glow > 0.5 ? '#fff' : it.tint ? hex(it.tint) : COL[kind] || '#ff66cc'; ctx.strokeStyle = '#2f212b';
        if (kind === 'ring') { ctx.beginPath(); ctx.arc(0, 0, 100, 0, 7); ctx.fill(); } else { ctx.fillRect(-w / 2, foot ? -h : -h / 2, w, h); ctx.strokeRect(-w / 2, foot ? -h : -h / 2, w, h); }
        ctx.restore();
      }
      const fx = stage.fx || {};
      for (let i = 0; i < (fx.partN || 0); i++) { const p = fx.parts[i]; ctx.globalAlpha = p.al == null ? 1 : p.al; ctx.fillStyle = p.tint ? hex(p.tint) : '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 5 * (p.k || 1), 0, 7); ctx.fill(); }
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
    run: null, stage: null, renderer: null, audio: null, ui: null, art: null, figures: null, game: null, mods: {},
    screen: 'loading', paused: false, time: 0,
    view: { left: 0, top: 0, width: 0, height: 0, scale: 1, dpr: 1, upright: false },     // the sheet in CSS px; scale = CSS px per sheet unit
  };
  window.app = app;
  app.saveNow = () => { if (NOSAVE) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(app.save)); } catch { /* private mode */ } };
  let alive = false, last = 0, due = 0, drawnAt = 0, overAt = 0;      // the frame loop (below): is it running, when it last drew, when the result came up (app.time)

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
  progress(0.88, 'Waking the friends');

  if (params.get('render') !== 'debug' && renderM && renderM.createRenderer) {
    try { app.renderer = renderM.createRenderer(glCanvas, { art: app.art, quality: save.quality, figures: (gl) => (figureM && figureM.createFigures ? safe(() => figureM.createFigures(gl), 'createFigures') || null : null) }); } catch (err) { console.error(`${TAG} the renderer did not start`, err); }
  }
  if (!app.renderer) app.renderer = createDebugRenderer();
  app.figures = app.renderer.figures || null;
  progress(0.96, 'Tuning the band');

  const noAudio = { unlock() {}, handle() {}, music() {}, setVolume() {}, volumes: {}, stats: {}, isStandIn: true };
  app.audio = (!params.has('mute') && audioM && audioM.createAudio && safe(() => audioM.createAudio(), 'createAudio')) || noAudio;
  for (const bus of ['music', 'fx']) safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume');
  app.setVolume = (bus, v) => { save.vol[bus] = clamp(v, 0, 1); safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume'); app.saveNow(); };
  app.setQuality = (q) => { save.quality = clamp(q | 0, 0, 2); setGLSize(); safe(() => app.renderer.setQuality(save.quality), 'renderer.setQuality'); app.saveNow(); still(); };
  const wake = () => safe(() => app.audio.unlock(), 'audio.unlock');
  for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, wake, true);

  const unveil = () => { veil.classList.add('gone'); setTimeout(() => { if (veil.classList.contains('gone')) veil.hidden = true; }, 600); };      // its fade does not run in a hidden tab: make sure it is gone
  /* ---- a run ---- */
  let gen = 0, musicOf = '', shown = false, overWait = 0, roomGen = 0, inBreak = false, wasPhase = '', began = null;      // began: Keep going: the snapshot of how the wave being played began
  const music = (scene, extra) => { const k = scene + ':' + (extra || ''); if (k === musicOf) return; musicOf = k; safe(() => app.audio.music(scene, extra), 'audio.music'); };
  const newSeed = () => ((Math.random() * 0x7fffffff) | 0) || 1;
  const point = (fig, name) => (app.figures && app.figures.point ? safe(() => app.figures.point(fig, name), 'figures.point') || null : null);

  /** A new room: its floor to the renderer (which wipes the painted floor clean). The floor may take a moment to come out of the art. */
  async function setRoom(room, repaint) {
    const my = ++roomGen, stage = app.stage; let floor = null;
    try { floor = app.art.floor ? await app.art.floor(room) : null; } catch (err) { console.error(`${TAG} no floor for ${room}`, err); }
    if (my !== roomGen || stage !== app.stage) return;
    app.floor = floor;
    safe(() => app.renderer.setRoom(stage, floor), 'renderer.setRoom');
    if (repaint && app.renderer.repaint && app.run) safe(() => app.renderer.repaint(app.run.mess), 'renderer.repaint');
    still();
  }

  /** start({ players: ['rabbit'] or ['rabbit', 'cow'], mode: 'keep' (Keep going) or 'one' (One life), seed, wave (1..12, tests), resume: a snapshot }) */
  app.start = async (o = {}) => {
    if (!gameM || !gameM.createRun) { fatal('The game itself did not load. Reload to try again.'); return null; }
    const snap = o.resume && typeof o.resume === 'object' ? o.resume : null;
    let friends = (o.players || []).map((f) => (typeof f === 'string' ? f : f && f.friend)).filter((id) => catalog.ANIMALS[id]).slice(0, 2);
    if (!friends.length) friends = save.last.friends.slice(0, 1);
    const seed = o.seed || (params.has('seed') ? Number(params.get('seed')) | 0 || 1 : newSeed()), upright = VIEW.h > VIEW.w, mode = ['keep', 'one'].find((m) => m === (o.mode || params.get('mode'))) || save.last.mode;
    const my = ++gen;
    let run, stage;
    try { run = gameM.createRun({ players: friends.map((friend) => ({ friend })), seed, upright, mode, resume: snap }); } catch (err) { console.error(`${TAG} the run did not start`, err); if (snap) { save.run = null; app.saveNow(); } fatal('That run would not start. Reload to try again.'); return null; }
    if (snap && run.players) friends = run.players.map((p) => p.friend);
    const wave = o.wave || (params.has('wave') ? Number(params.get('wave')) | 0 : 0); if (!snap && wave > 1 && run.debug && run.debug.setWave) safe(() => run.debug.setWave(clamp(wave, 1, catalog.WAVES.length) - 1), 'debug.setWave');
    if (params.has('bot') && run.debug && run.debug.bot) for (let p = 0; p < friends.length; p++) safe(() => run.debug.bot(p, clamp(Number(params.get('bot')) | 0 || 2, 1, 4)), 'debug.bot');
    if (stageM && stageM.createStage) stage = safe(() => stageM.createStage({ run, point }), 'createStage');
    if (!stage) stage = createFallbackStage({ run });
    if (my !== gen) return null;
    app.run = run; app.stage = stage; app.paused = false; shown = false; overWait = 0; inBreak = false; wasPhase = ''; began = null;
    app.game = { players: friends, two: friends.length > 1, seed, upright, mode: run.mode };
    save.last.friends = friends.slice(); save.last.mode = run.mode === 'one' ? 'one' : 'keep'; if (friends[1]) save.last.friend2 = friends[1]; if (!snap) { save.runs++; save.run = null; } app.saveNow();
    app.screen = 'play'; ui('show', 'play', app.game);
    setRoom(run.room, !!snap);
    music(run.state && run.state.boss ? 'boss' : 'room', run.room);
    unveil();
    still(); kick();
    return run;
  };
  app.resume = () => (save.run ? app.start({ resume: save.run }) : null);
  app.again = () => (app.game ? app.start({ players: app.game.players, mode: app.game.mode }) : null);
  /** Keep going: the wave that was lost (or is going badly) once more, as it began, with everything you had then. */
  app.retry = () => { const s = again(); return s ? app.start({ resume: s }) : app.game && app.game.mode === 'keep' && save.run ? app.resume() : app.again(); };
  const again = () => (began && gameM.anotherTry ? safe(() => gameM.anotherTry(began), 'anotherTry') : null);
  app.menu = (screen = 'title') => { gen++; roomGen++; app.run = null; app.stage = null; app.game = null; app.paused = false; app.screen = screen; ui('show', screen); music('title'); if (!app.ui) { veil.hidden = false; veil.classList.remove('gone'); } still(); };
  app.pause = (on = !app.paused) => {
    if (!app.run || (app.screen !== 'play' && app.screen !== 'pause')) return; app.paused = !!on; app.screen = on ? 'pause' : 'play';
    ui('show', on ? 'pause' : 'play', app.game); kick();
  };
  const live = () => app.run && !app.paused && (app.screen === 'play' || app.screen === 'break');
  app.move = (p, x, y) => { if (app.run) safe(() => app.run.move(p, +x || 0, +y || 0), 'run.move'); };
  app.big = (p) => { if (live()) safe(() => app.run.big(p), 'run.big'); };
  app.pick = (p, i) => { if (live()) safe(() => app.run.pick(p, i), 'run.pick'); };
  app.reroll = (p) => { if (live()) safe(() => app.run.reroll(p), 'run.reroll'); };
  app.skip = (p) => { if (live()) safe(() => app.run.skip(p), 'run.skip'); };

  function runOver(r) {
    const g = app.game, st = r.state, won = st.phase === 'won', T = r.tallyAll || {}, reached = Math.min(catalog.WAVES.length, (r.wave | 0) + 1);
    const keep = r.mode === 'keep', tries = r.tries | 0 || 1, book = keep ? save.keep : save, b = book.best; b.wave = Math.max(b.wave, reached); if (won) b.won++; b.kills = Math.max(b.kills, T.kills | 0); b.covered = Math.max(b.covered, +(r.mess && r.mess.covered) || 0); b.time = Math.max(b.time, T.time || r.time || 0);
    for (const id of g.players) { const f = book.byFriend[id] || (book.byFriend[id] = { wave: 0, won: 0 }); f.wave = Math.max(f.wave, reached); if (won) f.won++; }
    if (keep && won) b.tries = b.tries ? Math.min(b.tries, tries) : tries;
    save.run = (keep && !won && again()) || null; app.saveNow();      // Keep going: even if they leave now, "Carry on" is this wave again
    app.screen = 'result'; overAt = app.time;
    app.result = { mode: r.mode, tries, won, wave: reached, waves: catalog.WAVES.length, room: r.room, players: g.players, two: g.two, time: T.time || r.time || 0, kills: T.kills | 0, covered: +(r.mess && r.mess.covered) || 0, level: st.level | 0,
      byWeapon: T.byWeapon || {}, builds: (r.players || []).map((p) => ({ friend: p.friend, weapons: (p.weapons || []).map((w) => ({ id: w.id, level: w.level })), foods: { ...(p.foods || {}) }, kills: p.kills | 0, dealt: p.dealt | 0, painted: p.painted | 0 })), best: b };
    ui('show', 'result', app.result); music(won ? 'won' : 'lost');
  }

  /* ---- one tick of the game, and one picture ---- */
  const evs = [];
  function logic(dt) {
    const r = app.run, s = app.stage; if (!r || !s || app.paused) return;
    safe(() => r.step(dt), 'run.step');
    safe(() => s.step(dt), 'stage.step');
    evs.length = 0; for (const e of r.events || NONE) evs.push(e); for (const e of s.events || NONE) evs.push(e);
    safe(() => app.audio.handle(evs, r, s), 'audio.handle');
    if (evs.length) ui('handle', evs, r, s);
    for (const e of evs) {
      if (e.type === 'room') setRoom(e.id || r.room, false);
      else if (e.type === 'wave') music(e.boss ? 'boss' : 'room', r.room);
      else if (e.type === 'break') { music('break'); const nw = catalog.WAVES[(r.wave | 0) + 1]; if (nw && nw.room !== r.room && app.art.floor) Promise.resolve().then(() => app.art.floor(nw.room)).catch(() => {}); }      // the next room's floor, baked while the cards are up
    }
    const st = r.state || {}, busy = !!(s.state && s.state.busy);
    if (st.phase !== wasPhase) { if (st.phase === 'intro' && r.mode === 'keep' && r.snapshot) { const snap = safe(() => r.snapshot(), 'run.snapshot'); if (snap) { began = snap; save.run = snap; app.saveNow(); } } wasPhase = st.phase; }
    if (st.phase === 'break' && !inBreak) { inBreak = true; app.screen = 'break'; if (r.snapshot) { const snap = safe(() => r.snapshot(), 'run.snapshot'); if (snap) { save.run = snap; app.saveNow(); } } ui('show', 'break', { ...app.game, state: st }); }
    else if (st.phase !== 'break' && inBreak) { inBreak = false; if (app.screen === 'break') { app.screen = 'play'; ui('show', 'play', app.game); } }
    if ((st.phase === 'won' || st.phase === 'lost') && !shown) { overWait += dt; if ((!busy && overWait > 0.8) || overWait > 12) { shown = true; runOver(r); } }
  }
  let drawMs = 0, simMs = 0;
  function draw(dt) {
    const s = app.stage, r = app.run, v = app.view, t0 = now();
    octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, overlay.width, overlay.height);
    octx.setTransform(v.scale * v.dpr, 0, 0, v.scale * v.dpr, 0, 0);            // from here on the 2D canvas is in sheet units
    if (s) {
      if (app.renderer.isStandIn) safe(() => app.renderer.draw(s, octx), 'debug draw'); else safe(() => app.renderer.draw(s, app.time, dt), 'renderer.draw');
      if (app.screen !== 'title') { ui('update', r, s, dt); octx.save(); ui('overlay', octx, r, s, v); octx.restore(); }
      if (!app.ui) fallbackHud(r);
    }
    drawMs += (now() - t0 - drawMs) * 0.1;
  }
  function fallbackHud(r) {      // no UI module: enough words to play by
    const st = r.state || {}, P = r.players || []; octx.save(); octx.font = '600 22px system-ui'; octx.fillStyle = '#fff'; octx.textAlign = 'left'; octx.shadowColor = '#000'; octx.shadowBlur = 6;
    octx.fillText(`wave ${r.wave + 1} ${r.room}  ${st.phase}  ${Math.ceil(st.left || 0)} s   level ${st.level}  corn ${st.corn}/${st.need}   mess ${Math.round((r.mess ? r.mess.covered : 0) * 100)}%   cleaners ${r.enemyN}`, 20, 34);
    P.forEach((p, i) => octx.fillText(`P${i + 1} ${p.friend}  hp ${Math.ceil(p.hp)}/${p.hpMax}  gut ${Math.round(p.gut * 100)}%  ${(p.weapons || []).map((w) => w.id + w.level).join(' ')}`, 20, 64 + 28 * i));
    const pk = st.picks; if (st.phase === 'break' && pk) pk.forEach((k, i) => { if (k && k.left > 0) octx.fillText(`P${i + 1} pick (${k.left} left): ` + k.cards.map((c, j) => `[${j + 1}] ${c.name} ${c.isNew ? 'NEW' : 'lv ' + c.level}`).join('   '), 20, 140 + 28 * i); });
    octx.restore();
  }

  let acc = 0, fpsT = 0, fpsN = 0, stat = null;
  if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  /* The loop (HEAT, at the top of this file). moving(): is there anything on the sheet that moves? The title used to clear the empty 2D canvas sixty times a second; now nothing runs there. */
  const moving = () => !!app.run && !!app.stage && !app.paused && (app.screen === 'play' || app.screen === 'break' || (app.screen === 'result' && app.time - overAt < (app.stage.state && app.stage.state.busy ? 20 : REST_AFTER)));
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
    if (app.run && !app.paused) { acc = Math.min(acc + dt, STEP * 4); const t0 = now(); while (acc >= STEP - 1e-6) { acc -= STEP; logic(STEP); } simMs += (now() - t0 - simMs) * 0.1; } else acc = 0;
    draw(dt);
    if (stat) { fpsN++; fpsT += dt; if (fpsT > 0.5) { const r = app.run, s = app.stage; stat.textContent = `${Math.round(fpsN / fpsT)} fps  sim ${simMs.toFixed(1)} draw ${drawMs.toFixed(1)} ms  ${r ? `${r.state.phase} wave ${r.wave + 1} cleaners ${r.enemyN} shots ${r.shotN} corn ${r.dropN} items ${s.itemN}` : app.screen}`; fpsN = fpsT = 0; } }
  }
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { app.time += STEP; logic(STEP); } draw(STEP * n); return app.run ? app.run.state.phase : app.screen; };
  app.bench = (n = 120) => { let a = 0, b = 0, worst = 0; for (let i = 0; i < n; i++) { const t0 = now(); app.time += STEP; logic(STEP); const t1 = now(); draw(STEP); if (app.renderer.gl) app.renderer.gl.finish(); const t2 = now(); a += t1 - t0; b += t2 - t1; worst = Math.max(worst, t2 - t1); } return { frames: n, simMs: +(a / n).toFixed(3), drawMs: +(b / n).toFixed(3), worstDrawMs: +worst.toFixed(1) }; };

  /* ---- input. With a UI, keys, fingers and gamepads are the UI's (js/ui/input.js): main only hands it every keydown and keyup through ui.key(e).
     With no UI at all, a bare keyboard so the rules can be played ---- */
  const held = new Set();
  const bareMove = () => { const two = app.game && app.game.two; for (let p = 0; p < (two ? 2 : 1); p++) { let x = 0, y = 0; for (let q = 0; q < 2; q++) { if (two && q !== p) continue; const K = catalog.KEYS[q]; x += (held.has(K.right) ? 1 : 0) - (held.has(K.left) ? 1 : 0); y += (held.has(K.down) ? 1 : 0) - (held.has(K.up) ? 1 : 0); } const l = Math.hypot(x, y) || 1; app.move(p, x / l, y / l); } };
  const onKey = (down) => (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (app.ui) { if (app.ui.key && safe(() => app.ui.key(e), 'ui.key') === true) e.preventDefault(); return; }
    if (down) held.add(e.code); else held.delete(e.code);
    if (!app.run) return;
    bareMove();
    if (!down || e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { app.pause(); return; }
    const two = app.game.two, st = app.run.state;
    for (let p = 0; p < 2; p++) if (e.code === catalog.KEYS[p].big) { e.preventDefault(); app.big(two ? p : 0); }
    if (st.phase === 'break' && /^Digit[1-4]$/.test(e.code)) { const i = Number(e.code.slice(5)) - 1, p = (st.picks || []).findIndex((k) => k && k.left > 0); if (p >= 0) app.pick(p, i); }
  };
  window.addEventListener('keydown', onKey(true)); window.addEventListener('keyup', onKey(false));
  window.addEventListener('blur', () => { held.clear(); if (!app.ui && app.run) bareMove(); });
  glCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
  let finger = false; window.addEventListener('pointerdown', (e) => { finger = e.pointerType !== 'mouse'; }, true);
  document.addEventListener('contextmenu', (e) => { if (finger) e.preventDefault(); });
  for (const t of ['gesturestart', 'gesturechange', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.cancelable && !(e.target && e.target.type === 'range')) e.preventDefault(); }, { passive: false });
  /** The phone app's Back button: play -> pause -> title; any other screen goes back the way Escape does. false: not used, leave the page. */
  window.appBack = () => {
    const at = app.ui ? app.ui.screen : app.screen; if (at === 'title' || at === 'loading') return false;
    if (app.ui && app.ui.wiping) return true;
    if (at === 'play') { app.pause(true); return true; }
    if (at === 'pause') { app.menu('title'); return true; }
    return !!(app.ui && app.ui.key({ type: 'keydown', code: 'Escape', key: 'Escape' }));
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { still(); return; } if (app.screen === 'play' && !MANUAL) app.pause(true); });
  glCanvas.addEventListener('webglcontextrestored', () => { if (app.run && app.renderer.repaint) setTimeout(() => safe(() => app.renderer.repaint(app.run.mess), 'renderer.repaint'), 50); setTimeout(still, 80); });

  /* ---- go ---- */
  progress(1, 'Ready');
  if (!app.ui || params.has('start') || params.has('bot')) {
    const f = (params.get('f') || '').split(',').filter((id) => catalog.ANIMALS[id]);
    await app.start({ players: f });
  } else { app.screen = 'title'; ui('show', 'title'); music('title'); unveil(); }
  if (!app.run && !app.ui) { veil.hidden = false; veil.classList.remove('gone'); if (veilLine) veilLine.textContent = 'Still being built. Come back in a bit.'; }
  kick();
}

boot().catch((err) => { console.error(err); fatal(NAME + ' could not start. ' + (err && err.message ? err.message : '')); });
