// Pooraoke: the theatre. One picture pipeline (art, renderer, figures, show, words), used by both windows (CONTRACT.md 3.1).
// Owned by the main session. Every module is `js/<name>/index.js`; one that is missing or throws is replaced by a stand-in, so the
// rest still runs.
//
//   const theatre = await createTheatre({ sheet, glCanvas, wordCanvas, overlay, params, progress, quality })
//   theatre.setSettings(settings)          the show's settings (catalog.SETTINGS shape)
//   theatre.setSong(info | null, words, pulseData)      another song, or none. info: { id, title, artist, duration, seed, dj, by, kind }
//   theatre.setPulse(pulseData)            the song's measurements arrived
//   theatre.setClock({ t, playing, at, ended })         where the song is: `t` was true at Date.now() === `at`. Or:
//   theatre.clockFrom(() => ({ t, playing, ended }))    ask every frame (the control window: its audio is right here)
//   theatre.setInfo({ next, score, lost })  for the cards        theatre.setMouth(v)   the microphone's level, 0..1 (goes stale by itself)
//   theatre.cue(name)                      a CUES id
//   theatre.fit()                          the place for the picture changed
//   theatre.frame(dt) -> events            one frame: steps the show, draws. events: what the show did (valid until the next frame)
import * as catalog from './core/catalog.js';
import { castFor } from './core/pick.js';

const VIEW = catalog.VIEW, FORMATS = catalog.FORMATS, TAG = '[pooraoke]', NONE = Object.freeze([]);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), now = () => performance.now();
const load = async (path) => { try { return await import(path); } catch (err) { console.error(`${TAG} ${path} did not load`, err); return null; } };
let fails = 0;
const safe = (fn, what) => { try { return fn(); } catch (err) { if (fails++ < 16) console.error(`${TAG} ${what}`, err); return undefined; } };

/* ------------------------------------------------------------------ stand-ins */
/** No measurements: 120 a minute, a middling level. Also what a missing js/songs/pulse.js is replaced by. */
function guessPulse(data) {
  const beats = data && data.beats && data.beats.length > 1 ? data.beats : null, bpm = (data && data.bpm) || 120;
  return { at(t, out) { let b = t * bpm / 60; if (beats) { let i = 0; while (i < beats.length - 2 && beats[i + 1] <= t) i++; b = i + (t - beats[i]) / Math.max(0.05, beats[i + 1] - beats[i]); } out.beat = b; out.bpm = bpm; out.level = 0.5; out.bass = 0.4; out.energy = 1; out.hit = 0; out.measured = !!beats; return out; } };
}
/** The words, if js/lyrics is missing: plain .lrc lines in plain letters. */
function plainLyrics() {
  let lines = [];
  const find = (t) => { let i = -1; for (let k = 0; k < lines.length; k++) if (lines[k].t <= t) i = k; else break; return i; };
  return {
    isStandIn: true,
    load(w) { lines = []; if (!w || w.kind !== 'lrc' || !w.text) return; for (const raw of w.text.split(/\r?\n/)) { const m = /^\s*\[(\d+):(\d+(?:\.\d+)?)\](.*)$/.exec(raw); if (m) lines.push({ t: +m[1] * 60 + +m[2], text: m[3].replace(/<[^>]*>/g, '').trim() }); } lines.sort((a, b) => a.t - b.t); lines.forEach((l, i) => { l.end = Math.min(lines[i + 1] ? lines[i + 1].t : l.t + 5, l.t + Math.max(1, l.text.length * 0.13)); }); },
    at(t, out) { const i = find(t), l = lines[i], nx = lines.slice(i + 1).find((q) => q.text); out.hasWords = lines.length > 0; out.line = i; out.singing = !!(l && l.text && t < l.end); out.mouth = out.singing ? 0.5 + 0.5 * Math.sin(t * 18) : 0; out.wordsIn = out.singing ? 0 : nx ? nx.t - t : Infinity; out.idleFor = out.singing ? 0 : l ? Math.max(0, t - l.end) : t; out.first = lines.length ? lines[0].t : 0; out.last = lines.length ? lines[lines.length - 1].end : 0; return out; },
    draw(ctx, W, H, t, o) { const l = lines[find(t)]; if (!l || !l.text) return; const px = Math.round(H * 0.07 * (o.size || 1)); ctx.font = `900 ${px}px "Trebuchet MS", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.lineWidth = px * 0.22; ctx.lineJoin = 'round'; ctx.strokeStyle = '#2b1230'; ctx.fillStyle = '#f6ebd6'; const y = H * 0.04 + (H * 0.8) * (o.pos || 0); ctx.strokeText(l.text, W / 2, y); ctx.fillText(l.text, W / 2, y); },
    card(ctx, W, H, c) { const text = c.kind === 'title' ? `${c.title || ''}${c.artist ? '  ·  ' + c.artist : ''}` : c.kind === 'score' ? `${c.score}  ${c.rating || ''}` : c.kind === 'idle' ? 'Pooraoke: pick a song' : c.kind === 'lost' ? 'Waiting for the control window' : c.kind === 'paused' ? 'Paused' : c.kind === 'next' ? `Next: ${c.title || ''}` : c.title || ''; const px = Math.round(H * (c.kind === 'lost' || c.kind === 'paused' || c.kind === 'next' || c.kind === 'jukebox' ? 0.035 : 0.07)); ctx.save(); ctx.globalAlpha = clamp(c.al == null ? 1 : c.al, 0, 1); ctx.font = `900 ${px}px "Trebuchet MS", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const y = c.kind === 'lost' || c.kind === 'paused' || c.kind === 'next' || c.kind === 'jukebox' ? H * 0.94 : H * 0.42; ctx.fillStyle = 'rgba(30,12,34,.72)'; ctx.fillRect(0, y - px, W, px * 2); ctx.fillStyle = '#f6ebd6'; ctx.fillText(text, W / 2, y); ctx.restore(); },
  };
}
/** The show, if js/show is missing: the cast in a row, dancing the Studio's disco on the beat. Enough to see the page work. */
function plainShow() {
  const figures = [], st = { isStandIn: true, items: [], itemN: 0, fx: { bands: [], dots: { n: 0, xy: new Float32Array(0) }, parts: [], partN: 0, texts: [] }, figures, fluids: [], bubbles: [], cards: [], signs: [], events: [], light: { dim: 0, wash: [1, 1, 1], spot: null }, theme: 'club', cam: { x: VIEW.w / 2, y: VIEW.h / 2, zoom: 1 }, W: VIEW.w, H: VIEW.h, cast: { singer: null, dancers: [], set: 'club' } };
  let settings = catalog.SETTINGS, song = null;
  const cast = () => { const c = castFor(settings, song ? song.seed : 1, { dj: !!(song && song.dj) }); st.cast = c; st.theme = c.set; const ids = [c.singer, ...c.dancers].filter(Boolean); figures.length = 0; ids.forEach((id, i) => figures.push({ id, x: 0, y: 0, face: 1, turn: 1, pose: 'idle', poseT: 0, beat: 0, scale: 1, talk: 0, layer: 1, al: 1 })); st.resize(); };
  st.set = (s) => { settings = { ...catalog.SETTINGS, ...s }; cast(); };
  st.song = (info) => { song = info; cast(); };
  st.cue = () => {};
  st.resize = () => { st.W = VIEW.w; st.H = VIEW.h; st.cam.x = VIEW.w / 2; st.cam.y = VIEW.h * 0.56; st.cam.zoom = 1.25; const n = figures.length; figures.forEach((f, i) => { f.x = VIEW.w * (0.5 + (i - (n - 1) / 2) * 0.13); f.y = catalog.STAGE.floor * VIEW.h; f.scale = Math.min(VIEW.w, VIEW.h) / 900; }); };
  st.step = (dt, N) => { st.events.length = 0; figures.forEach((f, i) => { f.poseT += dt; f.beat = N.beat; const sings = i === 0 && st.cast.singer; f.pose = !N.playing || N.phase === 'idle' ? 'idle' : sings ? 'talk' : 'dance1'; f.talk = sings ? N.mouth : 0; }); };
  cast(); return st;
}
/** Outlines on a 2D canvas: what you get with ?render=debug or when the renderer will not start. */
function outlineRenderer(canvas) {
  const ctx = canvas.getContext('2d'), hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0').slice(-6);
  return {
    isStandIn: true, figures: null, setLevel() {}, setQuality() {}, resize() {},
    draw(stage) {
      const k = canvas.width / VIEW.w, cam = stage.cam || { x: VIEW.w / 2, y: VIEW.h / 2, zoom: 1 }, z = cam.zoom || 1, floor = catalog.STAGE.floor * VIEW.h, dim = stage.light ? stage.light.dim || 0 : 0;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = `rgb(${58 - 40 * dim},${45 - 32 * dim},${56 - 34 * dim})`; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(k * z, 0, 0, k * z, k * (VIEW.w / 2 - cam.x * z), k * (VIEW.h / 2 - cam.y * z));
      ctx.strokeStyle = '#7d6a78'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-VIEW.w, floor); ctx.lineTo(VIEW.w * 2, floor); ctx.stroke(); ctx.lineWidth = 2; ctx.font = '600 15px system-ui'; ctx.textAlign = 'center';
      for (let L = 0; L <= 4; L++) {
        for (let i = 0; i < (stage.itemN || 0); i++) { const it = stage.items[i]; if (!it || (it.layer || 0) !== L) continue; const kk = it.k || 1, w = 44 * kk * (it.kx || 1), h = 44 * kk * (it.ky || 1); ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.a || 0); ctx.globalAlpha = (it.al == null ? 1 : it.al) * (it.add ? 0.5 : 1); ctx.fillStyle = it.tint ? hex(it.tint) : it.add ? '#ffe9a0' : '#e9ddc6'; ctx.fillRect(-w / 2, -h, w, h); ctx.restore(); }
        for (const f of [...(stage.figures || [])].sort((a, b) => (b.z || 0) - (a.z || 0))) if ((f.layer == null ? 1 : f.layer) === L) { const h = catalog.STAGE.figure * 900 * (f.scale || 1) * ((catalog.ANIMALS[f.id] || {}).size || 1), w = h * 0.5; ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.lean || 0); ctx.globalAlpha = f.al == null ? 1 : f.al; ctx.fillStyle = '#d07c84'; ctx.strokeStyle = '#2f212b'; ctx.fillRect(-w / 2, -h, w, h); ctx.strokeRect(-w / 2, -h, w, h); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(0, -h * 0.72, 4 + 10 * (f.talk || 0), 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText(`${f.id} ${f.pose}`, 0, -h - 8); ctx.restore(); }
        for (const f of stage.fluids || []) { if (!f || !f.data || !f.cols || (f.layer == null ? 2 : f.layer) !== L) continue; const cw = f.w / f.cols, ch = f.h / f.rows, c = f.color || [100, 66, 34]; ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; for (let r = 0; r < f.rows; r++) for (let q = 0; q < f.cols; q++) if (f.data[r * f.cols + q] >= 128) ctx.fillRect(f.x + q * cw, f.y + r * ch, cw + 0.5, ch + 0.5); }
      }
      const fx = stage.fx || {}; for (let i = 0; i < (fx.partN || 0); i++) { const p = fx.parts[i]; ctx.globalAlpha = p.al == null ? 1 : p.al; ctx.fillStyle = p.tint ? hex(p.tint) : '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 5 * (p.k || 1), 0, 7); ctx.fill(); }
      ctx.globalAlpha = 1;
    },
  };
}
/** A made-up song for ?fake: a steady 120, a quiet verse and a loud chorus in turn, and four lines of words that come round. */
export function fakeSong(seconds = 120, bpm = 120) {
  const rate = 20, n = Math.ceil(seconds * rate), spb = 60 / bpm, beats = new Float32Array(Math.floor(seconds / spb)), level = new Uint8Array(n), bass = new Uint8Array(n), energy = new Uint8Array(n), hits = [];
  for (let i = 0; i < beats.length; i++) { beats[i] = i * spb; if (i % 2 === 0) hits.push(i * spb); }
  for (let i = 0; i < n; i++) { const t = i / rate, bar = Math.floor(t / (spb * 4)), big = Math.floor(bar / 8) % 2 === 1, ph = (t / spb) % 1; energy[i] = bar < 2 ? 40 : big ? 235 : 110; level[i] = clamp((big ? 190 : 120) + 50 * Math.exp(-ph * 6), 0, 255); bass[i] = clamp(60 + 180 * Math.exp(-ph * 8), 0, 255); }
  const lines = ['This is a line of made up words', 'To see the singer move a mouth', 'And here the next one comes along', 'La la la la la la la'], stamp = (t) => `[${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}]`;
  let text = ''; for (let t = 4, i = 0; t < seconds - 8; t += 4, i++) { if (i % 12 >= 8 && i % 12 < 11) continue; text += `${stamp(t)}${lines[i % lines.length]}\n`; }      // every third verse is a solo: nothing to sing for twelve seconds
  return { info: { id: 'fake', title: 'The Made-Up Song', artist: 'Nobody', duration: seconds, seed: 20261231, dj: false, by: '', kind: 'lrc', hasWords: true }, words: { kind: 'lrc', text }, pulse: { v: 1, duration: seconds, bpm, beats, bar: 0, rate, level, bass, energy, hits: Float32Array.from(hits), sure: 1 } };
}

/* ------------------------------------------------------------------ the theatre */
export async function createTheatre({ sheet, glCanvas, wordCanvas, overlay, params = new URLSearchParams(), progress = () => {}, quality = 1 }) {
  const names = ['art', 'figure', 'render', 'show', 'lyrics'];
  const mods = {}; (await Promise.all(names.map((n) => load(`./${n}/index.js`)))).forEach((m, i) => { mods[names[i]] = m; });
  const pulseM = await load('./songs/pulse.js'), lensM = await load('./art/lens.js');
  const makePulse = (data) => (pulseM && pulseM.createPulse && safe(() => pulseM.createPulse(data || null), 'createPulse')) || guessPulse(data);

  /* the art, the renderer and the friends */
  progress(0.02, 'Rolling out the clay');
  const noArt = { atlas: null, frames: {}, icons: {}, backdrop: async () => ({ layers: [], sky: null }), thumb: async () => { throw new Error('no art'); }, missing: true };
  let art = noArt;
  if (mods.art && mods.art.bakeArt) { try { art = (await mods.art.bakeArt({ progress: (f, l) => progress(0.05 + 0.8 * f, l) })) || noArt; } catch (err) { console.error(`${TAG} the art did not bake`, err); } }
  progress(0.88, 'Waking the friends');
  let renderer = null;
  if (params.get('render') !== 'debug' && mods.render && mods.render.createRenderer) {
    try { renderer = mods.render.createRenderer(glCanvas, { art, quality, figures: (gl) => (mods.figure && mods.figure.createFigures ? safe(() => mods.figure.createFigures(gl), 'createFigures') || null : null) }); } catch (err) { console.error(`${TAG} the renderer did not start`, err); }
  }
  if (!renderer) { renderer = outlineRenderer(overlay); overlay.hidden = false; } else overlay.hidden = true;
  const figures = renderer.figures || null;
  const point = (fig, name) => (figures && figures.point ? safe(() => figures.point(fig, name), 'figures.point') || null : null);
  const show = (mods.show && mods.show.createShow && safe(() => mods.show.createShow({ point, lens: lensM && lensM.lensOf, figures }), 'createShow')) || plainShow();
  const lyrics = (mods.lyrics && mods.lyrics.createLyrics && safe(() => mods.lyrics.createLyrics(), 'createLyrics')) || plainLyrics();
  const wctx = wordCanvas.getContext('2d');

  /* what it has been told */
  const T = { settings: { ...catalog.SETTINGS }, song: null, pulse: makePulse(null), clock: { t: 0, playing: false, at: 0, ended: false }, ask: null, info: { next: [], score: null, lost: false }, mouth: 0, mouthAt: -1e9, active: true, format: 'wide', forced: FORMATS[params.get('f')] ? params.get('f') : null, endedAt: 0 };
  const N = { t: 0, phase: 'idle', phaseT: 0, playing: false, left: 0, beat: 0, bpm: 120, level: 0, bass: 0, energy: 1, hit: 0, measured: false, singing: false, mouth: 0, wordsIn: Infinity, idleFor: 0, line: -1, hasWords: false, dj: false, jumped: false };
  const L = { hasWords: false, line: -1, singing: false, mouth: 0, wordsIn: Infinity, idleFor: 0, first: 0, last: 0 };
  const view = { left: 0, top: 0, width: 1, height: 1, dpr: 1 };
  const force = { energy: params.has('energy') ? clamp(Number(params.get('energy')) || 0, 0, 2) : null };
  let wall = 0, lastT = 0, lastPlaying = false, drawMs = 0, stepMs = 0, wordMs = 0, levelKey = '', levelGen = 0, idleBeat = 0;
  const alpha = { title: 0, score: 0, idle: 0, next: 0, jukebox: 0, lost: 0, paused: 0 };

  /* ---- the frame's place and size ---- */
  function fit() {
    const slot = sheet.parentNode; if (!slot) return;
    const full = document.fullscreenElement === sheet, r = full ? { width: window.innerWidth, height: window.innerHeight } : slot.getBoundingClientRect();
    const W = Math.max(1, r.width), H = Math.max(1, r.height), fmt = T.forced || catalog.formatFor(W, H), F = FORMATS[fmt];
    const changed = VIEW.w !== F.w || VIEW.h !== F.h || fmt !== T.format; T.format = fmt; VIEW.w = F.w; VIEW.h = F.h;
    const s = Math.min(W / F.w, H / F.h), w = Math.max(1, Math.floor(F.w * s)), h = Math.max(1, Math.floor(F.h * s));
    view.width = w; view.height = h; view.dpr = Math.min(2, window.devicePixelRatio || 1);
    if (full) { sheet.style.left = sheet.style.top = '0'; sheet.style.width = sheet.style.height = '100%'; }
    else { sheet.style.left = Math.floor((W - w) / 2) + 'px'; sheet.style.top = Math.floor((H - h) / 2) + 'px'; sheet.style.width = w + 'px'; sheet.style.height = h + 'px'; }
    sheet.style.setProperty('--u', (w / F.w) + 'px'); document.documentElement.dataset.format = fmt;
    // a small picture (the control window's own) is drawn finer than it is shown, or the friends' edges go jagged; a big one is drawn at the quality asked for
    const q = [0.6, 0.8, 1][T.settings.quality] || 0.8, gw = Math.round(clamp(Math.max(w * view.dpr * q, Math.min(w * view.dpr * 1.4, 960), 360), 240, F.px[0])), gh = Math.round(gw * F.h / F.w);
    const sized = glCanvas.width !== gw || glCanvas.height !== gh; if (sized) { glCanvas.width = gw; glCanvas.height = gh; }
    if (overlay.width !== gw || overlay.height !== gh) { overlay.width = gw; overlay.height = gh; }
    const ww = Math.round(clamp(w * view.dpr, 320, 1920)), wh = Math.round(ww * F.h / F.w); if (wordCanvas.width !== ww || wordCanvas.height !== wh) { wordCanvas.width = ww; wordCanvas.height = wh; }
    if (full) { for (const c of [glCanvas, overlay, wordCanvas]) { c.style.width = w + 'px'; c.style.height = h + 'px'; c.style.left = Math.floor((W - w) / 2) + 'px'; c.style.top = Math.floor((H - h) / 2) + 'px'; } } else for (const c of [glCanvas, overlay, wordCanvas]) c.style.cssText = '';
    if (changed && show.resize) safe(() => show.resize(), 'show.resize');
    if ((changed || sized) && renderer.resize) safe(() => renderer.resize(), 'renderer.resize');
    setLevel();
  }
  let levelP = Promise.resolve();
  function setLevel() {      // the set changed (or the frame's shape): another backdrop for the renderer. -> a promise: the backdrop is up
    const theme = catalog.THEMES[show.theme] ? show.theme : catalog.THEME_IDS[0], key = theme + ':' + T.format; if (key === levelKey) return levelP; levelKey = key;
    const my = ++levelGen;
    return levelP = (async () => {
      let backdrop = null; try { backdrop = await art.backdrop(theme, T.format); } catch (err) { console.error(`${TAG} no backdrop for ${theme}`, err); }
      if (my === levelGen) safe(() => renderer.setLevel(show, backdrop), 'renderer.setLevel');
    })();
  }
  /** the set for the song that is on has been painted (or `ms` have gone by): a song should not start in front of a bare wall */
  const settle = (ms = 3000) => Promise.race([levelP, new Promise((r) => setTimeout(r, ms))]);

  /* ---- where the song is ---- */
  const C = { t: 0, playing: false, ended: false }; let slew = 0;
  function readClock(dt) {
    if (T.ask) { const a = safe(T.ask, 'clock') || C; C.t = +a.t || 0; C.playing = !!a.playing; C.ended = !!a.ended; return C; }
    const k = T.clock, want = k.playing ? k.t + (Date.now() - k.at) / 1000 : k.t;
    // run on our own between messages; a message that disagrees a little is eased in, one that disagrees a lot is a jump
    let mine = C.t + (C.playing ? dt : 0); const off = want - mine;
    if (Math.abs(off) > 0.25 || C.playing !== k.playing) mine = want; else mine += off * Math.min(1, dt * 4);
    slew = off; C.t = Math.max(0, mine); C.playing = !!k.playing; C.ended = !!k.ended; return C;
  }

  function cards(W, H, dt) {
    const s = T.song, I = T.info, ended = N.phase === 'ended';
    const want = {
      idle: !s ? 1 : 0,
      title: s && !s.dj && !ended && N.t < Math.min(5, Math.max(1.6, (L.hasWords ? L.first : 9) - 3.3)) ? 1 : 0,      // gone before the first line is shown (it comes 3.2 s early), or the card sits on the words
      jukebox: s && s.dj && !ended && N.t < 8 ? 1 : 0,
      score: s && ended && !s.dj && T.settings.score && I.score != null && N.phaseT > 1.2 ? 1 : 0,
      next: s && !ended && I.next && I.next.length && N.left < 12 && N.left > 0.5 ? 1 : 0,
      paused: s && !N.playing && !ended && N.t > 0.05 ? 1 : 0,
      lost: I.lost ? 1 : 0,
    };
    for (const k in alpha) { const to = want[k], a = alpha[k]; alpha[k] = a < to ? Math.min(to, a + dt * 3) : Math.max(to, a - dt * 2.2); }
    const draw = (card) => { if (card.al > 0.01) safe(() => lyrics.card(wctx, W, H, card), 'lyrics.card'); };
    draw({ kind: 'idle', next: I.next || [], al: alpha.idle });
    if (s) { draw({ kind: 'title', title: s.title, artist: s.artist, by: s.by || '', al: alpha.title }); draw({ kind: 'jukebox', title: s.title, artist: s.artist, al: alpha.jukebox }); }
    if (I.score != null) draw({ kind: 'score', score: I.score, rating: catalog.ratingFor(I.score).name, by: (s && s.by) || '', al: alpha.score });
    if (I.next && I.next[0]) draw({ kind: 'next', title: I.next[0].title, by: I.next[0].by || '', al: alpha.next });
    draw({ kind: 'paused', al: alpha.paused }); draw({ kind: 'lost', al: alpha.lost });
  }

  const theatre = {
    catalog, mods, art, renderer, figures, show, lyrics, now: N, view, stats: { drawMs: 0, stepMs: 0, wordMs: 0 },
    get active() { return T.active; }, set active(v) { T.active = !!v; },
    get format() { return T.format; }, get settings() { return T.settings; }, get song() { return T.song; }, get slew() { return slew; },
    setSettings(s) { const q = T.settings.quality; T.settings = { ...catalog.SETTINGS, ...s }; safe(() => show.set(T.settings), 'show.set'); if (q !== T.settings.quality) { safe(() => renderer.setQuality && renderer.setQuality(T.settings.quality), 'renderer.setQuality'); fit(); } setLevel(); },
    setSong(info, words, pulseData) {
      T.song = info ? { ...info } : null; T.info.score = null; T.endedAt = 0;
      safe(() => lyrics.load(info ? words || null : null), 'lyrics.load'); T.pulse = makePulse(info ? pulseData : null);
      if (T.song) T.song.hasWords = !!safe(() => lyrics.at(0, L).hasWords, 'lyrics.at');
      safe(() => show.song(T.song), 'show.song'); N.jumped = true; setLevel();
    },
    setPulse(pulseData) { if (T.song) T.pulse = makePulse(pulseData); },
    setClock(c) { T.ask = null; T.clock = { t: +c.t || 0, playing: !!c.playing, at: +c.at || Date.now(), ended: !!c.ended }; },
    clockFrom(fn) { T.ask = typeof fn === 'function' ? fn : null; },
    setInfo(info) { Object.assign(T.info, info); },
    setMouth(v) { T.mouth = clamp(+v || 0, 0, 1); T.mouthAt = now(); },
    cue(name) { if (catalog.CUES[name]) safe(() => show.cue(name), 'show.cue'); },
    fit, setLevel, settle,
    /** who 'auto' gives for the song that is on */
    cast() { return show.cast || castFor(T.settings, T.song ? T.song.seed : 1, { dj: !!(T.song && T.song.dj) }); },

    frame(dt) {
      dt = clamp(dt || 0, 0, 0.1); wall += dt;
      const c = readClock(dt), s = T.song, t = s ? c.t : 0;
      N.jumped = N.jumped || Math.abs(t - (lastT + (lastPlaying ? dt : 0))) > 0.35; lastT = t; lastPlaying = c.playing && !!s;
      const tw = t - (T.settings.lyricOffset || 0);
      safe(() => lyrics.at(tw, L), 'lyrics.at');
      const dur = s ? s.duration || 0 : 0, phase = !s ? 'idle' : c.ended ? 'ended' : !L.hasWords ? 'song' : tw < L.first ? 'intro' : tw > L.last + 0.5 ? 'outro' : 'song';
      if (phase !== N.phase) { N.phase = phase; N.phaseT = 0; } else N.phaseT += dt;
      N.t = t; N.playing = !!s && c.playing && !c.ended; N.left = s ? Math.max(0, dur - t) : 0; N.dj = !!(s && s.dj);
      if (s) safe(() => T.pulse.at(t, N), 'pulse.at'); else { idleBeat += dt * 1.6; N.beat = idleBeat; N.bpm = 96; N.level = 0.2; N.bass = 0.1; N.energy = 0; N.hit = 0; N.measured = false; }
      if (force.energy != null && s) N.energy = force.energy;
      const mic = now() - T.mouthAt < 300;
      N.hasWords = L.hasWords; N.singing = L.singing && !N.dj; N.line = L.line; N.wordsIn = L.wordsIn; N.idleFor = L.idleFor;
      N.mouth = !N.playing || N.dj ? 0 : mic ? T.mouth : L.mouth;
      if (!T.active) { N.jumped = false; return NONE; }

      let t0 = now(); safe(() => show.step(dt, N), 'show.step'); N.jumped = false; stepMs += (now() - t0 - stepMs) * 0.1;
      if ((catalog.THEMES[show.theme] ? show.theme : catalog.THEME_IDS[0]) + ':' + T.format !== levelKey) setLevel();
      t0 = now(); safe(() => renderer.draw(show, wall, dt), 'renderer.draw'); drawMs += (now() - t0 - drawMs) * 0.1;
      t0 = now(); const W = wordCanvas.width, H = wordCanvas.height; wctx.setTransform(1, 0, 0, 1, 0, 0); wctx.globalAlpha = 1; wctx.clearRect(0, 0, W, H);
      if (s && T.settings.lyrics && !s.dj && phase !== 'ended') { wctx.save(); safe(() => lyrics.draw(wctx, W, H, tw, { size: T.settings.lyricSize, pos: T.settings.lyricPos, format: T.format }), 'lyrics.draw'); wctx.restore(); }
      cards(W, H, dt); wordMs += (now() - t0 - wordMs) * 0.1;
      theatre.stats.drawMs = drawMs; theatre.stats.stepMs = stepMs; theatre.stats.wordMs = wordMs;
      return show.events || NONE;
    },
  };
  theatre.setSettings(T.settings);
  safe(() => show.song(null), 'show.song');
  fit();
  progress(0.95, 'Painting the set'); await settle(6000);
  return theatre;
}
