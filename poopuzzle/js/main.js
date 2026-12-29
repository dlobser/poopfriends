// Backed Up: boot, the save, the app object, the frame loop (CONTRACT.md section 7). Every module is `js/<name>/index.js`.
// A module that is missing or throws is replaced by a stand-in, so the rest still runs.
//   ?manual        no animation loop: call app.step(n) yourself (tests; a hidden tab throttles rAF)
//   ?start         straight into a match      &mode=one|two   &f=rabbit,cow   &cpu=0..3 (the second player)   &seed=<n>   &theme=<id>   &rung=<n>
//   ?auto[=1..3]   the computer plays the first player's side as well
//   ?fresh         ignore the save and save nothing        ?mute   no sound        ?q=0|1|2   picture quality
//   ?render=debug  outlines on the 2D canvas instead of the real renderer (also what you get if it fails)
//   ?debug         a stats line in the corner
//
// HEAT (the owner, 2026-12-29, about another game: "my phone got hotter than i wanted to"). The frame loop does no more than it has to:
//   - it only runs while a match is being played, and for a few seconds after its result has come up;
//   - paused, or with the result up and the stage at rest: one last picture, then no frames at all until play goes on. The menus draw nothing;
//   - it draws at most 60 times a second, also on a 120 Hz screen (the game itself has always gone in sixtieths of a second);
//   - whatever changes a picture that is standing still draws it once itself: still().
import * as catalog from './core/catalog.js';

const VIEW = catalog.VIEW, BOARD = catalog.BOARD, MATCH = catalog.MATCH, STEP = 1 / 60, SAVE_KEY = 'poopuzzle.save', TAG = '[poopuzzle]';
const params = new URLSearchParams(location.search);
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
  // ladder[friend]: how many of that friend's opponents have been beaten. keys: null (the catalog's) or what the settings screen saved
  const s = { v: 1, ladder: {}, vol: { music: 0.6, fx: 0.8 }, quality: 1, keys: null, seen: {}, last: { friend: 'rabbit', friend2: 'cow', mode: 'one' }, played: 0 };
  if (NOSAVE) return s;
  try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (v && typeof v === 'object') {
      if (v.ladder && typeof v.ladder === 'object') for (const f of catalog.ANIMAL_IDS) if (Number.isFinite(+v.ladder[f])) s.ladder[f] = clamp(v.ladder[f] | 0, 0, MATCH.ladder.length);
      if (v.vol) for (const k in s.vol) if (isFinite(v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1);
      if (isFinite(v.quality)) s.quality = clamp(v.quality | 0, 0, 2);
      if (v.keys && typeof v.keys === 'object') s.keys = v.keys;
      if (v.seen && typeof v.seen === 'object') s.seen = v.seen;
      if (v.last && typeof v.last === 'object') { if (catalog.ANIMALS[v.last.friend]) s.last.friend = v.last.friend; if (catalog.ANIMALS[v.last.friend2]) s.last.friend2 = v.last.friend2; if (v.last.mode === 'two') s.last.mode = 'two'; }
      if (isFinite(v.played)) s.played = v.played | 0;
    }
  } catch { /* private mode, or a save that is not ours */ }
  return s;
}

/* ------------------------------------------------------------------ stand-ins: a stage that only shows the boards, and a picture in outlines */
/** If the stage module is missing: the two wells as plain cells, so the rules can still be played and judged. */
function createFallbackStage({ match }) {
  const items = [], st = { items, itemN: 0, fx: { bands: [], dots: { n: 0, xy: new Float32Array(0) }, parts: [], partN: 0, texts: [] }, figures: [], fluids: [], events: [],
    state: { busy: false, scene: 'play' }, theme: 'bathroom', cam: { x: 800, y: 450, zoom: 1 }, W: 1600, H: 900, layout: null, isStandIn: true };
  const put = (s, x, y, k, al) => { const it = items[st.itemN] || (items[st.itemN] = {}); st.itemN++; it.s = s; it.x = x; it.y = y; it.a = 0; it.k = k; it.fx = 1; it.al = al; it.tint = 0; it.dmg = 0; it.glow = 0; it.layer = 1; };
  const name = (v) => (v >= 1 && v <= 5 ? 'food.' + catalog.FOOD_IDS[v - 1] : v === catalog.CELL.crust ? 'crust' : v === catalog.CELL.cube ? 'cube' : 'cube.cracked');
  st.resize = () => {
    const up = VIEW.h > VIEW.w, cell = up ? Math.min(64, (VIEW.h - 200) / 26) : 60, w = cell * BOARD.cols, h = cell * BOARD.rows;
    st.W = VIEW.w; st.H = VIEW.h; st.cam.x = VIEW.w / 2; st.cam.y = VIEW.h / 2;
    const wells = up ? [{ x: (VIEW.w - w) / 2, y: VIEW.h - h - 60, cell, w, h }, { x: (VIEW.w - w) / 2, y: 60, cell, w, h }] : [{ x: 180, y: 110, cell, w, h }, { x: VIEW.w - 180 - w, y: 110, cell, w, h }];
    st.layout = { upright: up, wells, portraits: [], next: [], tanks: [], pips: [], names: [] };
  };
  st.skip = () => {};
  st.step = () => {
    st.itemN = 0; st.events.length = 0;
    (match.boards || []).forEach((b, p) => {
      const W = st.layout.wells[p], k = W.cell / 64; if (!b || !b.cells) return;
      put('well.back', W.x + W.w / 2, W.y + W.h / 2, k, 1);
      for (let r = 0; r < b.rows; r++) for (let c = 0; c < b.cols; c++) { const v = b.cells[r * b.cols + c]; if (v) put(name(v), W.x + (c + 0.5) * W.cell, W.y + W.h - (r + 0.5) * W.cell, k, 1); }
      const q = b.pair; if (q) { const d = [[0, 1], [1, 0], [0, -1], [-1, 0]][q.rot & 3]; put(name(q.a), W.x + (q.col + 0.5) * W.cell, W.y + W.h - (q.row + 0.5) * W.cell, k, 1); put(name(q.b), W.x + (q.col + d[0] + 0.5) * W.cell, W.y + W.h - (q.row + d[1] + 0.5) * W.cell, k, 1); }
    });
  };
  st.resize();
  return st;
}

function createDebugRenderer() {
  const SIZE = { food: { r: 28 }, link: { w: 30, h: 34 }, crust: { w: 60, h: 60 }, cube: { w: 60, h: 60 }, ghost: { r: 25, ring: 1 }, 'well.back': { w: 384, h: 768 }, 'well.wall': { w: 40, h: 800 }, 'well.floor': { w: 464, h: 70, top: 1 }, 'well.rim': { w: 464, h: 44 },
    tank: { w: 300, h: 90 }, nozzle: { w: 60, h: 50 }, frame: { w: 300, h: 340, ring: 1 }, 'frame.back': { w: 250, h: 290 }, nextbox: { w: 110, h: 250, ring: 1 }, pip: { r: 22 }, eyes: { w: 70, h: 34 }, star: { r: 22 } };
  const COL = { food: '#f0227a', link: '#f0227a', crust: '#8a5a2c', cube: '#6b4424', 'well.back': '#2c2330', 'well.wall': '#8a7f8c', 'well.floor': '#8a7f8c', 'well.rim': '#a89fa8', tank: '#56c8c2', nozzle: '#56c8c2', frame: '#e9ddc6', 'frame.back': '#4f4350', nextbox: '#e9ddc6', pip: '#f4eee0', eyes: '#111', ghost: '#fff' };
  const foodCol = (s) => { const f = catalog.FOOD[s.split('.')[1]]; return f ? `rgb(${f.color})` : null; };
  const sizeOf = (s) => SIZE[s] || SIZE[s.split('.').slice(0, 2).join('.')] || SIZE[s.split('.')[0]] || null;
  let fcv = null;
  return {
    isStandIn: true, stats: { ms: 0 }, figures: null,
    setLevel() {}, setStills() {}, setQuality() {}, resize() {},
    draw(stage, ctx) {
      ctx.save(); ctx.fillStyle = '#3a2d38'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
      ctx.lineWidth = 2; ctx.font = '12px monospace'; ctx.textAlign = 'center';
      const one = (it) => {
        const s = it.s || '', sz = sizeOf(s), k = it.k || 1; ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a || 0); ctx.scale((it.fx || 1) * k, k);
        ctx.globalAlpha = it.al == null ? 1 : it.al; const col = it.tint ? '#' + it.tint.toString(16).padStart(6, '0') : foodCol(s) || COL[s] || COL[s.split('.')[0]] || '#ff66cc';
        ctx.strokeStyle = '#2f212b'; ctx.fillStyle = col;
        if (!sz) { ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill(); }
        else if (sz.r) { ctx.beginPath(); ctx.arc(0, 0, sz.r, 0, 7); if (sz.ring) { ctx.strokeStyle = col; ctx.stroke(); } else { ctx.fill(); ctx.stroke(); } }
        else { const y0 = sz.top ? 0 : -sz.h / 2; if (sz.ring) { ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.strokeRect(-sz.w / 2, y0, sz.w, sz.h); } else { ctx.fillRect(-sz.w / 2, y0, sz.w, sz.h); ctx.strokeRect(-sz.w / 2, y0, sz.w, sz.h); } }
        ctx.restore();
      };
      const fluid = (f) => {
        if (!f || !f.data || !f.cols) return; fcv = fcv || document.createElement('canvas'); if (fcv.width !== f.cols || fcv.height !== f.rows) { fcv.width = f.cols; fcv.height = f.rows; }
        const c = fcv.getContext('2d'), im = c.createImageData(f.cols, f.rows), col = f.color || [100, 66, 34];
        for (let i = 0; i < f.cols * f.rows; i++) { const o = i * 4; im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = f.data[i] >= 128 ? 235 : 0; }
        c.putImageData(im, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(fcv, f.x, f.y, f.w, f.h);
      };
      const list = []; for (let i = 0; i < (stage.itemN || 0); i++) list.push(stage.items[i]);
      list.sort((a, b) => (a.layer || 0) - (b.layer || 0));
      const fluids = stage.fluids || [];
      for (let L = 0; L <= 4; L++) {
        for (const it of list) if (it && (it.layer || 0) === L) one(it);
        if (L === 1) for (const f of stage.figures || []) { ctx.save(); ctx.translate(f.x, f.y); const h = 150 * (f.scale || 1); ctx.fillStyle = '#d07c84'; ctx.strokeStyle = '#2f212b'; ctx.fillRect(-30, -h, 60, h); ctx.strokeRect(-30, -h, 60, h); ctx.fillStyle = '#fff'; ctx.fillText(`${f.id} ${f.pose}`, 0, -h - 6); ctx.restore(); }
        for (const f of fluids) if (f && (f.layer == null ? 2 : f.layer) === L) fluid(f);
      }
      const fx = stage.fx || {};
      for (let i = 0; i < (fx.partN || 0); i++) { const p = fx.parts[i]; ctx.globalAlpha = p.al == null ? 1 : p.al; ctx.fillStyle = p.tint ? '#' + p.tint.toString(16).padStart(6, '0') : '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 5 * (p.k || 1), 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
      for (const b of fx.bands || []) { ctx.strokeStyle = '#' + (b.color || 0x46203f).toString(16).padStart(6, '0'); ctx.lineWidth = b.w || 6; ctx.beginPath(); ctx.moveTo(b.x0, b.y0); ctx.lineTo(b.x1, b.y1); ctx.stroke(); }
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

  const app = {
    catalog, params, save, debug: DEBUG, manual: MANUAL,
    match: null, stage: null, renderer: null, audio: null, ui: null, art: null, figures: null, game: null, mods: {},
    screen: 'loading', paused: false, time: 0,
    view: { left: 0, top: 0, width: 0, height: 0, scale: 1, dpr: 1, upright: false },     // the sheet in CSS px; scale = CSS px per sheet unit; upright: the sheet is 900 wide and taller than that
  };
  window.app = app;
  app.saveNow = () => { if (NOSAVE) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(app.save)); } catch { /* private mode */ } };
  let alive = false, last = 0, due = 0, drawnAt = 0, overAt = 0;      // the frame loop (below): is it running, when it last drew, when the result came up (app.time)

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
    if (changed) { setGLSize(); if (app.renderer && app.renderer.resize) safe(() => app.renderer.resize(), 'renderer.resize'); if (app.stage && app.stage.resize) safe(() => app.stage.resize(), 'stage.resize'); }
    if (app.ui && app.ui.resize) safe(() => app.ui.resize(), 'ui.resize');
    if (app.stage) still();
  }
  window.addEventListener('resize', layout); layout();
  app.toSheet = (e) => [(e.clientX - app.view.left) / app.view.scale, (e.clientY - app.view.top) / app.view.scale];      // a pointer event, in sheet units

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

  const noAudio = { unlock() {}, handle() {}, music() {}, setVolume() {}, volumes: {}, stats: {}, isStandIn: true };
  app.audio = (!params.has('mute') && audioM && audioM.createAudio && safe(() => audioM.createAudio(), 'createAudio')) || noAudio;
  for (const bus of ['music', 'fx']) safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume');
  app.setVolume = (bus, v) => { save.vol[bus] = clamp(v, 0, 1); safe(() => app.audio.setVolume(bus, save.vol[bus]), 'audio.setVolume'); app.saveNow(); };
  app.setQuality = (q) => { save.quality = clamp(q | 0, 0, 2); setGLSize(); safe(() => app.renderer.setQuality(save.quality), 'renderer.setQuality'); app.saveNow(); still(); };
  const wake = () => safe(() => app.audio.unlock(), 'audio.unlock');
  for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, wake, true);       // a finger only counts as a gesture (and may start sound) when it lifts

  /* ---- a match ---- */
  let gen = 0, musicOf = '', roundSeen = false, roundWait = 0, shown = false, tally = null;
  const music = (scene, theme) => { const k = scene + ':' + (theme || ''); if (k === musicOf) return; musicOf = k; safe(() => app.audio.music(scene, theme), 'audio.music'); };
  const newSeed = () => ((Math.random() * 0x7fffffff) | 0) || 1;
  const pick = (list, not) => { const l = list.filter((f) => f !== not); return l[(Math.random() * l.length) | 0]; };
  /** The friends a one-player ladder meets, in order: everybody but the player's own. */
  app.ladderOf = (friend) => MATCH.ladder.map((f, i) => ({ friend: f, cpu: MATCH.ladderCpu[i] || 2 })).filter((o) => o.friend !== friend);
  const point = (fig, name) => (app.figures && app.figures.point ? safe(() => app.figures.point(fig, name), 'figures.point') || null : null);

  /** start({ mode: 'one' | 'two', friends: [id, id], cpu, rung, seed, theme }). One player: `rung` picks the opponent from the ladder (default: the first not beaten). */
  app.start = async (o = {}) => {
    if (!gameM || !gameM.createMatch) { fatal('The game itself did not load. Reload to try again.'); return null; }
    const mode = o.mode === 'two' ? 'two' : 'one', me = catalog.ANIMALS[o.friends && o.friends[0]] ? o.friends[0] : save.last.friend;
    let other = o.friends && catalog.ANIMALS[o.friends[1]] ? o.friends[1] : null, cpu = 0, rung = -1;
    if (mode === 'one') {
      const ladder = app.ladderOf(me);
      if (other && o.rung == null) cpu = clamp(o.cpu == null ? 2 : o.cpu | 0, 1, 3);
      else { rung = clamp(o.rung == null ? Math.min(save.ladder[me] || 0, ladder.length - 1) : o.rung | 0, 0, ladder.length - 1); other = ladder[rung].friend; cpu = o.cpu ? clamp(o.cpu | 0, 1, 3) : ladder[rung].cpu; }
    } else { other = other || save.last.friend2 || pick(catalog.ANIMAL_IDS, me); cpu = clamp(o.cpu | 0, 0, 3); }
    const seed = o.seed || (params.has('seed') ? Number(params.get('seed')) | 0 || 1 : newSeed());
    const theme = catalog.THEMES[o.theme] ? o.theme : catalog.THEMES[params.get('theme')] ? params.get('theme') : rung >= 0 ? MATCH.places[rung % MATCH.places.length] : pick(MATCH.places);
    const players = [{ friend: me, name: catalog.ANIMALS[me].name, cpu: 0 }, { friend: other, name: catalog.ANIMALS[other].name, cpu }];
    const my = ++gen;
    let match, stage;
    try { match = gameM.createMatch({ players, seed, colours: cpu >= 3 && mode === 'one' ? 5 : 4, wins: MATCH.wins }); } catch (err) { console.error(`${TAG} the match did not start`, err); fatal('That match would not start. Reload to try again.'); return null; }
    if (params.has('auto') && match.debug && match.debug.auto) safe(() => match.debug.auto(0, clamp(Number(params.get('auto')) | 0 || 2, 1, 3)), 'debug.auto');
    if (stageM && stageM.createStage) stage = safe(() => stageM.createStage({ match, players, theme, point }), 'createStage');
    if (!stage) stage = createFallbackStage({ match });
    let backdrop = null; try { backdrop = await app.art.backdrop(theme); } catch (err) { console.error(`${TAG} no backdrop`, err); }
    if (my !== gen) return null;
    app.match = match; app.stage = stage; app.backdrop = backdrop; app.paused = false; roundSeen = false; shown = false;
    app.game = { mode, players, friends: [me, other], cpu, rung, seed, theme, ladder: mode === 'one' ? app.ladderOf(me) : null };
    tally = { rounds: [], sent: [0, 0], best: [0, 0], score: [0, 0], cleared: [0, 0] };
    save.last.friend = me; save.last.mode = mode; if (mode === 'two') save.last.friend2 = other; save.played++; app.saveNow();
    safe(() => app.renderer.setLevel(stage, backdrop), 'renderer.setLevel');
    app.screen = 'play'; ui('show', 'play', app.game); music('play', theme);
    veil.classList.add('gone');
    still(); kick();
    return match;
  };
  app.rematch = () => (app.game ? app.start({ mode: app.game.mode, friends: app.game.friends, cpu: app.game.cpu, rung: app.game.rung >= 0 ? app.game.rung : undefined, theme: app.game.theme }) : null);
  app.nextRung = () => { const g = app.game; if (!g || g.rung < 0 || g.rung + 1 >= g.ladder.length) return app.menu(); return app.start({ mode: 'one', friends: [g.friends[0]], rung: g.rung + 1 }); };
  app.menu = (screen = 'title') => { gen++; app.match = null; app.stage = null; app.game = null; app.paused = false; app.screen = screen; ui('show', screen); music('title'); if (!app.ui) veil.classList.remove('gone'); still(); };
  app.pause = (on = !app.paused) => { if (!app.match || (app.screen !== 'play' && app.screen !== 'pause')) return; app.paused = !!on; app.screen = on ? 'pause' : 'play'; ui('show', on ? 'pause' : 'play', app.game); kick(); };
  app.press = (p, key, down) => { const m = app.match; if (!m || (down && (app.paused || app.screen !== 'play'))) return; safe(() => m.press(p, key, !!down), 'match.press'); };      // a key let go always reaches the match, or it would stay held into the next round
  app.skip = () => { const s = app.stage; if (s && s.skip && s.state && s.state.busy) safe(() => s.skip(), 'stage.skip'); };

  /** A round has just ended: add it to the match's totals (the boards are wiped by the next round). */
  function endOfRound(m) {
    const st = m.state; tally.rounds.push(st.winner);
    (m.boards || []).forEach((b, p) => { if (!b) return; tally.sent[p] += b.sent || 0; tally.score[p] += b.score || 0; tally.cleared[p] += b.cleared || 0; tally.best[p] = Math.max(tally.best[p], b.best || 0); });
  }
  function matchOver(m) {
    const g = app.game, st = m.state, won = st.champion === 0;
    let hasNext = false;
    if (g.mode === 'one' && g.rung >= 0) { if (won) { save.ladder[g.friends[0]] = Math.max(save.ladder[g.friends[0]] || 0, g.rung + 1); app.saveNow(); } hasNext = won && g.rung + 1 < g.ladder.length; }
    app.screen = 'result'; overAt = app.time;
    app.result = { mode: g.mode, players: g.players, friends: g.friends, rung: g.rung, ladder: g.ladder, champion: st.champion, wins: (st.wins || [0, 0]).slice(), won, hasNext, top: g.mode === 'one' && won && g.rung >= 0 && !hasNext, ...tally };
    ui('show', 'result', app.result); music('result', won || g.mode === 'two' ? 'won' : 'lost');
  }

  /* ---- one tick of the game, and one picture ---- */
  const evs = [];
  function logic() {
    const m = app.match, s = app.stage; if (!m || !s || app.paused) return;
    safe(() => m.step(STEP), 'match.step');
    safe(() => s.step(STEP), 'stage.step');
    evs.length = 0; for (const e of m.events || NONE) evs.push(e); for (const e of s.events || NONE) evs.push(e);
    safe(() => app.audio.handle(evs, m, s), 'audio.handle');      // every step, even with nothing new: hums run on it
    if (evs.length) ui('handle', evs, m, s);
    const st = m.state || {}, busy = !!(s.state && s.state.busy);
    if (st.phase === 'roundover') {
      if (!roundSeen) { roundSeen = true; roundWait = 1; endOfRound(m); }
      roundWait -= STEP;
      if (roundWait <= 0 && !busy) { roundSeen = false; safe(() => m.next(), 'match.next'); }
    } else if (st.phase === 'over' && !busy && !shown) { shown = true; matchOver(m); }
  }
  let drawMs = 0;
  function draw(dt) {
    const s = app.stage, m = app.match, v = app.view, t0 = now();
    octx.setTransform(1, 0, 0, 1, 0, 0); octx.clearRect(0, 0, overlay.width, overlay.height);
    octx.setTransform(v.scale * v.dpr, 0, 0, v.scale * v.dpr, 0, 0);            // from here on the 2D canvas is in sheet units
    if (s) {
      if (app.renderer.isStandIn) safe(() => app.renderer.draw(s, octx), 'debug draw'); else safe(() => app.renderer.draw(s, app.time, dt), 'renderer.draw');
      if (app.screen === 'play' || app.screen === 'pause' || app.screen === 'result') { ui('update', m, s, dt); octx.save(); ui('overlay', octx, m, s, v); octx.restore(); }
      if (!app.ui) fallbackHud(m);
    }
    drawMs += (now() - t0 - drawMs) * 0.1;
  }
  function fallbackHud(m) {      // no UI module: enough words to play by
    const st = m.state || {}, b = m.boards || []; octx.save(); octx.font = '600 22px system-ui'; octx.fillStyle = '#fff'; octx.textAlign = 'left';
    octx.fillText(`${st.phase}  round ${st.round}  wins ${(st.wins || []).join('-')}   tanks ${b.map((q) => (q ? q.tank : '?')).join(' / ')}   arrows + space, Z turns`, 20, 34);
    octx.restore();
  }

  let acc = 0, fpsT = 0, fpsN = 0, stat = null;
  if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  /* The loop (HEAT, at the top of this file). moving(): is there anything on the sheet that moves? With the result up, the stage goes on while it is busy (the champion's turn) and a few seconds more. */
  const moving = () => !!app.match && !!app.stage && !app.paused && (app.screen === 'play' || (app.screen === 'result' && app.time - overAt < (app.stage.state && app.stage.state.busy ? 20 : REST_AFTER)));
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
    if (stat) { fpsN++; fpsT += dt; if (fpsT > 0.5) { const m = app.match, s = app.stage; stat.textContent = `${Math.round(fpsN / fpsT)} fps  draw ${drawMs.toFixed(1)} ms  ${m ? `${m.state.phase} items ${s.itemN} parts ${s.fx ? s.fx.partN : 0}` : app.screen}`; fpsN = fpsT = 0; } }
  }
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { app.time += STEP; logic(); } draw(STEP * n); return app.match ? app.match.state.phase : app.screen; };
  app.bench = (n = 120) => { let a = 0, b = 0, worst = 0; for (let i = 0; i < n; i++) { const t0 = now(); app.time += STEP; logic(); const t1 = now(); draw(STEP); if (app.renderer.gl) app.renderer.gl.finish(); const t2 = now(); a += t1 - t0; b += t2 - t1; worst = Math.max(worst, t2 - t1); } return { frames: n, simMs: +(a / n).toFixed(3), drawMs: +(b / n).toFixed(3), worstDrawMs: +worst.toFixed(1) }; };

  /* ---- input. With a UI, keys and fingers are the UI's (js/ui/input.js): main only hands it every keydown and keyup through ui.key(e).
     With no UI at all, a bare keyboard so the rules can be played: both hands of catalog.KEYS, and the arrows for the first player ---- */
  const bare = (code) => { for (let p = 0; p < 2; p++) for (const k in catalog.KEYS[p]) if (catalog.KEYS[p][k] === code) return [p, k]; if (!app.game || app.game.mode === 'one') for (const k in catalog.KEYS_SOLO) if (catalog.KEYS_SOLO[k] === code) return [0, k]; return null; };
  const onKey = (down) => (e) => {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (app.ui) { if (app.ui.key && safe(() => app.ui.key(e), 'ui.key') === true) e.preventDefault(); return; }
    if (down && (e.code === 'Escape' || e.code === 'KeyP')) { app.pause(); return; }
    if (down && app.stage && app.stage.state && app.stage.state.busy) { app.skip(); return; }
    const hit = bare(e.code); if (!hit || (down && e.repeat)) return; e.preventDefault(); app.press(hit[0], hit[1], down);
  };
  window.addEventListener('keydown', onKey(true)); window.addEventListener('keyup', onKey(false));
  glCanvas.addEventListener('contextmenu', (e) => e.preventDefault());
  // the page itself holds still: no menu on a long press, no page zoom (Safari has its own events for that), no pull-to-refresh. A slider still slides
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
    await app.start({ mode: params.get('mode') || 'one', friends: f, cpu: params.has('cpu') ? Number(params.get('cpu')) | 0 : undefined, rung: params.has('rung') ? Number(params.get('rung')) | 0 : undefined });
  } else { app.screen = 'title'; ui('show', 'title'); music('title'); veil.classList.add('gone'); }
  if (!app.match && !app.ui) { veil.classList.remove('gone'); if (veilLine) veilLine.textContent = 'Still being built. Come back in a bit.'; }
  kick();
}

boot().catch((err) => { console.error(err); fatal('Backed Up could not start. ' + (err && err.message ? err.message : '')); });
