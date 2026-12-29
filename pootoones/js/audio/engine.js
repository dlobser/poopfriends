// Scraggle Band sound engine: the live AudioContext, the step clock and the public functions.
// js/audio/index.js re-exports the contract from here. Nothing in this file touches `window`,
// `document` or AudioContext until init()/unlock() is called.
//
// Start-up: a moment after init() (once the page has loaded and is idle) the AudioContext is
// made, still asleep, and the clips the current song needs are rendered, so the first press of
// play finds them ready. Rendering needs no tap; only making a sound does, and that is unlock().

import { Mixer, COMP_LOOKAHEAD } from './mixer.js';
import { PRESETS } from './presets.js';
import { chainOf } from './links.js';
import { mixdown } from './mix.js';
import { projectRecordings } from './clips.js';
import { loadRecordings } from './recordings.js';

const START_DELAY = 0.06;      // first step lands this long after play()
const SILENT_AFTER_MS = 350;   // no running AudioContext by then: step silently so the UI still moves
const HIDDEN_SUSPEND_MS = 5000;
const WATCH_MS = 250;          // how often the project is checked for changes (clips to pre-render)
const IDLE_WATCH_MS = 250;     // the same check while nothing is playing
const START_HOLD_MS = 400;     // play waits at most this long for the first bar's clips
const RECORDINGS_WAIT_MS = 4000;
const START_HOLD_STEPS = 4;    // "the first bar"
const WARM_AFTER_MS = 1500;    // the context is made at the first idle moment after load, or by then
const PRUNE_SECONDS = 4;
const EMPTY = [];
const EMPTY_CELLS = [EMPTY];

// How the clock and the audio device are set up. A mouse-and-keyboard machine keeps the tight
// settings the engine was tuned with. A touch device (phone, tablet) trades a little latency for
// headroom: 'balanced' asks for a larger device buffer (about 10-20 ms instead of the smallest
// the hardware offers, which crackles on many Android phones as soon as the CPU is busy), and
// the clock schedules a quarter of a second ahead so a stalled main thread does not make notes
// late. Step events still fire when the sound is heard, whatever the latency.
let tickMs = 25;               // how often the clock wakes up
let lookahead = 0.15;          // seconds of audio scheduled ahead of "now"
let latencyHint = 'interactive';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const nowMs = () => (globalThis.performance ? performance.now() : Date.now());

let cfg = { getProject: () => null, emit: () => {}, loadBlob: async () => null, thrifty: () => false };
let listening = false;

let ctx = null;
let mixer = null;
let opened = false;            // unlock() has been called: from then on context() and analyser() answer
let holding = false;           // play was pressed and the first step is waiting for its clips
let hush = null;               // old iPhones: the silent <audio> that keeps the mute switch from muting us

let playing = false;
let mode = 'song';             // 'song': loop the showing part; 'chain': link play, walk the current song's links
let asked = 'song';            // the mode play() was called with (link play falls back to 'song' while there are no links)
let loop = null;               // the one-bar loop: { bar, partId }, see setLoop
let timer = null;
let nextTime = 0;              // when the next step starts, in seconds on the active clock
let loopOff = false;           // this play() asked for no bar loop
let left = -1;                 // steps still to schedule when play() was given a number of loops; -1: round and round
let clock = 'audio';           // 'audio' (ctx.currentTime) or 'silent' (performance.now)
let needSync = true;
let playedAt = 0;
let sawRunning = false;
// The next step to schedule: the part it is in, and in link play the song (chainId) and the link of it.
// linked: that part is that link of the current song (false while it plays out after a switch of songs,
// or loops a bar of a part that is not in it). fresh: a songstart is due.
const START = { songId: null, chainId: null, link: 0, linked: false, step: 0, fresh: true, looped: false };
let pos = { ...START };

let queue = [];                // events waiting for their sound to be heard: { t, audio, type, payload }
let queueTimer = null;
let hiddenTimer = null;
let runningSince = 0;          // performance time at which the context last started running
let muted = false;
let watchTimer = null;
let watched = 0;               // performance time of the last project check
let heardAt = -1e9;            // performance time at which heardOffset was measured
let heardOffset = 0;           // ms to add to an audio-clock time (in ms) to get when it is heard
const sched = { steps: 0, ms: 0, max: 0 };   // main-thread time spent scheduling, for the test page

/* ------------------------------------------------------------------ set-up */

export function init({ getProject, emit, loadBlob, thrifty } = {}) {
  cfg = {
    getProject: typeof getProject === 'function' ? getProject : () => null,
    emit: typeof emit === 'function' ? emit : () => {},
    loadBlob: typeof loadBlob === 'function' ? loadBlob : async () => null,
    thrifty: typeof thrifty === 'function' ? thrifty : () => false,
  };
  if (!listening && typeof document !== 'undefined') {
    listening = true;
    document.addEventListener('visibilitychange', onVisibility);
    for (const type of ['pointerdown', 'keydown']) globalThis.addEventListener(type, stir, { capture: true, passive: true });
    globalThis.addEventListener('pagehide', onHide);
    globalThis.addEventListener('pageshow', () => { if (!document.hidden) onShow(); });
    try {
      if (globalThis.matchMedia && globalThis.matchMedia('(pointer: coarse)').matches) {
        tickMs = 40;
        lookahead = 0.25;
        latencyHint = 'balanced';
      }
    } catch (e) { /* keep the desktop settings */ }
    const later = () => {
      if (typeof globalThis.requestIdleCallback === 'function') globalThis.requestIdleCallback(warm, { timeout: WARM_AFTER_MS });
      else setTimeout(warm, 300);
    };
    if (document.readyState === 'complete') later();
    else globalThis.addEventListener('load', later, { once: true });
  }
}

// Make the context (asleep until a tap) and start rendering the clips the project needs.
// An OfflineAudioContext needs no tap, so this can happen as soon as the page is idle.
function warm() {
  if (ctx || (typeof document !== 'undefined' && document.hidden)) return;
  if (!ensureContext()) return;
  preloadSamples();
  watch(nowMs());
}

function project() {
  try { return cfg.getProject() || null; } catch (e) { return null; }
}

function emit(type, payload) {
  try { cfg.emit(type, payload); } catch (e) { /* a listener blew up; keep the beat going */ }
}

function ensureContext() {
  if (ctx) return true;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AC) return false;
  try { ctx = new AC({ latencyHint }); } catch (e) {
    try { ctx = new AC(); } catch (e2) { return false; }
  }
  mixer = new Mixer(ctx, { loadBlob: (key) => cfg.loadBlob(key) });
  mixer.out.connect(ctx.destination);
  // a note whose clip is not ready waits for it until this long before its time: two wake-ups
  // of the clock and a little, so the fallback is never scheduled late
  mixer.deferBy = (2 * tickMs + 20) / 1000;
  if (ctx.state === 'running') runningSince = nowMs();
  ctx.addEventListener('statechange', onStateChange);
  startWatching();
  return true;
}

/* ------------------------------------------------- keeping the clips warm */

// Look at the project (a cheap hash, no allocation) and, if it changed, queue the clips it now
// needs. The rendering itself happens in the background, never here.
function watch(wall, now = false) {
  watched = wall;
  if (!mixer) return;
  const p = project();
  if (!p) return;
  const r = loopRange(p);
  mixer.bank.loop = r ? { songId: r.song.id, from: r.from, to: r.to } : null;
  mixer.bank.sync(p, whereNow(p), now);
  if (ctx.currentTime - mixer.pruned > PRUNE_SECONDS) mixer.prune(p.instruments);
}

// Where play() starts: { song, step, link }, or null when there is nothing to play.
function startAt(p) {
  if (!p) return null;
  const r = loopRange(p), links = chainOf(p).links;
  if (r) return { song: r.song, step: r.from, link: mode === 'chain' ? links.indexOf(r.song.id) : 0 };
  if (mode === 'chain') {
    const i = validLink(p, links, 0);
    if (i >= 0) return { song: songById(p, links[i]), step: 0, link: i };
  }
  const song = currentSong(p);
  return song && { song, step: 0, link: 0 };
}

function startReady(p) {
  const at = startAt(p);
  return !at || mixer.bank.ready(p, at.song, at.step, START_HOLD_STEPS);
}

// Where the music is, for the clip bank (it renders what comes next first). null when stopped.
function whereNow(p) {
  if (!playing) return null;
  const chain = mode === 'chain';
  if (pos.songId !== null) {
    // (-1: another song has been picked and starts at its first link when this part ends)
    return { songId: pos.songId, step: pos.step, chainIndex: chain && pos.chainId !== chainOf(p).id ? -1 : pos.link, chain };
  }
  const at = startAt(p);                   // play was pressed and the first step has not been scheduled yet
  return at ? { songId: at.song.id, step: at.step, chainIndex: at.link, chain } : null;
}

function idleWatch() {
  if (playing) return;                 // while playing the step clock does it
  watch(nowMs());
  if (mixer.active.length) mixer.sweep(ctx.currentTime);     // let go of clips that have finished
  doze();
}

// Cool mode (js/core/cool.js): a context that runs keeps the sound hardware and its thread awake even when it plays nothing. So when nothing has been heard or
// touched for QUIET_MS (the longest echo is over by then) it is put to sleep. Whatever wants a sound wakes it (wake(), unlock()), and so does a finger on
// the screen, a moment before what the finger wants is known. Never while the music plays, while a microphone or a film is on it, or on the old iPhones' silent loop.
const QUIET_MS = 20000;
let stirred = 0, dozing = false, users = 0;
/** Somebody else has something on the context (a microphone, a film): it stays awake until the function that comes back is called. */
export function stayAwake() { users++; stir(); let on = true; return () => { if (on) { on = false; users--; stir(); } }; }
function stir() { stirred = nowMs(); if (dozing) { dozing = false; wake(); } }
function doze() {
  if (dozing || playing || users || !opened || !cfg.thrifty() || ctx.state !== 'running' || mixer.active.length || mixer.voices.size || nowMs() - Math.max(stirred, runningSince) < QUIET_MS) return;
  dozing = true;
  try { const p = ctx.suspend(); if (p && p.catch) p.catch(() => { dozing = false; }); } catch (e) { dozing = false; }
}

function startWatching() {
  if (!watchTimer && mixer) watchTimer = setInterval(idleWatch, IDLE_WATCH_MS);
}

function wake() {
  if (!ctx) return;
  stirred = nowMs(); dozing = false;
  if (muted && (typeof document === 'undefined' || !document.hidden)) {
    muted = false;
    mixer.out.gain.setTargetAtTime(mixer.level, ctx.currentTime, 0.02);
  }
  if (!opened) return;                     // never tapped yet: only unlock() may start the context
  claimPlayback();
  if (ctx.state !== 'running') { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* later */ } }
}

/* ------------------------------------------------- the iPhone's silent switch */

// On an iPhone or iPad the ring/silent switch mutes Web Audio, because the browser files it
// under "ambient" sound, like a game's beeps. Where the Audio Session API exists (Safari on
// iOS 17 and later; https://w3c.github.io/audio-session/) the page says it plays music, which the
// switch leaves alone. A session of that type may not record, so the voice recorder asks for
// 'play-and-record' while the microphone is open and hands back 'playback' afterwards
// (js/record/voice-capture.js); that is why only 'auto', the untouched default, is changed here.
// Older iOS has no such switch for a page, but it treats a playing <audio> element as media,
// so there a short silent one loops while the page is in view. Other browsers are not touched.
function claimPlayback() {
  const nav = globalThis.navigator;
  if (!nav) return;
  try {
    const session = nav.audioSession;
    if (session) {
      if (session.type === 'auto') session.type = 'playback';
      return;
    }
  } catch (e) { return; }
  const iOS = /iP(hone|ad|od)/.test(nav.userAgent || '') || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  if (!iOS || typeof document === 'undefined' || document.hidden) return;
  try {
    if (!hush) {
      // a quarter of a second of silence: 8-bit mono WAV, 8000 samples a second
      const n = 2000, wav = new Uint8Array(44 + n), v = new DataView(wav.buffer);
      const text = (at, str) => { for (let i = 0; i < str.length; i++) wav[at + i] = str.charCodeAt(i); };
      text(0, 'RIFF'); v.setUint32(4, 36 + n, true); text(8, 'WAVEfmt '); v.setUint32(16, 16, true);
      v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true);
      v.setUint16(32, 1, true); v.setUint16(34, 8, true); text(36, 'data'); v.setUint32(40, n, true);
      wav.fill(128, 44);
      hush = document.createElement('audio');
      hush.loop = true;
      hush.preload = 'auto';
      hush.setAttribute('playsinline', '');
      hush.setAttribute('x-webkit-airplay', 'deny');
      hush.disableRemotePlayback = true;
      hush.src = 'data:audio/wav;base64,' + btoa(String.fromCharCode.apply(null, wav));
    }
    if (hush.paused) { const p = hush.play(); if (p && p.catch) p.catch(() => {}); }
  } catch (e) { /* no silent loop then: the switch mutes us, as before */ }
}

function dropHush() {
  try { if (hush && !hush.paused) hush.pause(); } catch (e) { /* fine */ }
}

/** Create/resume the AudioContext. Call inside a user gesture; safe to call again and again. */
export async function unlock() {
  const fresh = !opened;
  if (!ensureContext()) return false;
  opened = true;
  stirred = nowMs(); dozing = false;
  claimPlayback();
  if (muted) wake();
  if (ctx.state !== 'running') {
    let p = null;
    try { p = ctx.resume(); } catch (e) { /* not allowed yet */ }
    try {                                    // older iOS only wakes up when a source starts in the gesture
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      s.connect(ctx.destination);
      s.start(0);
    } catch (e) { /* fine */ }
    if (p && p.then) await Promise.race([p.catch(() => {}), new Promise((r) => setTimeout(r, 1200))]);
  }
  if (fresh) { preloadSamples(); watch(nowMs()); }
  // (whoever awaits this, a film above all, starts with the project's recordings here, or without them after a while)
  await Promise.race([loadRecordings(projectRecordings(project())), new Promise((r) => setTimeout(r, RECORDINGS_WAIT_MS))]);
  return ctx.state === 'running';
}

function preloadSamples() {
  const p = project();
  if (!p || !mixer || !Array.isArray(p.instruments)) return;
  for (const inst of p.instruments) if (inst && inst.kind === 'sample' && inst.sample) mixer.loadSample(inst.sample);
  loadRecordings(projectRecordings(p));
}

function onStateChange() {
  if (ctx.state === 'running') runningSince = nowMs();
  // iOS can interrupt the context (phone call, another app). Hand the play button back.
  if (playing && sawRunning && ctx.state !== 'running') stop();
}

function onVisibility() {
  if (document.hidden) onHide(); else onShow();
}

function onHide() {
  stop();
  dropHush();
  if (!ctx) return;
  clearInterval(watchTimer);
  watchTimer = null;
  mixer.bank.pause(true);                      // no rendering in the background
  muted = true;
  mixer.out.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
  clearTimeout(hiddenTimer);
  hiddenTimer = setTimeout(() => {
    if (typeof document !== 'undefined' && document.hidden && ctx && ctx.state === 'running') {
      try { const p = ctx.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* fine */ }
    }
  }, HIDDEN_SUSPEND_MS);
}

function onShow() {
  clearTimeout(hiddenTimer);
  if (!ctx) { warm(); return; }                // the page was loaded out of sight
  mixer.bank.pause(false);
  startWatching();
  wake();
}

/* --------------------------------------------------------------- transport */

export function isPlaying() { return playing; }

/**
 * 'song' loops the showing part, 'chain' (link play) walks the current song's links; both inside the
 * bar loop when one is set. { loop: false } plays without it, for listening to something else
 * (a demo, a kept song) while the board is zoomed in on a bar.
 * { loops: n } goes round n times and stops by itself when the last step has been heard.
 */
export function play(m = 'song', { loop: useLoop = true, loops = 0 } = {}) {
  if (playing) halt();
  mode = asked = m === 'chain' ? 'chain' : 'song';
  if (!opened) unlock(); else wake();
  preloadSamples();
  playing = true;
  clock = 'audio';
  needSync = true;
  sawRunning = false;
  loopOff = !useLoop;
  playedAt = nowMs();
  heardAt = -1e9;
  pos = { ...START };
  const p = project();
  if (mode === 'chain' && validLink(p, chainOf(p).links, 0) < 0) mode = 'song';
  if (loops > 0) { const s = scopeOf(p, mode); left = s ? Math.max(1, Math.round(loops)) * s.steps : -1; }
  // the clips of the first bar come first now, whatever was being rendered; and the first step
  // waits for them a moment (see tick) instead of being played by live voices
  holding = !!(mixer && mixer.useClips);
  watch(playedAt, true);
  emit('transport', { playing: true, mode });
  timer = setInterval(tick, tickMs);
  tick();
}

export function stop() {
  if (!playing) return;
  halt();
  emit('transport', { playing: false, mode });
}

function halt() {
  playing = false;
  loopOff = false;
  left = -1;
  holding = false;
  clearInterval(timer);
  timer = null;
  clearTimeout(queueTimer);
  queueTimer = null;
  queue = [];
  if (mixer) mixer.killPending();
}

// The step clock. Most wake-ups find nothing due and cost a few comparisons; a wake-up that
// schedules a step costs one buffer source per note plus the event payloads.
function tick() {
  if (!playing) return;
  const wall = nowMs();
  const running = !!ctx && ctx.state === 'running';
  if (running) {
    // A context that has only just started runs its clock unevenly for a moment: let it settle.
    if (ctx.currentTime < 0.1 || wall - runningSince < 120) return;
    sawRunning = true;
    if (clock !== 'audio') { clock = 'audio'; needSync = true; }
  } else if (clock === 'audio') {
    if (wall - playedAt < SILENT_AFTER_MS && !sawRunning) return;   // give resume() a moment
    clock = 'silent';
    needSync = true;
  }
  if (holding) {
    // The first bar's clips are still being rendered (play came right after a load, a new
    // tempo, an effect or a song change). They are a few milliseconds each, so wait for them,
    // but never long: after START_HOLD_MS the music starts with whatever is there.
    const p = project();
    if (clock !== 'audio' || wall - playedAt >= START_HOLD_MS || startReady(p)) holding = false;
    else return;
  }
  const now = clock === 'audio' ? ctx.currentTime : wall / 1000;
  if (clock === 'audio') mixer.settle(now);      // notes that were waiting for their clips
  if (needSync || nextTime < now - 0.08) {       // first step, or we fell far behind: do not machine-gun
    nextTime = now + START_DELAY;
    needSync = false;
    heardAt = -1e9;
  }
  let n = 0;
  while (playing && left !== 0 && nextTime < now + lookahead && n < 32) { scheduleStep(now); n++; }
  if (wall - watched > WATCH_MS) watch(wall);
  if (n) {
    const ms = nowMs() - wall;
    sched.steps += n;
    sched.ms += ms;
    if (ms > sched.max) sched.max = ms;
  }
}

function findById(list, id) {
  for (let i = 0; i < list.length; i++) { const x = list[i]; if (x && x.id === id) return x; }
  return null;
}

const songById = (p, id) => (p && Array.isArray(p.songs) ? findById(p.songs, id) : null);

function stepCount(song) {
  const n = Array.isArray(song.steps) ? song.steps.length : 0;
  const bars = Number(song.bars);
  return bars > 0 ? Math.min(n, Math.round(bars) * 4) : n;
}

// A link of `links` (part ids) at or after `from` (wrapping) whose part still exists and has steps; -1: none.
function validLink(p, links, from) {
  for (let k = 0; k < links.length; k++) {
    const i = (from + k) % links.length;
    const s = songById(p, links[i]);
    if (s && stepCount(s) > 0) return i;
  }
  return -1;
}

function currentSong(p) {
  let s = songById(p, p.currentSongId);
  if (s && stepCount(s)) return s;
  const songs = Array.isArray(p.songs) ? p.songs : EMPTY;
  for (let i = 0; i < songs.length; i++) if (songs[i] && stepCount(songs[i]) > 0) return songs[i];
  return null;
}

/* ---- the one-bar loop ---- */

/**
 * Loop one bar of the showing part: setLoop({ bar: 0 }), link play or not; setLoop(null) goes back
 * to the whole part, or to the current song when link play is on. While playing it is heard from the
 * next step that has not been handed to the audio clock yet (that clock runs `lookahead` in front);
 * nothing already scheduled is cut, so there is no gap and echoes ring on. The place in the bar is
 * kept. While stopped, the next play starts at the top of that bar. It stays set until changed.
 * It follows the showing part: show another part and that one's bar is looped (the last bar when it
 * has fewer). It has no effect on a project that does not hold the part it was set on: deleting the part
 * lifts it (play(mode, { loop: false }) ignores it).
 */
export function setLoop(range) {
  const n = range && range.bar != null ? Math.floor(Number(range.bar)) : NaN;
  if (!(n >= 0)) loop = null;
  else {
    const p = project(), song = p ? currentSong(p) : null;
    loop = { bar: n, partId: song ? song.id : null };
    // In link play the app shows whichever part starts. A start that is queued but not heard yet
    // must not take the kid away from the part whose bar was just picked.
    if (playing && song) queue = queue.filter((ev) => ev.type !== 'songstart' || ev.payload.songId === song.id);
  }
  watch(nowMs());
}

/** The loop as it applies now: { bar } (clamped to the bars there are), or null. */
export function getLoop() {
  const r = loopRange(project());
  return r ? { bar: r.from / 4 } : null;
}

// The steps being looped: { song, from, to }, or null when no bar is (or it does not apply here).
function loopRange(p) {
  if (!loop || loopOff || !p) return null;
  const song = currentSong(p);
  if (!song) return null;
  if (loop.partId !== song.id) {
    if (loop.partId !== null && !songById(p, loop.partId)) return null;
    loop.partId = song.id;
  }
  const len = stepCount(song), from = 4 * Math.min(loop.bar, Math.ceil(len / 4) - 1);
  return { song, from, to: Math.min(from + 4, len) };
}

/* ---- where the music is ---- */

function setMode(m) {
  mode = m;
  emit('transport', { playing: true, mode });
}

function goTo(song, step, link = pos.link) {
  if (song.id !== pos.songId || link !== pos.link) pos.fresh = true;
  pos.songId = song.id;
  pos.link = link;
  pos.step = step;
}

// Works out which part and step come next and leaves them in `pos`. Returns the part, or null when
// there is nothing to play. Runs once for every step, on the project as it is at that moment.
function locate(p) {
  const chain = chainOf(p);
  const starting = pos.songId === null;
  const r = loopRange(p);

  if (r) {
    const { song, from, to } = r, inBar = pos.step % 4;
    if (starting) goTo(song, from);
    else if (song.id !== pos.songId || pos.step < from || pos.step >= to) {
      const fresh = song.id !== pos.songId && mode === 'song';    // (in link play the app would take it for the song moving on)
      goTo(song, Math.min(from + inBar, to - 1));
      pos.fresh = fresh;
    }
    if (mode === 'chain') {                       // the link it stands for, if it is one
      if (chain.links[pos.link] !== song.id || pos.chainId !== chain.id) {
        const i = chain.links.indexOf(song.id);
        if (i >= 0) { pos.link = i; pos.chainId = chain.id; }
      }
      pos.linked = pos.chainId === chain.id && chain.links[pos.link] === song.id;
    }
    pos.looped = true;
    return song;
  }
  const released = pos.looped;                    // the bar loop has just been taken off
  pos.looped = false;

  const first = validLink(p, chain.links, 0);
  if (mode === 'chain' && first < 0) setMode('song');             // the song emptied out, or was deleted, underneath us
  let song = null;

  if (mode === 'chain') {
    const same = pos.chainId === chain.id;
    const here = starting ? null : songById(p, pos.songId);
    const left = here ? stepCount(here) - pos.step : 0;           // steps to go in the part that is sounding
    if (starting) { pos.chainId = chain.id; pos.linked = true; goTo(songById(p, chain.links[first]), 0, first); return songById(p, pos.songId); }
    if (released && !(same && chain.links[pos.link] === pos.songId)) {
      // the looped part is not in the song: the song takes over, from the link it was on
      const i = same ? validLink(p, chain.links, pos.link < chain.links.length ? pos.link : 0) : first;
      song = songById(p, chain.links[i]);
      pos.chainId = chain.id; pos.linked = true;
      goTo(song, Math.min(pos.step % 4, stepCount(song) - 1), i);
      pos.fresh = true;
      return song;
    }
    if (!same) {
      // the kid picked another song: the part that is sounding plays to its end, then that song starts
      if (left > 0) { pos.linked = false; return here; }
      pos.chainId = chain.id; pos.linked = true;
      song = songById(p, chain.links[first]);
      goTo(song, 0, first);
      pos.fresh = true;
      return song;
    }
    pos.linked = true;
    const i = validLink(p, chain.links, pos.link < chain.links.length ? pos.link : 0);
    song = songById(p, chain.links[i]);
    if (i !== pos.link || song.id !== pos.songId) goTo(song, 0, i);
    if (pos.step >= stepCount(song)) {
      const n = validLink(p, chain.links, (i + 1) % chain.links.length);
      song = songById(p, chain.links[n]);
      goTo(song, 0, n);
      pos.fresh = true;
    }
    return song;
  }

  song = currentSong(p);
  if (!song) return null;
  const len = stepCount(song);
  if (starting) goTo(song, 0);
  else if (song.id !== pos.songId) goTo(song, pos.step % len);    // showing another part: keep the place in the bar
  if (pos.step >= len) {                                          // end of the part (or bars were removed)
    pos.step = 0;
    pos.fresh = true;
    // link play fell back to this part because its song was empty: with links again, on it goes
    if (asked === 'chain' && first >= 0 && p.chainOn !== false) {
      setMode('chain');
      pos.chainId = chain.id; pos.linked = true;
      song = songById(p, chain.links[first]);
      goTo(song, 0, first);
    }
  }
  return song;
}

function scheduleStep(now) {
  const p = project();
  if (!p) { nextTime += 0.25; return; }
  const song = locate(p);
  if (!playing) return;                           // a listener stopped the music when the mode changed
  if (!song) { stop(); return; }

  const t = nextTime;
  const chainIndex = mode !== 'chain' ? 0 : pos.linked ? pos.link : -1;
  const stepDur = 60 / clamp(Number(song.tempo) || 200, 30, 600);
  const audible = clock === 'audio';
  if (pos.fresh) {
    pos.fresh = false;
    emitAt(t, 'songstart', { songId: song.id, chainIndex });
  }

  if (audible) mixer.setMaster(p.masterFx, stepDur);
  const step = song.steps[pos.step];
  const cells = step && Array.isArray(step.cells) && step.cells.length ? step.cells : EMPTY_CELLS;
  const n = Math.min(cells.length, 4);
  const cellDur = stepDur / n;
  const insts = Array.isArray(p.instruments) ? p.instruments : EMPTY;
  const soonest = now + 0.002;
  for (let c = 0; c < n; c++) {
    const ct = t + c * cellDur;
    const cell = Array.isArray(cells[c]) ? cells[c] : EMPTY;
    const notes = [];                             // handed to the listeners, so it has to be a new array
    for (let k = 0; k < cell.length; k++) {
      const note = cell[k];
      if (notes.length >= 4 || !note) continue;
      const inst = findById(insts, note.inst);
      if (!inst) continue;
      const pitch = Number(note.pitch) || 0;
      if (audible) {
        // the note may have its own preset and effects (notes.js): the mixer works out what it sounds like
        try { mixer.playNote(inst, pitch, ct > soonest ? ct : soonest, cellDur, note); } catch (e) { /* one bad note must not stop the band */ }
      }
      notes.push({ inst: note.inst, pitch });
    }
    emitAt(ct, 'step', { songId: song.id, chainIndex, step: pos.step, cell: c, notes, time: audible ? ct : 0, dur: cellDur });
  }

  nextTime = t + stepDur;
  pos.step++;
  if (left > 0 && --left === 0) emitAt(nextTime, 'end');      // the last one: stop when it has been heard
}

/* ------------------------------------------- events timed to what is heard */

// What to add to an audio-clock time (in ms) to get the performance.now() at which that moment
// reaches the listener's ears.
function measureHeardOffset(wall) {
  return wall - speakerTime(wall) * 1000 + COMP_LOOKAHEAD * 1000;
}

// The AudioContext time of the sample that is at the speaker right now.
function speakerTime(wall) {
  const lat = clamp((Number(ctx.outputLatency) || 0) + (Number(ctx.baseLatency) || 0), 0, 0.5);
  let heardNow = ctx.currentTime - lat;                   // the context time at the speaker right now
  // getOutputTimestamp pairs "the sample at the speaker" with a performance.now() reading, which
  // is steadier than currentTime (that one moves in chunks of a whole device buffer).
  try {
    const ts = ctx.getOutputTimestamp ? ctx.getOutputTimestamp() : null;
    const age = ts ? wall - ts.performanceTime : -1;
    if (ts && ts.contextTime > 0 && age > -5 && age < 200) {
      const h = ts.contextTime + age / 1000;
      const behind = ctx.currentTime - h;                 // the latency this reading implies
      if (behind > -0.02 && behind < 0.6) heardNow = h;
    }
  } catch (e) { /* keep the estimate */ }
  return heardNow;
}

// When (performance.now) a queued event is due. Events keep their audio-clock time and are
// converted with the newest latency reading each time the queue is looked at, so a reading
// taken while the audio device was still settling (the first note after a tap) is corrected
// before the event fires. One reading serves every event handled in the same few milliseconds.
function dueOf(ev, wall) {
  if (!ev.audio) return ev.t * 1000;                      // the silent clock already runs on performance.now
  if (wall - heardAt > 12 && ctx) { heardAt = wall; heardOffset = measureHeardOffset(wall); }
  return ev.t * 1000 + heardOffset;
}

function emitAt(t, type, payload) {
  queue.push({ t, audio: clock === 'audio', type, payload });
  armQueue();
}

// Long timers can fire a whole system tick (about 16 ms on Windows) late, so sleep until shortly
// before the event and then close in with short timers, which browsers keep precise.
function armQueue() {
  if (queueTimer || !queue.length) return;
  const wall = nowMs();
  const wait = dueOf(queue[0], wall) - wall;
  queueTimer = setTimeout(flushQueue, wait > 26 ? wait - 22 : clamp(wait, 0, 3));
}

function flushQueue() {
  queueTimer = null;
  const wall = nowMs();
  while (playing && queue.length && dueOf(queue[0], wall) <= wall + 1.5) {
    const ev = queue.shift();
    if (ev.type === 'end') { stop(); return; }
    emit(ev.type, ev.payload);
  }
  armQueue();
}

/* ---------------------------------------------------------------- previews */

function stepSeconds(p) {
  const song = p ? currentSong(p) : null;
  return 60 / clamp(Number(song && song.tempo) || 200, 30, 600);
}

/**
 * One shot through that instrument's effects (and the master effects).
 * options: { preset, fx } to hear one note as it would sound with its own preset and/or effects
 * (the same rules as a note's own: see notes.js), without touching the project.
 */
export function preview(instrumentId, pitch = 0, options = null) {
  const p = project();
  const inst = p && Array.isArray(p.instruments) ? p.instruments.find((x) => x && x.id === instrumentId) : null;
  if (!inst) return;
  if (!opened) unlock(); else wake();
  if (!ctx) return;
  const dur = stepSeconds(p);
  const note = options && typeof options === 'object' ? { preset: options.preset, fx: options.fx } : null;
  const fire = () => {
    mixer.setMaster(p.masterFx, dur);
    return mixer.playNote(inst, Number(pitch) || 0, ctx.currentTime + 0.012, dur, note);
  };
  try {
    const v = fire();
    // a freshly recorded sound may still be decoding: play it as soon as it is ready
    if (!v && inst.kind === 'sample' && inst.sample) {
      const asked = nowMs();
      mixer.loadSample(inst.sample).then((buf) => { if (buf && nowMs() - asked < 1500) { try { fire(); } catch (e) { /* skip */ } } });
    }
  } catch (e) { /* skip the note */ }
}

export function previewPreset(presetId, pitch = 0) {
  if (!PRESETS[presetId]) return;
  if (!opened) unlock(); else wake();
  if (!ctx) return;
  const p = project();
  const dur = stepSeconds(p);
  try {
    mixer.setMaster(p && p.masterFx, dur);
    mixer.playPreset(presetId, Number(pitch) || 0, ctx.currentTime + 0.012, dur);
  } catch (e) { /* skip the note */ }
}

/**
 * A recording was replaced: forget it, and every clip made from it (those of notes with their own
 * effects too); they are rendered again in the background. key: its blob key, or the id of the
 * instrument that plays it.
 */
export function invalidateSample(key) {
  if (!mixer) return;
  const p = project();
  const inst = p && Array.isArray(p.instruments) ? findById(p.instruments, key) : null;
  mixer.invalidateSample(inst && inst.sample ? inst.sample : key);      // (the next look at the project, a quarter of a second at most, re-renders)
}

/* ----------------------------------------------------- music that goes out */

// What goes round, as a list of stretches: { kind: 'bar' | 'song' | 'part', bar, pieces: [{ song, from, to }], steps }.
// m: 'chain' or 'song' as for play(); a bar loop that applies comes first either way.
function scopeOf(p, m) {
  if (!p) return null;
  const r = loopRange(p), pieces = [];
  let kind = 'bar';
  if (r) pieces.push(r);
  else {
    kind = m === 'chain' ? 'song' : 'part';
    if (m === 'chain') {
      for (const id of chainOf(p).links) { const s = songById(p, id), n = s ? stepCount(s) : 0; if (n) pieces.push({ song: s, from: 0, to: n }); }
    } else { const s = currentSong(p); if (s) pieces.push({ song: s, from: 0, to: stepCount(s) }); }
  }
  let steps = 0;
  for (const x of pieces) steps += x.to - x.from;
  return steps ? { kind, bar: r ? r.from / 4 : null, pieces, steps } : null;
}
// Whatever the play button plays: the zoomed bar, else the current song in link play, else the showing part.
function scopeNow(p) {
  return (p && p.chainOn && scopeOf(p, 'chain')) || scopeOf(p, 'song');
}

/**
 * What a file or a film would hold: { kind: 'bar' | 'song' | 'part', bar, partIds (in playing order), steps,
 * notes, seconds } of one loop of it, or null when there is nothing. notes 0: it is silent.
 */
export function mixInfo() {
  const p = project(), s = scopeNow(p);
  if (!s) return null;
  let notes = 0, seconds = 0;
  for (const { song, from, to } of s.pieces) {
    seconds += (to - from) * 60 / clamp(Number(song.tempo) || 200, 30, 600);
    for (let i = from; i < to; i++) for (const cell of (song.steps[i] && song.steps[i].cells) || EMPTY) {
      if (Array.isArray(cell)) for (const n of cell) if (n && findById(p.instruments || EMPTY, n.inst)) notes++;
    }
  }
  return { kind: s.kind, bar: s.bar, partIds: s.pieces.map((x) => x.song.id), steps: s.steps, notes, seconds };
}

/**
 * Render whatever mixInfo() describes, faster than it plays and without making a sound; the music may
 * go on meanwhile, and so may the kid: it is the project as it was when this was called.
 *   loops      how many times round (default 1)
 *   seamless   false: from silence, and on until the last echo has died away.
 *              true: exactly `loops` loops long, with what rings over the end already sounding at the
 *              start, so that the file goes round without a gap or a click.
 *   onProgress called with 0..1.   signal: an AbortSignal; the promise rejects with its reason.
 * Resolves to { channels: [left, right], sampleRate, kind, loopSeconds, loopFrames }. loopFrames is where the
 * last loop ends, in samples. Rejects with code 'empty' when there is nothing to hear. See mix.js.
 */
export async function renderMix({ loops = 1, seamless = false, onProgress = null, signal = null } = {}) {
  const p = project(), scope = scopeNow(p);
  const fail = (code) => Object.assign(new Error('renderMix: ' + code), { code });
  if (!scope || !mixInfo().notes) throw fail('empty');
  if (!ensureContext() || !mixer.bank.enabled) throw fail('unsupported');
  return mixdown({ scope, project: p, live: mixer }, { loops: Math.max(1, Math.round(loops) || 1), seamless: !!seamless, onProgress, signal });
}

/**
 * The band as a MediaStream, for recording a film: { stream, delay, stop() }. The speakers go on. It comes
 * `delay` seconds after the graph makes it, which is when the speakers have it too, and so when the `step`
 * events fire: what is drawn from those and what is recorded here stay together.
 */
export function capture() {
  if (!opened || !ctx || typeof ctx.createMediaStreamDestination !== 'function') return null;
  const dest = ctx.createMediaStreamDestination(), late = ctx.createDelay(1);
  late.delayTime.value = clamp(ctx.currentTime - speakerTime(nowMs()), 0, 0.5);
  const from = mixer.out;
  from.connect(late);
  late.connect(dest);
  const done = stayAwake();
  return {
    stream: dest.stream,
    delay: late.delayTime.value,
    stop() {
      done();
      try { from.disconnect(late); late.disconnect(); } catch (e) { /* already gone */ }
      for (const t of dest.stream.getTracks()) t.stop();
    },
  };
}

export function analyser() { return mixer && opened ? mixer.analyser : null; }
export function context() { return opened ? ctx : null; }

/** For the test page only: voice and clip-cache counts, the clock in use and its cost. */
export function debugStats() {
  return {
    ...(mixer ? mixer.stats() : {}), playing, mode, asked, loop: getLoop(), looping: playing && pos.looped, chainId: pos.chainId, clock, queued: queue.length, state: ctx ? ctx.state : 'none', muted, opened, holding,
    session: (() => { try { return (globalThis.navigator && navigator.audioSession && navigator.audioSession.type) || null; } catch (e) { return null; } })(),
    hush: hush ? (hush.paused ? 'paused' : 'playing') : null,
    sched: { steps: sched.steps, ms: +sched.ms.toFixed(2), max: +sched.max.toFixed(2) },
    tuning: { tickMs, lookahead, latencyHint },
  };
}

/** For the test page only: the live Mixer (null before unlock). */
export function debugMixer() { return mixer; }
