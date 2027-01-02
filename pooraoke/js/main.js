// Pooraoke: the control window. Boot, the save, the app object, the player, the queue, the jukebox, the line to the stage
// window (CONTRACT.md section 3). Owned by the main session.
//   ?manual   no animation loop: app.step(n) advances n steps of 1/60 s (tests; a hidden tab gets no animation frames)
//   ?fake     a made-up song (a steady 120, test words, no sound) so the show can be judged with no files; starts at ?t=<seconds>
//   ?poop=old the poop of the first version (one smooth glossy liquid), to compare; the stage window gets it too
//   ?fresh    ignore the save and save nothing       ?mute    no sound        ?q=0|1|2  picture quality
//   ?bare     no UI: the stage alone, filling the window      ?debug   a stats line
//   ?set= ?singer= ?dancers=a,b,c ?poop=0..3 ?energy=0..2 ?render=debug ?f=wide|square|upright
import * as catalog from './core/catalog.js';
import { castFor } from './core/pick.js';
import { createLink } from './link/index.js';
import { createTheatre, fakeSong } from './theatre.js';

const { SETTINGS, SAVE_KEY, LINK, ANIMALS, THEMES, CUES } = catalog, TAG = '[pooraoke]', STEP = 1 / 60;
const params = new URLSearchParams(location.search);
const MANUAL = params.has('manual'), DEBUG = params.has('debug'), NOSAVE = params.has('fresh'), BARE = params.has('bare'), FAKE = params.has('fake');
const nextFrame = params.has('timer') ? (f) => setTimeout(() => f(performance.now()), 16) : (f) => requestAnimationFrame(f);
const $ = (id) => document.getElementById(id), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), now = () => performance.now();
let fails = 0;
const safe = (fn, what) => { try { return fn(); } catch (err) { if (fails++ < 16) console.error(`${TAG} ${what}`, err); return undefined; } };
const load = async (path) => { try { return await import(path); } catch (err) { console.error(`${TAG} ${path} did not load`, err); return null; } };
function fatal(msg) { const d = document.createElement('div'); d.className = 'ap-fatal'; d.textContent = msg; document.body.appendChild(d); }

/* ------------------------------------------------------------------ what is kept in this browser */
function cleanSettings(v) {
  const s = { ...SETTINGS }; if (!v || typeof v !== 'object') return s;
  if (v.singer === 'auto' || Object.hasOwn(ANIMALS, v.singer)) s.singer = v.singer;
  if (v.dancers === 'auto') s.dancers = 'auto'; else if (Array.isArray(v.dancers)) s.dancers = [...new Set(v.dancers.filter((d) => Object.hasOwn(ANIMALS, d)))].slice(0, catalog.DANCERS.max);
  if (v.set === 'auto' || Object.hasOwn(THEMES, v.set)) s.set = v.set;
  for (const [k, a, b, whole] of [['count', 0, catalog.DANCERS.max, 1], ['poop', 0, catalog.POOP_LEVELS.length - 1, 1], ['camera', 0, 2, 1], ['quality', 0, 2, 1], ['lyricSize', 0.6, 1.6, 0], ['lyricPos', 0, 1, 0], ['lyricOffset', -1, 1, 0]]) if (Number.isFinite(+v[k]) && v[k] !== null && v[k] !== '') s[k] = whole ? Math.round(clamp(+v[k], a, b)) : clamp(+v[k], a, b);
  for (const k of ['lights', 'lyrics', 'score']) if (typeof v[k] === 'boolean') s[k] = v[k];
  return s;
}
function readSave() {
  const s = { v: 1, settings: { ...SETTINGS }, vol: { music: 0.8, fx: 0.6 }, dj: false, mic: false, seen: {}, groupsOpen: {} };
  if (!NOSAVE) try {
    const v = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (v && typeof v === 'object') {
      s.settings = cleanSettings(v.settings);
      if (v.vol) for (const k in s.vol) if (Number.isFinite(+v.vol[k])) s.vol[k] = clamp(+v.vol[k], 0, 1);
      s.dj = !!v.dj; if (v.seen && typeof v.seen === 'object') s.seen = v.seen; if (v.groupsOpen && typeof v.groupsOpen === 'object') s.groupsOpen = v.groupsOpen;
    }
  } catch { /* private mode, or a save that is not ours */ }
  // the address may say otherwise, for this visit
  const over = {}; for (const k of ['set', 'singer', 'poop', 'camera', 'count']) if (params.has(k)) over[k] = params.get(k);
  if (params.has('dancers')) over.dancers = params.get('dancers') === 'auto' ? 'auto' : params.get('dancers').split(',').filter(Boolean);
  if (params.has('q')) over.quality = params.get('q');
  if (params.has('lights')) over.lights = params.get('lights') !== '0';
  s.settings = cleanSettings({ ...s.settings, ...over });
  return s;
}

/** No sound (?mute, or js/audio is missing): a clock that runs like a song, so everything else still works. */
function silentAudio() {
  let t = 0, at = 0, playing = false, dur = 0; const a = { isStandIn: true, volumes: {}, micLevel: 0, onEnd: null, onError: null,
    unlock() {}, handle() {}, sound() {}, setVolume() {}, mic: async () => false,
    load: async (url, d) => { t = 0; playing = false; dur = d || 180; return { duration: dur }; },
    play: async () => { if (!playing) { playing = true; at = now(); } }, pause() { if (playing) { t = a.time; playing = false; } }, stop() { playing = false; t = 0; },
    seek(to) { t = clamp(+to || 0, 0, dur); at = now(); },
    get time() { const v = playing ? t + (now() - at) / 1000 : t; if (playing && v >= dur) { playing = false; t = dur; setTimeout(() => a.onEnd && a.onEnd(), 0); return dur; } return v; },
    get duration() { return dur; }, set duration(d) { dur = d; }, get playing() { return playing; }, get ended() { return !playing && dur > 0 && t >= dur; },
    /** tests: move the clock by hand */
    advance(dt) { if (playing) { t += dt; at = now(); if (t >= dur) { t = dur; playing = false; if (a.onEnd) a.onEnd(); } } },
  }; return a;
}

/* ------------------------------------------------------------------ boot */
async function boot() {
  const sheet = $('sheet'), veil = $('veil'), veilLine = $('veilline'), veilBar = $('veilbar'), holder = $('stage'), resting = $('resting');
  const save = readSave();
  const app = { catalog, params, save, debug: DEBUG, manual: MANUAL, screen: 'loading', songs: null, audio: null, ui: null, theatre: null, show: null, renderer: null, art: null, figures: null,
    settings: save.settings, queue: [], stage: { connected: false, full: false, fps: 0, w: 0, h: 0, format: '' },
    now: { song: null, t: 0, duration: 0, playing: false, state: 'idle', cast: { singer: null, dancers: [], set: 'club' }, measured: false, dj: false, djIn: 0, mic: false } };
  window.app = app;
  let saveT = 0;
  app.saveNow = () => { if (NOSAVE) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode, or full */ } };
  app.saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(app.saveNow, 500); };
  window.addEventListener('pagehide', () => { clearTimeout(saveT); app.saveNow(); });

  const progress = (f, label) => { if (veilBar) veilBar.style.width = Math.round(clamp(f, 0, 1) * 100) + '%'; if (label && veilLine) veilLine.textContent = label; if (app.ui && app.ui.progress) safe(() => app.ui.progress(f, label), 'ui.progress'); };
  const ui = (fn, ...a) => (app.ui && app.ui[fn] ? safe(() => app.ui[fn](...a), 'ui.' + fn) : undefined);
  const tell = (type, more) => ui('handle', [{ type, ...more }]);

  /* ---- the picture ---- */
  const theatre = await createTheatre({ sheet, glCanvas: $('gl'), wordCanvas: $('words'), overlay: $('overlay'), params, progress, quality: save.settings.quality });
  app.theatre = theatre; app.show = theatre.show; app.renderer = theatre.renderer; app.art = theatre.art; app.figures = theatre.figures || { portrait: () => null };
  theatre.setSettings(save.settings);
  progress(0.95, 'Tuning up');

  /* ---- sound, songs ---- */
  const [audioM, songsM, uiM] = await Promise.all([params.has('mute') ? null : load('./audio/index.js'), load('./songs/index.js'), BARE ? null : load('./ui/index.js')]);
  const audio = (audioM && audioM.createAudio && safe(() => audioM.createAudio(), 'createAudio')) || silentAudio();
  app.audio = audio;
  for (const bus in save.vol) safe(() => audio.setVolume(bus, save.vol[bus]), 'audio.setVolume');
  const wake = () => safe(() => audio.unlock(), 'audio.unlock');
  for (const t of ['keydown', 'pointerdown', 'pointerup', 'touchend', 'click']) window.addEventListener(t, wake, true);
  const noSongs = { isStandIn: true, groups: [], list: [], get: () => null, search: () => [], restore: async () => {}, addFolder: async () => null, addFiles: () => null, unlock: async () => false, remove() {}, open: async () => { throw new Error('no songs module'); }, measure: async () => null, random: () => null };
  const songs = (songsM && songsM.createSongs && safe(() => songsM.createSongs({ onChange: () => tell('library') }), 'createSongs')) || noSongs;
  app.songs = songs;

  /* ---- the song that is on ---- */
  const silent = audio.isStandIn ? audio : silentAudio(); let P = audio;      // P: whoever keeps the song's time (the made-up song has no sound: a silent clock)
  let cur = null, gen = 0, state = 'idle', endT = 0, djT = 0, micOn = false, sung = 0, voiced = 0, lastBeacon = 0;
  const info = () => (cur ? { id: cur.id, title: cur.song.title, artist: cur.song.artist || '', duration: cur.duration, seed: cur.seed, dj: cur.dj, by: cur.by, kind: cur.song.kind || 'none', builtin: !!cur.song.builtin } : null);
  const nextUp = () => app.queue.slice(0, 3).map((q) => { const s = songs.get(q.id); return { title: s ? s.title : '', by: q.by || '' }; });
  const clock = () => ({ t: cur ? P.time : 0, playing: !!cur && P.playing && state === 'playing', at: Date.now(), ended: state === 'ended' });
  const sendClock = () => { if (app.stage.connected) link.send('clock', clock()); lastBeacon = now(); };
  const sendState = () => link.send('state', { settings: save.settings, song: info(), words: cur ? cur.words : null, pulse: cur ? cur.pulse : null, clock: clock(), info: { next: nextUp(), score: cur ? cur.score : null } });
  const sendInfo = () => { const i = { next: nextUp(), score: cur ? cur.score : null }; theatre.setInfo(i); if (app.stage.connected) link.send('info', { info: i }); };
  function setState(s) { state = s; app.now.state = s; }
  function clear() { if (cur && cur.release) safe(cur.release, 'release'); cur = null; safe(() => P.stop(), 'audio.stop'); }

  async function start(id, by = '', dj = false) {
    const my = ++gen; clearTimeout(endT); djT = 0; app.now.djIn = 0;
    clear(); setState('loading'); tell('song');
    try {
      let song, url = '', words = null, release = null, pulse = null, duration = 0;
      if (id === 'fake') { const f = fakeSong(); song = { id: 'fake', title: f.info.title, artist: f.info.artist, kind: 'lrc', builtin: true }; words = f.words; pulse = f.pulse; duration = f.info.duration; }
      else { const o = await songs.open(id); if (my !== gen) { if (o && o.release) o.release(); return; } song = o.song; url = o.url; words = o.words || null; release = o.release; duration = +song.duration || +song.seconds || 0; }
      P = id === 'fake' ? silent : audio; const loaded = await P.load(url, duration); if (my !== gen) { if (release) release(); return; }
      cur = { id, song, by: String(by || '').slice(0, 40), dj, seed: (Math.random() * 0x7fffffff) | 0, words, pulse, release, duration: (loaded && loaded.duration) || duration || P.duration || 0, score: null };
      if (FAKE && id === 'fake') cur.seed = 20261231;
      sung = voiced = 0;
      theatre.setSong(info(), words, pulse); sendInfo(); sendState(); tune();
      await theatre.settle(3000); if (my !== gen) return;      // the song's own set is painted first (the stage window paints its own meanwhile)
      if (params.has('t') && id === 'fake') safe(() => P.seek(Number(params.get('t')) || 0), 'audio.seek');
      await P.play(); if (my !== gen) return;
      setState('playing'); tell('song'); tell('play'); sendClock();
      if (!pulse && id !== 'fake') songs.measure(id).then((p) => { if (my !== gen || !cur || !p) return; cur.pulse = p; theatre.setPulse(p); if (app.stage.connected) link.send('pulse', { song: id, pulse: p }); app.now.measured = true; tell('measured'); }).catch((err) => console.error(`${TAG} the song could not be measured`, err));
    } catch (err) {
      if (my !== gen || (err && err.name === 'AbortError')) return; console.error(`${TAG} the song would not play`, err); clear(); theatre.setSong(null); sendState(); setState('idle'); tell('song'); tell('error', { text: 'That song would not play.' });
    }
  }
  function ended() {
    if (!cur || state === 'ended') return; setState('ended');
    if (!cur.dj) { cur.score = micOn && sung > 5 ? Math.round(clamp(52 + 50 * voiced / sung, 0, 100)) : 70 + (cur.seed % 30); safe(() => audio.sound('applause'), 'audio.sound'); }
    sendInfo(); sendClock(); tell('end');
    clearTimeout(endT); endT = setTimeout(() => after(), cur.dj ? 1500 : 9000);
  }
  /** what comes after a song: the next in the queue, the jukebox, or nothing */
  function after() {
    if (app.queue.length) return app.next();
    if (save.dj) { const id = songs.random(cur && cur.id); if (id) return start(id, '', true); }
    stop();
  }
  function stop() { ++gen; clearTimeout(endT); clear(); theatre.setSong(null); setState('idle'); sendInfo(); sendState(); tell('song'); }

  audio.onEnd = silent.onEnd = () => ended();
  // a headphone button, or the system, stopped or started the song behind our back: the page and the stage follow
  audio.onState = (playing) => { if (!cur || P !== audio) return; if (!playing && state === 'playing') { setState('paused'); sendClock(); tell('pause'); } else if (playing && state === 'paused') { setState('playing'); sendClock(); tell('play'); } };
  // the echo of the set and the voices of whoever is on: the sound module makes them ready
  const tune = () => { const c = app.cast(); safe(() => audio.room && audio.room(c.set), 'audio.room'); safe(() => audio.cast && audio.cast([c.singer, ...c.dancers].filter(Boolean)), 'audio.cast'); };
  audio.onError = (err) => { console.error(`${TAG} the sound failed`, err); if (cur) { stop(); tell('error', { text: 'That song would not play.' }); } };

  app.sing = (id, by) => start(id, by, false);
  app.enqueue = (id, by = '') => { if (id !== 'fake' && !songs.get(id)) return null; const q = { key: 'q' + Date.now().toString(36) + ((Math.random() * 1e5) | 0), id, by: String(by || '').slice(0, 40) }; app.queue.push(q); sendInfo(); tell('queue'); if (state === 'idle' || (cur && cur.dj)) app.next(); return q; };
  app.dequeue = (key) => { const i = app.queue.findIndex((q) => q.key === key); if (i >= 0) { app.queue.splice(i, 1); sendInfo(); tell('queue'); } };
  app.move = (key, by) => { const i = app.queue.findIndex((q) => q.key === key), j = i + (by < 0 ? -1 : 1); if (i < 0 || j < 0 || j >= app.queue.length) return; [app.queue[i], app.queue[j]] = [app.queue[j], app.queue[i]]; sendInfo(); tell('queue'); };
  app.next = () => { const q = app.queue.shift(); tell('queue'); if (q) return start(q.id, q.by, false); if (save.dj) { const id = songs.random(cur && cur.id); if (id) return start(id, '', true); } stop(); };
  app.play = () => { if (!cur) return; if (state === 'ended') return app.restart(); Promise.resolve(P.play()).then(() => { setState('playing'); sendClock(); tell('play'); }).catch((err) => console.error(`${TAG} play`, err)); };
  app.pause = () => { if (!cur || state !== 'playing') return; safe(() => P.pause(), 'audio.pause'); setState('paused'); sendClock(); tell('pause'); };
  app.toggle = () => (state === 'playing' ? app.pause() : app.play());
  app.seek = (t) => { if (!cur) return; clearTimeout(endT); safe(() => P.seek(clamp(+t || 0, 0, Math.max(0, cur.duration - 0.05))), 'audio.seek'); if (state === 'ended') { cur.score = null; sendInfo(); setState('paused'); } sendClock(); tell('seek'); };
  app.restart = () => { if (!cur) return; clearTimeout(endT); cur.score = null; sendInfo(); safe(() => P.seek(0), 'audio.seek'); sung = voiced = 0; Promise.resolve(P.play()).then(() => { setState('playing'); sendClock(); tell('play'); }); };
  app.stop = stop;
  app.set = (name, value) => { const s = cleanSettings({ ...save.settings, [name]: value }); save.settings = app.settings = s; theatre.setSettings(s); if (app.stage.connected) link.send('settings', { settings: s }); app.saveSoon(); tell('settings'); tune(); };
  app.cue = (name) => { if (!CUES[name]) return; if (app.stage.connected) link.send('cue', { name }); else theatre.cue(name); };
  app.setVolume = (bus, v) => { save.vol[bus] = clamp(+v || 0, 0, 1); safe(() => audio.setVolume(bus, save.vol[bus]), 'audio.setVolume'); app.saveSoon(); };
  app.mic = async (on) => { let ok = false; try { ok = !!(await audio.mic(!!on)); } catch (err) { console.error(`${TAG} no microphone`, err); } micOn = !!on && ok; app.now.mic = micOn; tell('mic', { on: micOn }); return micOn; };
  app.setDJ = (on) => { save.dj = !!on; app.now.dj = save.dj; app.saveSoon(); djT = 0; tell('dj'); if (!save.dj && cur && cur.dj) { cur.dj = false; theatre.setSong(info(), cur.words, cur.pulse); sendState(); tell('song'); } };      // switched off by hand: the track plays on and its words come back
  app.cast = () => castFor(save.settings, cur ? cur.seed : 1, { dj: !!(cur && cur.dj) });

  /* ---- the stage window ---- */
  let stageWin = null, lastWord = 0;
  const link = createLink('control', (type, m) => {
    if (type === 'hello') { const was = app.stage.connected; app.stage.connected = true; lastWord = now(); sendState(); if (!was) { rest(true); tell('stage'); } }
    else if (type === 'status') { lastWord = now(); Object.assign(app.stage, { connected: true, fps: +m.fps || 0, w: +m.w || 0, h: +m.h || 0, full: !!m.full, format: m.format || '' }); }
    else if (type === 'events') { if (Array.isArray(m.list)) safe(() => audio.handle(m.list), 'audio.handle'); }
    else if (type === 'bye') { if (app.stage.connected) { app.stage.connected = false; rest(false); tell('stage'); } }
  });
  app.link = link;
  /** while a stage window shows the picture, this window's own preview rests */
  function rest(on) { theatre.active = !on; if (resting) resting.hidden = !on; if (!on) theatre.fit(); }
  app.popOut = () => {
    if (stageWin && !stageWin.closed) { try { stageWin.focus(); } catch { /* not ours any more */ } return stageWin; }
    const keep = ['q', 'debug', 'render', 'poop'].filter((k) => params.has(k)).map((k) => `${k}=${encodeURIComponent(params.get(k))}`).join('&');
    stageWin = window.open('stage.html' + (keep ? '?' + keep : ''), LINK.window, 'popup=yes,width=1280,height=720'); return stageWin;
  };
  app.fullscreen = (on = document.fullscreenElement !== sheet) => { try { return on ? sheet.requestFullscreen() : document.exitFullscreen(); } catch { return null; } };
  window.addEventListener('pagehide', () => link.send('gone', {}));

  /* ---- the frame's place ---- */
  function place() {
    const slot = $('screen'), full = document.fullscreenElement === sheet;
    if (slot && sheet.parentNode !== slot && !full) { slot.appendChild(sheet); holder.hidden = true; }
    if (!slot && sheet.parentNode !== holder) { holder.hidden = false; holder.appendChild(sheet); }
    theatre.fit();
  }
  let laying = false;
  const relayout = () => { if (laying) return; laying = true; try { place(); ui('resize'); } finally { laying = false; } };
  window.addEventListener('resize', relayout); document.addEventListener('fullscreenchange', relayout);

  /* ---- one frame ---- */
  theatre.clockFrom(() => ({ t: cur ? P.time : 0, playing: !!cur && state === 'playing' && P.playing, ended: state === 'ended' }));
  let last = 0, fpsT = 0, fpsN = 0, stat = null, mouthT = 0;
  if (DEBUG) { stat = document.createElement('div'); stat.id = 'apstat'; document.body.appendChild(stat); }
  function tick(dt) {
    const N = app.now, T = theatre.now;
    N.song = info(); N.t = cur ? P.time : 0; N.duration = cur ? cur.duration : 0; N.playing = state === 'playing'; N.measured = !!(cur && cur.pulse); N.dj = save.dj;
    if (cur && state === 'playing' && !P.playing && P.ended) ended();      // an element that never said so
    if (micOn) { const v = clamp(+audio.micLevel || 0, 0, 1); theatre.setMouth(v); if ((mouthT += dt) > 0.05 && app.stage.connected) { mouthT = 0; link.send('mouth', { v }); } if (T.singing && N.playing) { sung += dt; if (v > 0.12) voiced += dt; } }
    const evs = theatre.frame(dt);
    N.cast = theatre.cast();
    if (evs.length) safe(() => audio.handle(evs), 'audio.handle');
    // the line to the stage: a clock message now and then, and notice when it has gone quiet
    if (app.stage.connected) { if (now() - lastBeacon > LINK.beat) sendClock(); if (now() - lastWord > 3500 || (stageWin && stageWin.closed)) { app.stage.connected = false; stageWin = stageWin && stageWin.closed ? null : stageWin; rest(false); tell('stage'); } }
    // the jukebox steps in when nothing is on and nobody is waiting
    if (save.dj && state === 'idle' && !app.queue.length && songs.list.length) { djT += dt; N.djIn = Math.max(0, 5 - djT); if (djT >= 5) { djT = 0; N.djIn = 0; const id = songs.random(); if (id) start(id, '', true); } } else { djT = 0; N.djIn = 0; }
    ui('update', dt);
    if (stat) { fpsN++; fpsT += dt; if (fpsT > 0.5) { const s = theatre.stats, sh = theatre.show; stat.textContent = `${Math.round(fpsN / fpsT)} fps  show ${s.stepMs.toFixed(2)}  draw ${s.drawMs.toFixed(1)}  words ${s.wordMs.toFixed(1)} ms   ${$('gl').width}x${$('gl').height}  t ${T.t.toFixed(1)} beat ${T.beat.toFixed(1)} bpm ${Math.round(T.bpm)} e ${T.energy.toFixed(2)} ${T.phase}${T.singing ? ' sing' : ''}  items ${sh.itemN || 0} figs ${(sh.figures || []).length}${app.stage.connected ? '  [stage ' + app.stage.fps + ' fps]' : ''}`; fpsN = fpsT = 0; } }
  }
  function frame(t) { nextFrame(frame); const dt = Math.min(0.1, (t - last) / 1000 || 0); last = t; tick(dt); }
  /** Tests: n steps of 1/60 s. With no real sound the song's clock is moved by hand, so it works in a tab that is hidden. */
  app.step = (n = 1) => { for (let i = 0; i < n; i++) { if (P.advance) P.advance(STEP); tick(STEP); } return +theatre.now.t.toFixed(3); };
  app.bench = (n = 120) => { let a = 0, worst = 0; for (let i = 0; i < n; i++) { if (P.advance) P.advance(STEP); const t0 = now(); tick(STEP); if (app.renderer.gl) app.renderer.gl.finish(); const d = now() - t0; a += d; worst = Math.max(worst, d); } return { frames: n, ms: +(a / n).toFixed(2), worstMs: +worst.toFixed(1), show: +theatre.stats.stepMs.toFixed(3), draw: +theatre.stats.drawMs.toFixed(2), words: +theatre.stats.wordMs.toFixed(2) }; };

  /* ---- the interface ---- */
  if (uiM && uiM.createUI) app.ui = safe(() => uiM.createUI(app), 'createUI') || null;
  relayout();
  if (typeof ResizeObserver === 'function') { const ro = new ResizeObserver(relayout), sc = $('screen'); if (sc) ro.observe(sc); }
  if (!app.ui) {      // the stage alone: space plays and pauses, the cue keys work, a double click is full screen
    window.addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); app.toggle(); } const c = Object.keys(CUES).find((k) => CUES[k].key === e.key); if (c) app.cue(c); });
    sheet.addEventListener('dblclick', () => app.fullscreen());
  }
  $('gl').addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer && songs.addFiles) safe(() => songs.addFiles(e.dataTransfer.items && e.dataTransfer.items.length ? e.dataTransfer.items : e.dataTransfer.files), 'songs.addFiles'); });

  Promise.resolve(safe(() => songs.restore(), 'songs.restore')).catch((err) => console.error(`${TAG} the library could not be read`, err)).then(() => tell('library'));
  link.send('who', {});      // a stage window that is already open answers with hello
  progress(1, 'Ready');
  veil.classList.add('gone'); setTimeout(() => { veil.hidden = true; }, 600);
  tune(); app.screen = 'ready'; app.now.dj = save.dj;
  if (FAKE) await start('fake');
  tell('song');
  if (MANUAL) tick(0); else nextFrame(frame);
}

boot().catch((err) => { console.error(err); fatal('Pooraoke could not start. ' + (err && err.message ? err.message : '')); });
