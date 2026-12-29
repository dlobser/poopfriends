// The Runs: boot, the save, the app object, the clock and the frame loop (CONTRACT.md section 7). Every module is `js/<name>/index.js`.
// A module that is missing or throws is replaced by a stand-in, so the rest still runs.
//   ?manual        no animation loop and no song clock: app.step(n) advances n sixtieths of a second (tests; a hidden tab throttles rAF)
//   ?start         straight into a race      &mode=one|two|solo (solo: a fun run, one runner)   &f=rabbit,cow   &cpu=0..3 (the second runner)   &song=trot|dash|sprint   &seed=<n>
//   ?auto[=1..3]   the computer runs for the first player as well
//   ?fresh         ignore the save and save nothing        ?mute   no sound        ?q=0|1|2   picture quality
//   ?render=debug  outlines on the 2D canvas instead of the real renderer (also what you get if it fails)
//   ?debug         a stats line in the corner
//
// HEAT (the owner, 2026-12-29, about another game: "my phone got hotter than i wanted to"). The frame loop does no more than it has to:
//   - it only runs while a race is being run, and for a few seconds after its result has come up;
//   - paused, or with the result up and the stage at rest: one last picture, then no frames at all until play goes on. The menus draw nothing;
//   - it draws at most 60 times a second, also on a 120 Hz screen (the race itself goes by the song, not by the frames);
//   - whatever changes a picture that is standing still draws it once itself: still().
import * as catalog from './core/catalog.js';

const VIEW = catalog.VIEW, RACE = catalog.RACE, STEP = 1 / 60, SAVE_KEY = 'poorace.save', TAG = '[poorace]';
const params = new URLSearchParams(location.search);
// ?timer: frames from a timer instead of the screen (a hidden or covered window gets no animation frames at all: tests only)
const nextFrame = params.has('timer') ? (f) => setTimeout(() => f(performance.now()), 16) : (f) => requestAnimationFrame(f);
const MANUAL = params.has('manual'), DEBUG = params.has('debug'), NOSAVE = params.has('fresh');
const FRAME_MS = 1000 / 60, REST_AFTER = 4;      // a picture every sixtieth of a second at most; seconds the picture goes on behind a result before it stands still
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
  // best[song]: { won, clean (most clean presses), streak, solo: { score, clean, streak } (only once there has been a fun run) }. offset: milliseconds added to the time of every press (the timing check sets it)
  const s = { v: 1, best: {}, vol: { music: 0.7, fx: 0.8 }, quality: 1, keys: null, seen: {}, offset: 0, last: { friend: 'rabbit', friend2: 'cow', mode: 'one', song: 'trot', cpu: 1 }, played: 0 };
  if (NOSAVE) return s;
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (v && typeof v === 'object') {
      if (v.best && typeof v.best === 'object') for (const id of catalog.SONG_IDS) if (v.best[id] && typeof v.best[id] === 'object') s.best[id] = { won: v.best[id].won | 0, clean: v.best[id].clean | 0, streak: v.best[id].streak | 0 };
      if (v.best && typeof v.best === 'object') for (const id in s.best) { const q = v.best[id].solo; if (q && typeof q === 'object') s.best[id].solo = { score: q.score | 0, clean: q.clean | 0, streak: q.streak | 0 }; }
      if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1);
      if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2);
      if (v.keys && typeof v.keys === 'object') s.keys = v.keys;
      if (v.seen && typeof v.seen === 'object') s.seen = v.seen;
      if (isFinite(v.offset)) s.offset = clamp(+v.offset, -300, 300);
      if (v.last && typeof v.last === 'object') { const l = v.last; if (catalog.ANIMALS[l.friend]) s.last.friend = l.friend; if (catalog.ANIMALS[l.friend2]) s.last.friend2 = l.friend2; if (l.mode === 'two' || l.mode === 'solo') s.last.mode = l.mode; if (catalog.SONGS[l.song]) s.last.song = l.song; if (isFinite(l.cpu)) s.last.cpu = clamp(l.cpu | 0, 1, 3); }
      if (isFinite(v.played)) s.played = v.played | 0;
    }
  } catch { /* private mode, or a save that is not ours */ }
  return s;
}

/* ------------------------------------------------------------------ stand-ins */
/** A track when the audio module has none: a plain four-on-the-floor of the catalog's length. */
function plainTrack(id) {
  const S = catalog.SONGS[id] || catalog.SONGS.trot, accents = [];
  for (let i = 0; i < S.beats * 2; i++) accents.push(i % 8 === 0 ? 1 : i % 4 === 0 ? 0.8 : i % 2 === 0 ? 0.55 : 0.25);
  const q = Math.floor(S.beats / 4);
  return { id, bpm: S.bpm, beats: S.beats, accents, sections: [{ from: 0, to: q, energy: 0.3, name: 'intro' }, { from: q, to: 2 * q, energy: 0.6, name: 'a' }, { from: 2 * q, to: 3 * q, energy: 0.8, name: 'b' }, { from: 3 * q, to: S.beats, energy: 1, name: 'end' }], isStandIn: true };
}

/** If the stage module is missing: two floors as plain strips with boxes on them, so the rules can still be played and judged. */
function createFallbackStage({ race, theme }) {
  const both = race.solo ? [0] : [0, 1], items = [], st = { items, itemN: 0, fx: { bands: [], dots: { n: 0, xy: new Float32Array(0) }, parts: [], partN: 0, texts: [] }, figures: [], fluids: [], strips: [], events: [],
    state: { busy: false, scene: 'run', split: 1 }, theme: theme || 'bathroom', cam: { x: 800, y: 450, zoom: 1 }, W: 1600, H: 900, layout: null, isStandIn: true };
  const put = (s, x, y, k, strip, tint) => { const it = items[st.itemN] || (items[st.itemN] = {}); st.itemN++; it.s = s; it.x = x; it.y = y; it.a = 0; it.k = k; it.fx = 1; it.al = 1; it.tint = tint || 0; it.glow = 0; it.layer = 1; it.strip = strip; };
  st.resize = () => {
    st.W = VIEW.w; st.H = VIEW.h; st.cam.x = VIEW.w / 2; st.cam.y = VIEW.h / 2;
    const h = VIEW.h / both.length, beatPx = VIEW.w > VIEW.h ? 180 : 150;
    st.strips = both.map((p) => ({ x: 0, y: p * h, w: VIEW.w, h, scroll: 0, beatPx, laneY: [p * h + h * 0.62, p * h + h * 0.76, p * h + h * 0.9], laneK: [0.86, 0.93, 1], theme: st.theme, beat: 0 }));
    st.layout = { upright: VIEW.h > VIEW.w, strips: st.strips.map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h, runnerX: s.w * 0.2, beatPx: s.beatPx, laneY: s.laneY })), names: [], guts: [], gap: { x: VIEW.w / 2, y: VIEW.h / 2 } };
  };
  st.skip = () => {};
  st.step = () => {
    st.itemN = 0; st.events.length = 0; st.figures.length = 0;
    (race.runners || []).forEach((r, p) => {
      const S = st.strips[p]; if (!S || !r) return; const rx = S.w * 0.2; S.scroll = r.pos * S.beatPx; S.beat = race.beat;
      for (const t of (race.things && race.things[p]) || NONE) {
        const x = rx + (t.beat - r.pos) * S.beatPx; if (x < -100 || x > S.w + 100 || t.state === 'taken') continue;
        for (const lane of t.lane < 0 ? [0, 1, 2] : [t.lane]) put(t.kind === 'snack' ? 'snack.' + (t.snack || 'beans') : 'thing.' + t.kind, x, S.laneY[lane], S.laneK[lane], p);
      }
      const lane = (r.from == null ? r.lane : r.from) + ((r.to == null ? r.lane : r.to) - (r.from == null ? r.lane : r.from)) * (r.laneT == null ? 1 : r.laneT);
      const y = S.laneY[0] + (S.laneY[2] - S.laneY[0]) * lane / 2 - (r.y || 0) * 120;
      st.figures.push({ id: r.friend, x: rx, y, face: 1, pose: r.state, poseT: race.beat, scale: 0.8, strip: p, layer: 1, player: p });
    });
    st.state.busy = false; st.state.scene = race.state.phase === 'over' ? 'result' : 'run';
  };
  st.resize();
  return st;
}

function createDebugRenderer() {
  const T = catalog.THINGS, COL = { block: '#e9ddc6', low: '#c9584c', wall: '#56c8c2', poo: '#8a5a2c', snack: '#f6c434', jet: '#7a4a1e', flyer: '#b98cf0', roller: '#f08a3c', lob: '#a06a34', beat: '#6d5a68', finish: '#f0227a', divider: '#46203f' };
  const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6);
  return {
    isStandIn: true, stats: { ms: 0 }, figures: null,
    setLevel() {}, setStills() {}, setQuality() {}, resize() {},
    draw(stage, ctx) {
      ctx.save(); ctx.fillStyle = '#3a2d38'; ctx.fillRect(0, 0, VIEW.w, VIEW.h); ctx.lineWidth = 2; ctx.font = '600 14px system-ui'; ctx.textAlign = 'center';
      const strips = stage.strips || [];
      const clipTo = (i) => { const S = strips[i]; if (!S) return; ctx.beginPath(); ctx.rect(S.x, S.y, S.w, S.h); ctx.clip(); };
      strips.forEach((S, i) => {
        ctx.save(); clipTo(i); ctx.fillStyle = i ? '#2f3d44' : '#3d2f3c'; ctx.fillRect(S.x, S.y, S.w, S.h);
        ctx.strokeStyle = '#6d5a68'; for (const y of S.laneY || []) { ctx.beginPath(); ctx.moveTo(S.x, y); ctx.lineTo(S.x + S.w, y); ctx.stroke(); }
        const bp = S.beatPx || 180, off = ((S.scroll || 0) % bp + bp) % bp; ctx.strokeStyle = '#54434f';
        for (let x = S.x - off; x < S.x + S.w; x += bp) { ctx.beginPath(); ctx.moveTo(x, (S.laneY || [S.y])[0] - 20); ctx.lineTo(x, S.y + S.h); ctx.stroke(); }
        ctx.restore();
      });
      const one = (it) => {
        const s = it.s || '', p = s.split('.'), t = p[0] === 'thing' ? T[p[1]] : p[0] === 'snack' ? T.snack : null, k = it.k || 1, w = t ? t.w : p[0] === 'divider' ? 1700 : p[0] === 'finish' ? 240 : 24, h = t ? t.h : p[0] === 'divider' ? 56 : p[0] === 'finish' ? 420 : 24, foot = !!t || p[0] === 'finish';
        ctx.save(); if (it.strip >= 0) clipTo(it.strip); ctx.translate(it.x, it.y); ctx.rotate(it.a || 0); ctx.scale((it.fx || 1) * k * (it.kx || 1), k * (it.ky || 1)); ctx.globalAlpha = it.al == null ? 1 : it.al;
        ctx.fillStyle = it.tint ? hex(it.tint) : COL[p[1]] || COL[p[0]] || '#ff66cc'; ctx.strokeStyle = '#2f212b'; ctx.fillRect(-w / 2, foot ? -h : -h / 2, w, h); ctx.strokeRect(-w / 2, foot ? -h : -h / 2, w, h); ctx.restore();
      };
      const list = []; for (let i = 0; i < (stage.itemN || 0); i++) list.push(stage.items[i]);
      for (let L = 0; L <= 4; L++) {
        for (const it of list) if (it && (it.layer || 0) === L) one(it);
        for (const f of stage.figures || []) if ((f.layer == null ? 1 : f.layer) === L) { ctx.save(); if (f.strip >= 0) clipTo(f.strip); ctx.translate(f.x, f.y); const h = 150 * (f.scale || 1); ctx.fillStyle = `rgb(${catalog.PLAYER_COLORS[f.player || 0] || [208, 124, 132]})`; ctx.strokeStyle = '#2f212b'; ctx.fillRect(-28, -h, 56, h); ctx.strokeRect(-28, -h, 56, h); ctx.fillStyle = '#fff'; ctx.fillText(`${f.id} ${f.pose}`, 0, -h - 6); ctx.restore(); }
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
    race: null, stage: null, renderer: null, audio: null, ui: null, art: null, figures: null, game: null, mods: {},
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

  const noArt = { atlas: null, frames: {}, icons: {}, backdrop: async () => ({ layers: [], sky: null }), missing: true };
  app.art = noArt;
  if (artM && artM.bakeArt) { try { app.art = (await artM.bakeArt({ progress: (f, l) => progress(0.05 + 0.8 * f, l) })) || noArt; } catch (err) { console.error(`${TAG} the art did not bake`, err); } }
  progress(0.88, 'Waking the friends');

  if (params.get('render') !== 'debug' && renderM && renderM.createRenderer) {
    try { app.renderer = renderM.createRenderer(glCanvas, { art: app.art, quality: save.quality, figures: (gl) => (figureM && figureM.createFigures ? safe(() => figureM.createFigures(gl), 'createFigures') || null : null) }); } catch (err) { console.error(`${TAG} the renderer did not start`, err); }
  }
  if (!app.renderer) app.renderer = createDebugRenderer();
  app.figures = app.renderer.figures || null;
  if (app.figures && app.figures.stills && app.renderer.setStills) { try { app.stills = await app.figures.stills(); app.renderer.setStills(app.stills); } catch (err) { console.error(`${TAG} no stills`, err); } }
  progress(0.96, 'Tuning the band');

  const noAudio = { unlock() {}, handle() {}, music() {}, setVolume() {}, startSong: async () => {}, songTime: () => null, pauseSong() {}, resumeSong() {}, stopSong() {}, TRACKS: {}, volumes: {}, stats: {}, isStandIn: true };
  app.audio = (!params.has('mute') && audioM && audioM.createAudio && safe(() => audioM.createAudio(), 'createAudio')) || noAudio;
  for (const bus of ['music', 'fx']) safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume');
  app.setVolume = (bus, v) => { save.vol[bus] = clamp(v, 0, 1); safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume'); app.saveNow(); };
  app.setQuality = (q) => { save.quality = clamp(q | 0, 0, 2); setGLSize(); safe(() => app.renderer.setQuality(save.quality), 'renderer.setQuality'); app.saveNow(); still(); };
  const wake = () => safe(() => app.audio.unlock(), 'audio.unlock');
  for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, wake, true);
  const songTime = () => { if (MANUAL || !app.audio.songTime) return null; const t = safe(() => app.audio.songTime(), 'audio.songTime'); return typeof t === 'number' && isFinite(t) ? t : null; };
  /** The track of a song: the audio module's (the real tune's accents), or a plain one. */
  app.trackOf = (id) => { const T = (audioM && audioM.TRACKS) || app.audio.TRACKS || {}; const t = T[id]; return t && t.bpm && Array.isArray(t.accents) ? t : plainTrack(id); };

  const unveil = () => { veil.classList.add('gone'); setTimeout(() => { if (veil.classList.contains('gone')) veil.hidden = true; }, 600); };      // its fade does not run in a hidden tab: make sure it is gone
  /* ---- a race ---- */
  let gen = 0, musicOf = '', shown = false, overWait = 0;
  const music = (scene, extra) => { const k = scene + ':' + (extra || ''); if (k === musicOf) return; musicOf = k; safe(() => app.audio.music(scene, extra), 'audio.music'); };
  const newSeed = () => ((Math.random() * 0x7fffffff) | 0) || 1;
  const pick = (list, not) => { const l = list.filter((f) => f !== not); return l[(Math.random() * l.length) | 0]; };
  const point = (fig, name) => (app.figures && app.figures.point ? safe(() => app.figures.point(fig, name), 'figures.point') || null : null);

  /** start({ mode: 'one' | 'two' | 'solo', friends: [id, id], cpu, song, seed }). One player: the second runner is the computer (cpu 1..3). Solo, a fun run: there is no second runner at all. */
  app.start = async (o = {}) => {
    if (!gameM || !gameM.createRace) { fatal('The game itself did not load. Reload to try again.'); return null; }
    const mode = o.mode === 'two' || o.mode === 'solo' ? o.mode : 'one', solo = mode === 'solo', me = catalog.ANIMALS[o.friends && o.friends[0]] ? o.friends[0] : save.last.friend;
    const other = solo ? null : o.friends && catalog.ANIMALS[o.friends[1]] && o.friends[1] !== me ? o.friends[1] : mode === 'two' && save.last.friend2 !== me ? save.last.friend2 : pick(catalog.ANIMAL_IDS, me);
    const cpu = mode === 'one' ? clamp(o.cpu == null ? save.last.cpu : o.cpu | 0, 1, 3) : solo ? 0 : clamp(o.cpu | 0, 0, 3);
    const song = catalog.SONGS[o.song] ? o.song : catalog.SONGS[params.get('song')] ? params.get('song') : save.last.song, S = catalog.SONGS[song];
    const seed = o.seed || (params.has('seed') ? Number(params.get('seed')) | 0 || 1 : newSeed()), theme = catalog.THEMES[o.theme] ? o.theme : S.theme;
    const players = [{ friend: me, name: catalog.ANIMALS[me].name, cpu: 0 }]; if (!solo) players.push({ friend: other, name: catalog.ANIMALS[other].name, cpu });
    const my = ++gen, track = app.trackOf(song);
    let race, stage;
    try { race = gameM.createRace({ track, players, seed, level: S.level, solo }); } catch (err) { console.error(`${TAG} the race did not start`, err); fatal('That race would not start. Reload to try again.'); return null; }
    if (params.has('auto') && race.debug && race.debug.auto) safe(() => race.debug.auto(0, clamp(Number(params.get('auto')) | 0 || 2, 1, 3)), 'debug.auto');
    if (stageM && stageM.createStage) stage = safe(() => stageM.createStage({ race, players, theme, point }), 'createStage');
    if (!stage) stage = createFallbackStage({ race, theme });
    let backdrop = null; try { backdrop = await app.art.backdrop(theme); } catch (err) { console.error(`${TAG} no backdrop`, err); }
    if (my !== gen) return null;
    safe(() => app.audio.stopSong(), 'audio.stopSong'); music('play', song);
    app.race = race; app.stage = stage; app.backdrop = backdrop; app.paused = false; shown = false; overWait = 0; pressBase = null;
    app.game = { mode, players, friends: solo ? [me] : [me, other], cpu, song, seed, theme, track };
    Object.assign(save.last, { friend: me, mode, song }); if (mode === 'two') save.last.friend2 = other; else if (!solo) save.last.cpu = cpu; save.played++; app.saveNow();
    safe(() => app.renderer.setLevel(stage, backdrop), 'renderer.setLevel');
    app.screen = 'play'; ui('show', 'play', app.game);
    unveil();
    still(); kick();
    if (!MANUAL) { try { await app.audio.startSong(song); } catch (err) { console.error(`${TAG} the song did not start`, err); } }      // from here audio.songTime() runs (count-in first); if it does not, main's own clock does
    return race;
  };
  app.again = () => (app.game ? app.start({ mode: app.game.mode, friends: app.game.friends, cpu: app.game.cpu, song: app.game.song }) : null);
  app.menu = (screen = 'title') => { gen++; safe(() => app.audio.stopSong(), 'audio.stopSong'); app.race = null; app.stage = null; app.game = null; app.paused = false; app.screen = screen; ui('show', screen); music('title'); if (!app.ui) { veil.hidden = false; veil.classList.remove('gone'); } still(); };
  app.pause = (on = !app.paused) => {
    if (!app.race || (app.screen !== 'play' && app.screen !== 'pause')) return; app.paused = !!on; app.screen = on ? 'pause' : 'play';
    safe(() => (on ? app.audio.pauseSong() : app.audio.resumeSong()), 'audio.pauseSong'); ui('show', on ? 'pause' : 'play', app.game); kick();
  };
  /** A key or a finger went down. `stamp`: the event's own timeStamp (milliseconds, performance.now's clock), so the rhythm is judged by when it happened, not when the frame got to it. */
  let pressBase = null;      // { at: performance.now() of the last tick, time: race.time then }
  app.press = (p, key, stamp) => {
    const r = app.race; if (!r || app.paused || app.screen !== 'play') return;
    let t, heard = null;
    // The exact moment of the press on the song's own clock, if the audio module can tell (after a stall the race lags the song for a moment; the press should not)
    if (!MANUAL && typeof stamp === 'number' && stamp > 0 && app.audio.songTime && app.audio.songTime.length > 0) { const q = safe(() => app.audio.songTime(stamp), 'audio.songTime(stamp)'); if (typeof q === 'number' && isFinite(q)) heard = q; }
    if (heard != null) t = clamp(heard, r.time - 0.25, r.time + 0.1) + save.offset / 1000;
    else if (pressBase && typeof stamp === 'number' && stamp > 0) t = pressBase.time + clamp((stamp - pressBase.at) / 1000, -0.25, 0.1) + save.offset / 1000;
    else t = r.time + save.offset / 1000;
    safe(() => r.press(p, key, t), 'race.press');
  };
  app.skip = () => { const s = app.stage; if (s && s.skip && s.state && s.state.busy) safe(() => s.skip(), 'stage.skip'); };

  function raceOver(r) {
    const g = app.game, st = r.state, won = st.winner === 0, me = r.runners[0] || {};
    const b = save.best[g.song] || (save.best[g.song] = { won: 0, clean: 0, streak: 0 });
    if (g.mode === 'one') { if (won) b.won = Math.max(b.won, g.cpu); b.clean = Math.max(b.clean, me.clean | 0); b.streak = Math.max(b.streak, me.best | 0); app.saveNow(); }
    let solo; if (g.mode === 'solo') {      // a fun run keeps a book of its own: the best of each number, and which of them are new
      const was = b.solo || { score: 0, clean: 0, streak: 0 }, now = { score: me.score | 0, clean: me.clean | 0, streak: me.best | 0 }, fresh = {}; b.solo = {};
      for (const k in now) { fresh[k] = now[k] > was[k]; b.solo[k] = Math.max(was[k], now[k]); } solo = { best: b.solo, fresh }; app.saveNow();
    }
    app.screen = 'result'; overAt = app.time;
    app.result = { mode: g.mode, players: g.players, friends: g.friends, song: g.song, cpu: g.cpu, winner: st.winner, won, gap: st.gap, runners: r.runners.map((q) => ({ clean: q.clean | 0, near: q.near | 0, off: q.off | 0, best: q.best | 0, trips: q.trips | 0, slips: q.slips | 0, splats: q.splats | 0, thrown: q.thrown | 0, hits: q.hits | 0, snacks: q.snacks | 0, score: q.score | 0, finishBeat: q.finishBeat })), best: b, ...(solo && { solo }) };
    ui('show', 'result', app.result); music('result', won || g.mode === 'two' ? 'won' : 'lost');
  }

  /* ---- one tick of the game, and one picture ---- */
  const evs = [];
  function logic(dt) {
    const r = app.race, s = app.stage; if (!r || !s || app.paused) return;
    safe(() => r.step(dt), 'race.step');
    pressBase = { at: now(), time: r.time };
    safe(() => s.step(dt), 'stage.step');
    evs.length = 0; for (const e of r.events || NONE) evs.push(e); for (const e of s.events || NONE) evs.push(e);
    safe(() => app.audio.handle(evs, r, s), 'audio.handle');
    if (evs.length) ui('handle', evs, r, s);
    const st = r.state || {}, busy = !!(s.state && s.state.busy);
    if (st.phase === 'over' && !shown) { overWait += dt; if ((!busy && overWait > 0.6) || overWait > 14) { shown = true; raceOver(r); } }
  }
  let drawMs = 0;
  function draw(dt) {
    const s = app.stage, r = app.race, v = app.view, t0 = now();
    octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, overlay.width, overlay.height);
    octx.setTransform(v.scale * v.dpr, 0, 0, v.scale * v.dpr, 0, 0);            // from here on the 2D canvas is in sheet units
    if (s) {
      if (app.renderer.isStandIn) safe(() => app.renderer.draw(s, octx), 'debug draw'); else safe(() => app.renderer.draw(s, app.time, dt), 'renderer.draw');
      if (app.screen === 'play' || app.screen === 'pause' || app.screen === 'result') { ui('update', r, s, dt); octx.save(); ui('overlay', octx, r, s, v); octx.restore(); }
      if (!app.ui) fallbackHud(r);
    }
    drawMs += (now() - t0 - drawMs) * 0.1;
  }
  function fallbackHud(r) {      // no UI module: enough words to play by
    const st = r.state || {}, q = r.runners || []; octx.save(); octx.font = '600 22px system-ui'; octx.fillStyle = '#fff'; octx.textAlign = 'left';
    octx.fillText(`${st.phase}  beat ${(r.beat || 0).toFixed(1)}  gap ${st.gap}  gut ${q.map((a) => (a ? (a.gut || 0).toFixed(2) : '?')).join(' / ')}  streak ${q.map((a) => (a ? a.streak : '?')).join(' / ')}   up/down, space jumps, right boosts, left drops`, 20, 34);
    octx.restore();
  }

  let fpsT = 0, fpsN = 0, stat = null, late = 0;
  if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  /* The loop (HEAT, at the top of this file). moving(): is there anything on the sheet that moves? With the result up, the stage goes on while it is busy and a few seconds more. */
  const moving = () => !!app.race && !!app.stage && !app.paused && (app.screen === 'play' || (app.screen === 'result' && app.time - overAt < (app.stage.state && app.stage.state.busy ? 20 : REST_AFTER)));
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
    const r = app.race;
    if (r && !app.paused) {
      // The song is the clock: step the race up to where the sound is. With no song running, count time ourselves.
      const T = songTime(); let d = dt;
      if (T != null) {
        d = T - r.time; late = d;
        // The picture stood still for a while (a busy machine, a covered window) and the song ran on: do not race after it at six times the speed, put the song back where the race is
        if (d > 0.4 && r.state.phase !== 'over' && app.audio.seatSong && safe(() => app.audio.seatSong(r.time), 'audio.seatSong')) d = Math.min(dt, 0.05);
        else d = clamp(d, 0, 0.1);
      }
      if (d > 0) logic(d);
    }
    draw(dt);
    if (stat) { fpsN++; fpsT += dt; if (fpsT > 0.5) { const s = app.stage; stat.textContent = `${Math.round(fpsN / fpsT)} fps  draw ${drawMs.toFixed(1)} ms  ${r ? `${r.state.phase} beat ${r.beat.toFixed(2)} clock ${songTime() == null ? 'own' : 'song ' + (late * 1000).toFixed(0) + ' ms'} items ${s.itemN}` : app.screen}`; fpsN = fpsT = 0; } }
  }
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { app.time += STEP; logic(STEP); } draw(STEP * n); return app.race ? app.race.state.phase : app.screen; };
  app.bench = (n = 120) => { let a = 0, b = 0, worst = 0; for (let i = 0; i < n; i++) { const t0 = now(); app.time += STEP; logic(STEP); const t1 = now(); draw(STEP); if (app.renderer.gl) app.renderer.gl.finish(); const t2 = now(); a += t1 - t0; b += t2 - t1; worst = Math.max(worst, t2 - t1); } return { frames: n, simMs: +(a / n).toFixed(3), drawMs: +(b / n).toFixed(3), worstDrawMs: +worst.toFixed(1) }; };

  /* ---- input. With a UI, keys and fingers are the UI's (js/ui/input.js): main only hands it every keydown and keyup through ui.key(e).
     With no UI at all, a bare keyboard so the rules can be played ---- */
  const bare = (code) => { for (let p = 0; p < 2; p++) for (const k in catalog.KEYS[p]) if (catalog.KEYS[p][k] === code) return [app.game && app.game.mode !== 'two' ? 0 : p, k]; if (!app.game || app.game.mode !== 'two') for (const k in catalog.KEYS_SOLO) if (catalog.KEYS_SOLO[k] === code) return [0, k]; return null; };
  const onKey = (down) => (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (app.ui) { if (app.ui.key && safe(() => app.ui.key(e), 'ui.key') === true) e.preventDefault(); return; }
    if (!down) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { app.pause(); return; }
    if (app.stage && app.stage.state && app.stage.state.busy) { app.skip(); return; }
    const hit = bare(e.code); if (!hit || e.repeat) return; e.preventDefault(); app.press(hit[0], hit[1], e.timeStamp);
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
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { still(); return; } if (app.screen === 'play' && !MANUAL) app.pause(true); });
  glCanvas.addEventListener('webglcontextrestored', () => setTimeout(still, 80));      // the picture was lost while it stood still (the renderer has built itself again by now)

  /* ---- go ---- */
  progress(1, 'Ready');
  if (!app.ui || params.has('start') || params.has('auto')) {
    const f = (params.get('f') || '').split(',').filter((id) => catalog.ANIMALS[id]);
    await app.start({ mode: params.get('mode') || 'one', friends: f, cpu: params.has('cpu') ? Number(params.get('cpu')) | 0 : undefined, song: params.get('song') || undefined });
  } else { app.screen = 'title'; ui('show', 'title'); music('title'); unveil(); }
  if (!app.race && !app.ui) { veil.hidden = false; veil.classList.remove('gone'); if (veilLine) veilLine.textContent = 'Still being built. Come back in a bit.'; }
  kick();
}

boot().catch((err) => { console.error(err); fatal('The Runs could not start. ' + (err && err.message ? err.message : '')); });
