// Round the Bend: boot, the save, the app object and the frame loop (CONTRACT.md section 7). Every module is `js/<name>/index.js`.
// A module that is missing or throws is replaced by a stand-in, so the rest still runs.
//   ?manual        no animation loop: app.step(n) advances n sixtieths of a second (tests; a hidden tab throttles rAF)
//   ?start         straight into a race      &mode=one|two   &diff=easy|hard   &cpu=1..3 (the computer's poop, one player)   &size=short|normal|long   &seed=<n>   &f=rabbit,cow
//   ?auto[=1..3]   the computer steers for the first player as well
//   ?pace=0.7..1.3 the whole game's clock, slower or faster (also in Settings: Gentle 0.85, Normal 1, Brisk 1.15). The drains and their proof are untouched
//   ?fresh         ignore the save and save nothing        ?mute   no sound        ?q=0|1|2   picture quality
//   ?render=debug  outlines on the 2D canvas instead of the real renderer (also what you get if it fails)
//   ?debug         a stats line in the corner
//
// HEAT (the owner, 2026-12-29, about another game: "my phone got hotter than i wanted to"). This loop is built to do little:
//   - it only runs while a race is on screen and not paused; menus are still pictures (one draw when shown, one on resize);
//   - it draws at most 60 times a second, also on a 120 Hz screen; the rules run in their own fixed steps (TUNE.hz) inside race.step;
//   - nothing is drawn while the page is hidden; the canvas never holds more pixels than the screen shows or the quality allows.
import * as catalog from './core/catalog.js';

const VIEW = catalog.VIEW, TUNE = catalog.TUNE, STEP = 1 / 60, SAVE_KEY = 'poodrain.save', TAG = '[poodrain]';
const params = new URLSearchParams(location.search);
const nextFrame = params.has('timer') ? (f) => setTimeout(() => f(performance.now()), 16) : (f) => requestAnimationFrame(f);      // ?timer: frames from a timer (tests in a covered window)
const MANUAL = params.has('manual'), DEBUG = params.has('debug'), NOSAVE = params.has('fresh');
const FRAME_MS = 1000 / 60;          // at most 60 pictures a second on any screen: see beat() by the loop
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const now = () => performance.now(), NONE = Object.freeze([]);

function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal pf-table'; const b = document.createElement('div'); b.className = 'pf-slab'; b.textContent = msg; d.appendChild(b); document.body.appendChild(d); }
async function load(name) {
  try { return await import(`./${name}/index.js`); } catch (err) { console.error(`${TAG} module "${name}" did not load`, err); return null; }
}
const safe = (fn, what) => { try { return fn(); } catch (err) { if ((safe.n = (safe.n || 0) + 1) < 12) console.error(`${TAG} ${what}`, err); return undefined; } };

/* ------------------------------------------------------------------ saved progress */
function readSave() {
  // best[size][diff]: the first player's fastest finish, in seconds. last: what the setup screen shows next time
  const s = { v: 1, best: {}, vol: { music: 0.7, fx: 0.8 }, quality: 1, pace: 1, cam: 'steady', seen: {}, last: { mode: 'one', diff: 'easy', cpu: 1, size: 'short', friend: 'rabbit', friend2: 'penguin', seed: 0 }, played: 0 };
  if (NOSAVE) return s;
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (v && typeof v === 'object') {
      if (v.best && typeof v.best === 'object') for (const z of catalog.SIZE_IDS) if (v.best[z] && typeof v.best[z] === 'object') { s.best[z] = {}; for (const d of catalog.DIFF_IDS) if (isFinite(v.best[z][d]) && v.best[z][d] > 0) s.best[z][d] = +v.best[z][d]; }
      if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1);
      if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2);
      if (isFinite(v.pace)) s.pace = clamp(+v.pace, 0.7, 1.3);
      if (v.cam === 'turn') s.cam = 'turn';
      if (v.seen && typeof v.seen === 'object') s.seen = v.seen;
      if (v.last && typeof v.last === 'object') { const l = v.last; if (l.mode === 'two') s.last.mode = 'two'; if (catalog.DIFFS[l.diff]) s.last.diff = l.diff; if (isFinite(l.cpu)) s.last.cpu = clamp(l.cpu | 0, 1, 3); if (catalog.SIZES[l.size]) s.last.size = l.size; if (catalog.ANIMALS[l.friend]) s.last.friend = l.friend; if (catalog.ANIMALS[l.friend2]) s.last.friend2 = l.friend2; if (isFinite(l.seed)) s.last.seed = l.seed | 0; }
      if (isFinite(v.played)) s.played = v.played | 0;
    }
  } catch { /* private mode, or a save that is not ours */ }
  return s;
}

/* ------------------------------------------------------------------ stand-ins */
/** If the stage module is missing: one view a poop, the camera on the poop and turned so its pipe runs down the screen. Enough to play the rules. */
function createFallbackStage({ race }) {
  const st = { views: [], items: [], itemN: 0, parts: [], partN: 0, texts: [], ghost: [], events: [], state: { busy: false, scene: 'run' }, layout: null, isStandIn: true };
  const rots = [];
  st.resize = () => {
    const n = race.poops.length, up = VIEW.h > VIEW.w, gap = n > 1 ? 40 : 0;
    st.views = race.poops.map((q, p) => {
      const v = up ? { x: 0, y: p * (VIEW.h + gap) / n, w: VIEW.w, h: (VIEW.h - gap) / n } : { x: p * (VIEW.w + gap) / n, y: 0, w: (VIEW.w - gap) / n, h: VIEW.h };
      return { player: p, ...v, ax: v.x + v.w / 2, ay: v.y + v.h * 0.32, cam: { x: q.x, y: q.y, rot: rots[p] || 0, zoom: 1 }, dim: 0 };
    });
    st.ghost = st.views.map(() => []);
    st.layout = { upright: up, views: st.views, gauge: null };
  };
  st.skip = () => {};
  st.step = (dt) => {
    st.itemN = 0; st.events.length = 0;
    const put = (s, x, y, a, k, tint, layer) => { const it = st.items[st.itemN] || (st.items[st.itemN] = {}); st.itemN++; it.s = s; it.x = x; it.y = y; it.a = a; it.k = k; it.al = 1; it.tint = tint || 0; it.layer = layer; it.over = false; it.view = -1; };
    for (const t of race.things || NONE) if (t.state === 'there') put(catalog.THINGS[t.kind] && catalog.THINGS[t.kind].pick ? 'pick.' + t.kind : catalog.spriteOf(t.kind, t.look), t.x, t.y, t.a || 0, 1, 0, 1);
    race.poops.forEach((q, p) => {
      const v = st.views[p], seg = race.drain.segs[q.seg]; if (!v) return;
      const i = clamp((q.i | 0) + 12, 0, seg ? seg.n - 1 : 0), want = seg ? Math.PI / 2 - Math.atan2(seg.ty[i], seg.tx[i]) : 0;
      let d = want - (rots[p] || 0); d = Math.atan2(Math.sin(d), Math.cos(d)); rots[p] = (rots[p] || 0) + d * Math.min(1, dt * 4);
      v.cam.x = q.x; v.cam.y = q.y; v.cam.rot = rots[p]; v.dim = q.state === 'out' ? 0.5 : 0;
      const c = catalog.ANIMALS[q.friend] ? catalog.ANIMALS[q.friend].poo.color : [104, 62, 34];
      put('poop', q.x, q.y, q.a, (q.r || TUNE.r) / TUNE.r, (c[0] << 16) | (c[1] << 8) | c[2], 2);
    });
    st.state.scene = race.state.phase === 'over' ? 'result' : 'run';
  };
  st.resize();
  return st;
}

/** Outlines on the 2D canvas: the drain as fat lines, things as circles. `?render=debug`, and what you get if the renderer fails. */
function createDebugRenderer() {
  const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6), P = {}, ZC = ['#e9e4d6', '#c98a4b', '#6f7780', '#b5653c', '#7a4b3a'];
  return {
    isStandIn: true, stats: { ms: 0 }, setLevel() {}, setQuality() {}, resize() {},
    draw(stage, ctx, race) {
      ctx.save(); ctx.fillStyle = '#241c22'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      const drain = race && race.drain;
      for (const v of stage.views || NONE) {
        ctx.save(); ctx.beginPath(); ctx.rect(v.x, v.y, v.w, v.h); ctx.clip(); ctx.fillStyle = '#3a2d38'; ctx.fillRect(v.x, v.y, v.w, v.h);
        const z = v.cam.zoom, reach = Math.hypot(v.w, v.h) / z + 200;
        const line = (seg, width, col, al) => {
          ctx.strokeStyle = col; ctx.globalAlpha = al; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; let open = false;
          for (let i = 0; i < seg.n; i++) {
            if (Math.abs(seg.x[i] - v.cam.x) > reach || Math.abs(seg.y[i] - v.cam.y) > reach) { if (open) { ctx.stroke(); open = false; } continue; }
            catalog.toView(v, seg.x[i], seg.y[i], P);
            if (!open) { ctx.beginPath(); ctx.moveTo(P.x, P.y); open = true; ctx.lineWidth = (seg.w[i] * 2 + width) * z; } else ctx.lineTo(P.x, P.y);
            if (open && i % 6 === 5) { ctx.stroke(); ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineWidth = (seg.w[i] * 2 + width) * z; }      // the width changes along a pipe: stroke it in short runs
          }
          if (open) ctx.stroke(); ctx.globalAlpha = 1;
        };
        if (drain) for (const pass of [0, 1]) {
          const ghost = (stage.ghost && stage.ghost[stage.views.indexOf(v)]) || NONE;
          for (const seg of drain.segs) if (!!seg.bridge === !!pass) line(seg, 22, '#15101a', pass && ghost.includes(seg.id) ? 0.3 : 1);
          for (const seg of drain.segs) if (!!seg.bridge === !!pass) line(seg, 0, ZC[seg.zone] || '#888', pass && ghost.includes(seg.id) ? 0.3 : 1);
          for (let i = 0; i < (stage.itemN || 0); i++) {
            const it = stage.items[i]; if (!!it.over !== !!pass || (it.view >= 0 && stage.views[it.view] !== v)) continue;
            catalog.toView(v, it.x, it.y, P); const s = it.s || '', r = (s.startsWith('poop') ? TUNE.r : s.startsWith('pick') ? 20 : s === 'bowl' ? 300 : 18) * (it.k || 1) * z;
            ctx.globalAlpha = (it.al == null ? 1 : it.al) * (s === 'bowl' || s === 'outfall' ? 0.25 : 1); ctx.fillStyle = it.tint ? hex(it.tint) : s.startsWith('pick') ? '#ffd400' : s.startsWith('thing') ? '#ff3b3b' : '#ffffff';
            ctx.beginPath(); ctx.arc(P.x, P.y, Math.max(2, r), 0, 7); ctx.fill();
            if (s.startsWith('poop')) { const a = (it.a || 0) + v.cam.rot; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(P.x + Math.cos(a) * r * 1.8, P.y + Math.sin(a) * r * 1.8); ctx.stroke(); }
            ctx.globalAlpha = 1;
          }
        }
        if (v.dim) { ctx.fillStyle = `rgba(0,0,0,${v.dim})`; ctx.fillRect(v.x, v.y, v.w, v.h); }
        ctx.restore();
      }
      ctx.restore();
    },
  };
}

/* ------------------------------------------------------------------ boot */
async function boot() {
  const sheet = $('sheet'), glCanvas = $('gl'), overlay = $('overlay'), veil = $('veil');
  const octx = overlay.getContext('2d');
  const save = readSave();
  if (params.has('q')) save.quality = clamp(Number(params.get('q')) | 0, 0, 2);
  if (params.has('pace')) save.pace = clamp(Number(params.get('pace')) || 1, 0.7, 1.3);

  const app = {
    catalog, params, save, debug: DEBUG, manual: MANUAL,
    race: null, stage: null, renderer: null, audio: null, ui: null, art: null, game: null, mods: {},
    screen: 'loading', paused: false, time: 0,
    view: { left: 0, top: 0, width: 0, height: 0, scale: 1, dpr: 1, upright: false },     // the sheet in CSS px; scale = CSS px per sheet unit
  };
  window.app = app;
  app.saveNow = () => { if (NOSAVE) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(app.save)); } catch { /* private mode */ } };

  // The canvas holds at most `quality` pixels to a sheet unit, and never more than the screen can show (HEAT: a phone at three device
  // pixels to one would otherwise shade nine times what a 1x screen does)
  const setGLSize = () => {
    const v = app.view, k = Math.min([0.6, 0.8, 1][save.quality] || 0.8, (v.scale || 1) * Math.min(2, window.devicePixelRatio || 1)), pw = Math.max(2, Math.round(VIEW.w * k)), ph = Math.max(2, Math.round(VIEW.h * k));
    if (glCanvas.width !== pw || glCanvas.height !== ph) { glCanvas.width = pw; glCanvas.height = ph; return true; }
    return false;
  };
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
    const sized = setGLSize();
    if (changed || sized) { if (app.renderer && app.renderer.resize) safe(() => app.renderer.resize(), 'renderer.resize'); }
    if (changed && app.stage && app.stage.resize) safe(() => app.stage.resize(), 'stage.resize');
    if (app.ui && app.ui.resize) safe(() => app.ui.resize(), 'ui.resize');
    if (app.stage) { if (changed) safe(() => app.stage.step(0), 'stage.step'); draw(0); }
  }
  window.addEventListener('resize', layout); layout();
  app.toSheet = (e) => [(e.clientX - app.view.left) / app.view.scale, (e.clientY - app.view.top) / app.view.scale];

  /* loading line */
  const veilLine = $('veilline'), veilBar = $('veilbar');
  const progress = (f, label) => { if (veilBar) veilBar.style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; if (label && veilLine) veilLine.textContent = label; if (app.ui && app.ui.progress) safe(() => app.ui.progress(f, label), 'ui.progress'); };

  /* ---- modules ---- */
  const [gameM, stageM, artM, renderM, audioM, uiM] = await Promise.all(['game', 'stage', 'art', 'render', 'audio', 'ui'].map(load));
  Object.assign(app.mods, { game: gameM, stage: stageM, art: artM, render: renderM, audio: audioM, ui: uiM });

  if (uiM && uiM.createUI) app.ui = safe(() => uiM.createUI(app), 'createUI') || null;
  const ui = (fn, ...a) => (app.ui && app.ui[fn] ? safe(() => app.ui[fn](...a), 'ui.' + fn) : undefined);
  if (app.ui) ui('show', 'loading');
  progress(0.02, 'Rolling out the clay');

  const noArt = { atlas: null, frames: {}, icons: {}, missing: true };
  app.art = noArt;
  if (artM && artM.bakeArt) { try { app.art = (await artM.bakeArt({ progress: (f, l) => progress(0.05 + 0.85 * f, l) })) || noArt; } catch (err) { console.error(`${TAG} the art did not bake`, err); } }
  progress(0.92, 'Filling the cistern');

  if (params.get('render') !== 'debug' && renderM && renderM.createRenderer) {
    try { app.renderer = renderM.createRenderer(glCanvas, { art: app.art, quality: save.quality }); } catch (err) { console.error(`${TAG} the renderer did not start`, err); }
  }
  if (!app.renderer) app.renderer = createDebugRenderer();

  const noAudio = { unlock() {}, handle() {}, music() {}, setVolume() {}, pause() {}, volumes: {}, stats: {}, isStandIn: true };
  app.audio = (!params.has('mute') && audioM && audioM.createAudio && safe(() => audioM.createAudio(), 'createAudio')) || noAudio;
  for (const bus of ['music', 'fx']) safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume');
  app.setVolume = (bus, v) => { save.vol[bus] = clamp(v, 0, 1); safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume'); app.saveNow(); };
  app.setQuality = (q) => { save.quality = clamp(q | 0, 0, 2); if (setGLSize() && app.renderer.resize) safe(() => app.renderer.resize(), 'renderer.resize'); safe(() => app.renderer.setQuality(save.quality), 'renderer.setQuality'); app.saveNow(); draw(0); };
  /** How fast the game's own clock runs (1 = as built). Everything slows or quickens together, so a drain that was proved passable still is. */
  /** 'steady' (the camera only slides; the default since the owner found the turning one too hard) or 'turn' (it turns with the pipe, as first built) */
  app.setCamera = (v) => { save.cam = v === 'turn' ? 'turn' : 'steady'; app.saveNow(); if (app.stage && app.stage.setSteady) { safe(() => app.stage.setSteady(save.cam !== 'turn'), 'stage.setSteady'); draw(0); } };
  app.setPace = (v) => { save.pace = clamp(+v || 1, 0.7, 1.3); app.saveNow(); };
  const wake = () => safe(() => app.audio.unlock(), 'audio.unlock');
  for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, wake, true);

  const unveil = () => { veil.classList.add('gone'); setTimeout(() => { if (veil.classList.contains('gone')) veil.hidden = true; }, 600); };      // its fade does not run in a hidden tab: make sure it is gone
  /* ---- a race ---- */
  let gen = 0, musicOf = '', shown = false, overWait = 0;
  const music = (scene, extra) => { const k = scene + ':' + (extra || ''); if (k === musicOf) return; musicOf = k; safe(() => app.audio.music(scene, extra), 'audio.music'); };
  const newSeed = () => 1 + ((Math.random() * 99998) | 0);      // five figures at most: it is shown as "Drain No. 48213" and can be typed in again
  const pick = (list, not) => { const l = list.filter((f) => f !== not); return l[(Math.random() * l.length) | 0]; };

  /** start({ mode: 'one' | 'two', friends: [id, id], cpu: 1..3, diff: 'easy' | 'hard', size, seed }). One player: the second poop is the computer's. The same seed and size are the same drain. */
  app.start = async (o = {}) => {
    if (!gameM || !gameM.createRace || !gameM.buildDrain) { fatal('The game itself did not load. Reload to try again.'); return null; }
    const L = save.last, mode = o.mode === 'two' ? 'two' : o.mode === 'one' ? 'one' : L.mode, diff = catalog.DIFFS[o.diff] ? o.diff : L.diff, size = catalog.SIZES[o.size] ? o.size : L.size;
    const me = catalog.ANIMALS[o.friends && o.friends[0]] ? o.friends[0] : L.friend;
    const other = o.friends && catalog.ANIMALS[o.friends[1]] && o.friends[1] !== me ? o.friends[1] : mode === 'two' && L.friend2 !== me ? L.friend2 : pick(catalog.ANIMAL_IDS, me);
    const cpu = mode === 'one' ? clamp(o.cpu == null ? L.cpu : o.cpu | 0, 1, 3) : 0, seed = (o.seed | 0) > 0 ? o.seed | 0 : newSeed();
    const players = [{ friend: me, name: catalog.ANIMALS[me].name, cpu: 0 }, { friend: other, name: catalog.ANIMALS[other].name, cpu }];
    const my = ++gen;
    let race, stage, drain;
    try { drain = gameM.buildDrain({ seed, size }); race = gameM.createRace({ drain, players, diff, seed }); } catch (err) { console.error(`${TAG} the race did not start`, err); fatal('That drain would not open. Reload to try again.'); return null; }
    if (params.has('auto') && race.debug && race.debug.auto) safe(() => race.debug.auto(0, clamp(Number(params.get('auto')) | 0 || 2, 1, 3)), 'debug.auto');
    app.game = { mode, players, friends: [me, other], cpu, diff, size, seed, drain };
    if (stageM && stageM.createStage) stage = safe(() => stageM.createStage({ race, drain, mode, players, diff, steady: save.cam !== 'turn' }), 'createStage');
    if (!stage) stage = createFallbackStage({ race });
    if (my !== gen) return null;
    app.race = race; app.stage = stage; app.paused = false; shown = false; overWait = 0;
    Object.assign(L, { mode, diff, size, friend: me, seed }); if (mode === 'two') L.friend2 = other; else L.cpu = cpu; save.played++; app.saveNow();
    safe(() => app.renderer.setLevel(drain, stage), 'renderer.setLevel');
    app.screen = 'play'; ui('show', 'play', app.game); musicOf = ''; music('play', drain.zones && drain.zones[0] ? drain.zones[0].id : '');
    unveil(); safe(() => stage.step(0), 'stage.step'); draw(0); run();
    return race;
  };
  app.again = () => (app.game ? app.start({ mode: app.game.mode, friends: app.game.friends, cpu: app.game.cpu, diff: app.game.diff, size: app.game.size, seed: app.game.seed }) : null);      // the same drain
  app.next = () => (app.game ? app.start({ mode: app.game.mode, friends: app.game.friends, cpu: app.game.cpu, diff: app.game.diff, size: app.game.size }) : null);                              // a new one
  app.menu = (screen = 'title') => { gen++; app.race = null; app.stage = null; app.game = null; app.paused = false; app.screen = screen; ui('show', screen); music('title'); if (!app.ui) { veil.hidden = false; veil.classList.remove('gone'); } draw(0); };
  app.pause = (on = !app.paused) => {
    if (!app.race || (app.screen !== 'play' && app.screen !== 'pause')) return; app.paused = !!on; app.screen = on ? 'pause' : 'play';
    safe(() => app.audio.pause && app.audio.pause(!!on), 'audio.pause'); ui('show', on ? 'pause' : 'play', app.game); draw(0); if (!on) run();
  };
  /** A player leans the other way. dir: -1 left, +1 right. There is no "let go": the poop keeps veering the way it was last told. */
  app.steer = (p, dir) => { const r = app.race; if (!r || app.paused || app.screen !== 'play') return; safe(() => r.steer(p, dir < 0 ? -1 : 1), 'race.steer'); };
  app.skip = () => { const s = app.stage; if (s && s.skip && s.state && s.state.busy) safe(() => s.skip(), 'stage.skip'); };

  function raceOver(r) {
    const g = app.game, st = r.state, me = r.poops[0] || {};
    const book = save.best[g.size] || (save.best[g.size] = {}), was = book[g.diff] || 0, fresh = me.state === 'done' && me.time > 0 && (!was || me.time < was);
    if (fresh) { book[g.diff] = +me.time.toFixed(2); app.saveNow(); }
    app.screen = 'result';
    app.result = { mode: g.mode, diff: g.diff, size: g.size, seed: g.seed, friends: g.friends, players: g.players, cpu: g.cpu, winner: st.winner, why: st.why, won: st.winner === 0,
      poops: r.poops.map((q) => ({ state: q.state, time: q.time || 0, hits: q.hits | 0, picks: q.picks | 0, lives: q.lives | 0, depth: q.depth || 0 })), best: { time: book[g.diff] || 0, fresh } };
    ui('show', 'result', app.result); music('result', st.winner === 0 || g.mode === 'two' ? 'won' : 'lost');
  }

  /* ---- one tick of the game, and one picture ---- */
  const evs = [];
  function logic(dt) {
    const r = app.race, s = app.stage; if (!r || !s || app.paused) return;
    safe(() => r.step(dt), 'race.step');
    safe(() => s.step(dt), 'stage.step');
    evs.length = 0; for (const e of r.events || NONE) evs.push(e); for (const e of s.events || NONE) evs.push(e);
    safe(() => app.audio.handle(evs, r, s), 'audio.handle');
    if (evs.length) ui('handle', evs, r, s);
    const st = r.state || {}, busy = !!(s.state && s.state.busy);
    if (st.phase === 'over' && !shown) { overWait += dt; if ((!busy && overWait > 0.6) || overWait > 10) { shown = true; raceOver(r); } }
  }
  let drawMs = 0;
  function draw(dt) {
    const s = app.stage, r = app.race, v = app.view, t0 = now();
    octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, overlay.width, overlay.height);
    octx.setTransform(v.scale * v.dpr, 0, 0, v.scale * v.dpr, 0, 0);            // from here on the 2D canvas is in sheet units
    if (app.renderer.isStandIn) { if (s) safe(() => app.renderer.draw(s, octx, r), 'debug draw'); } else safe(() => app.renderer.draw(s, app.time, dt), 'renderer.draw');      // with no stage the renderer draws its own still backdrop for the menus
    if (s && (app.screen === 'play' || app.screen === 'pause' || app.screen === 'result')) { ui('update', r, s, dt); octx.save(); ui('overlay', octx, r, s, v); octx.restore(); }
    if (s && !app.ui) fallbackHud(r);
    drawMs += (now() - t0 - drawMs) * 0.1;
  }
  function fallbackHud(r) {      // no UI module: enough words to play by
    const st = r.state || {}; octx.save(); octx.font = '600 22px system-ui'; octx.fillStyle = '#fff'; octx.textAlign = 'left';
    octx.fillText(`${st.phase} ${st.count || ''}  ${r.poops.map((q) => `${q.state} lives ${q.lives} ${(100 * (q.depth || 0)).toFixed(0)}%`).join('  |  ')}   A / D  or  left / right`, 20, 34);
    octx.restore();
  }

  /* The loop. It is only alive while there is something moving to show: a race that is not paused, on a page that is not hidden. */
  let last = 0, lastDrawn = 0, due = 0, alive = false, fpsT = 0, fpsN = 0, stat = null;
  if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  const moving = () => !!app.race && !app.paused && !document.hidden && (app.screen === 'play' || (app.screen === 'result' && app.stage && app.stage.state && app.stage.state.busy));
  function run() { if (MANUAL || alive || !moving()) return; alive = true; last = 0; nextFrame(frame); }
  function frame(t) {
    if (!moving()) { alive = false; return; }
    nextFrame(frame);
    if (!last) { last = lastDrawn = due = t; return; }
    if (t - lastDrawn < FRAME_MS - 3 && t < due - 3) return;                  // a 120 Hz screen: every other call does nothing at all; 90 Hz: two of three are drawn (a plain gap would give 45 a second there)
    const dt = Math.min(0.1, (t - last) / 1000); last = t; due = t - due > FRAME_MS ? t + FRAME_MS : Math.min(due + FRAME_MS, t + FRAME_MS); lastDrawn = t; app.time += dt;
    const gt = dt * save.pace; logic(gt); draw(gt);
    if (stat) { fpsN++; fpsT += dt; if (fpsT > 0.5) { const r = app.race, s = app.stage; stat.textContent = `${Math.round(fpsN / fpsT)} fps  draw ${drawMs.toFixed(1)} ms  ${r ? `${r.state.phase} ${r.poops.map((q) => (100 * (q.depth || 0)).toFixed(0) + '%').join(' ')} items ${s ? s.itemN : 0} parts ${s ? s.partN : 0}  gl ${glCanvas.width}x${glCanvas.height}` : app.screen}`; fpsN = fpsT = 0; } }
  }
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { app.time += STEP; logic(STEP); } draw(STEP * n); return app.race ? app.race.state.phase : app.screen; };
  app.bench = (n = 120) => { let a = 0, b = 0, worst = 0; for (let i = 0; i < n; i++) { const t0 = now(); app.time += STEP; logic(STEP); const t1 = now(); draw(STEP); if (app.renderer.gl) app.renderer.gl.finish(); const t2 = now(); a += t1 - t0; b += t2 - t1; worst = Math.max(worst, t2 - t1); } return { frames: n, simMs: +(a / n).toFixed(3), drawMs: +(b / n).toFixed(3), worstDrawMs: +worst.toFixed(1), gl: `${glCanvas.width}x${glCanvas.height}` }; };

  /* ---- input. With a UI, keys and fingers are the UI's (js/ui/input.js): main only hands it every keydown and keyup through ui.key(e).
     With no UI at all, a bare keyboard so the rules can be played ---- */
  const bare = (code) => { for (let p = 0; p < 2; p++) for (const k of ['left', 'right']) if (catalog.KEYS[p][k].includes(code)) return [app.game && app.game.mode === 'two' ? p : 0, k === 'left' ? -1 : 1]; return null; };
  const onKey = (down) => (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (app.ui) { if (app.ui.key && safe(() => app.ui.key(e), 'ui.key') === true) e.preventDefault(); return; }
    if (!down) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { app.pause(); return; }
    if (app.stage && app.stage.state && app.stage.state.busy) { app.skip(); return; }
    const hit = bare(e.code); if (!hit || e.repeat) return; e.preventDefault(); app.steer(hit[0], hit[1]);
  };
  window.addEventListener('keydown', onKey(true)); window.addEventListener('keyup', onKey(false));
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
  document.addEventListener('visibilitychange', () => { if (MANUAL) return; if (document.hidden) { if (app.screen === 'play') app.pause(true); } else run(); });

  /* ---- go ---- */
  progress(1, 'Ready');
  if (!app.ui || params.has('start') || params.has('auto')) {
    const f = (params.get('f') || '').split(',').filter((id) => catalog.ANIMALS[id]);
    await app.start({ mode: params.get('mode') || 'one', friends: f, cpu: params.has('cpu') ? Number(params.get('cpu')) | 0 : undefined, diff: params.get('diff') || undefined, size: params.get('size') || undefined, seed: Number(params.get('seed')) | 0 });
  } else { app.screen = 'title'; ui('show', 'title'); music('title'); unveil(); draw(0); }
  if (!app.race && !app.ui) { veil.hidden = false; veil.classList.remove('gone'); if (veilLine) veilLine.textContent = 'Still being built. Come back in a bit.'; }
}

boot().catch((err) => { console.error(err); fatal('Round the Bend could not start. ' + (err && err.message ? err.message : '')); });
