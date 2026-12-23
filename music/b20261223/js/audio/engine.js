// Scraggle Band sound engine: the live AudioContext, the step clock and the public functions.
// js/audio/index.js re-exports the contract from here. Nothing in this file touches `window`,
// `document` or AudioContext until init()/unlock() is called.

import { Mixer, COMP_LOOKAHEAD } from './mixer.js';
import { PRESETS } from './presets.js';

const START_DELAY = 0.06;      // first step lands this long after play()
const SILENT_AFTER_MS = 350;   // no running AudioContext by then: step silently so the UI still moves
const HIDDEN_SUSPEND_MS = 5000;
const WATCH_MS = 250;          // how often the project is checked for changes (clips to pre-render)
const IDLE_WATCH_MS = 400;     // the same check while nothing is playing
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

let cfg = { getProject: () => null, emit: () => {}, loadBlob: async () => null };
let listening = false;

let ctx = null;
let mixer = null;

let playing = false;
let mode = 'song';
let timer = null;
let nextTime = 0;              // when the next step starts, in seconds on the active clock
let clock = 'audio';           // 'audio' (ctx.currentTime) or 'silent' (performance.now)
let needSync = true;
let playedAt = 0;
let sawRunning = false;
let pos = { songId: null, chainIndex: 0, step: 0, fresh: true };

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

export function init({ getProject, emit, loadBlob } = {}) {
  cfg = {
    getProject: typeof getProject === 'function' ? getProject : () => null,
    emit: typeof emit === 'function' ? emit : () => {},
    loadBlob: typeof loadBlob === 'function' ? loadBlob : async () => null,
  };
  if (!listening && typeof document !== 'undefined') {
    listening = true;
    document.addEventListener('visibilitychange', onVisibility);
    globalThis.addEventListener('pagehide', onHide);
    try {
      if (globalThis.matchMedia && globalThis.matchMedia('(pointer: coarse)').matches) {
        tickMs = 40;
        lookahead = 0.25;
        latencyHint = 'balanced';
      }
    } catch (e) { /* keep the desktop settings */ }
  }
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
  ctx.addEventListener('statechange', onStateChange);
  startWatching();
  return true;
}

/* ------------------------------------------------- keeping the clips warm */

// Look at the project (a cheap hash, no allocation) and, if it changed, queue the clips it now
// needs. The rendering itself happens in the background, never here.
function watch(wall) {
  watched = wall;
  if (!mixer) return;
  const p = project();
  if (!p) return;
  mixer.bank.sync(p, playing ? pos : null);
  if (ctx.currentTime - mixer.pruned > PRUNE_SECONDS) mixer.prune(p.instruments);
}

function idleWatch() {
  if (playing) return;                 // while playing the step clock does it
  watch(nowMs());
  if (mixer.active.length) mixer.sweep(ctx.currentTime);     // let go of clips that have finished
}

function startWatching() {
  if (!watchTimer && mixer) watchTimer = setInterval(idleWatch, IDLE_WATCH_MS);
}

function wake() {
  if (!ctx) return;
  if (muted && (typeof document === 'undefined' || !document.hidden)) {
    muted = false;
    mixer.out.gain.setTargetAtTime(mixer.level, ctx.currentTime, 0.02);
  }
  if (ctx.state !== 'running') { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* later */ } }
}

/** Create/resume the AudioContext. Call inside a user gesture; safe to call again and again. */
export async function unlock() {
  const fresh = !ctx;
  if (!ensureContext()) return false;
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
  return ctx.state === 'running';
}

function preloadSamples() {
  const p = project();
  if (!p || !mixer || !Array.isArray(p.instruments)) return;
  for (const inst of p.instruments) if (inst && inst.kind === 'sample' && inst.sample) mixer.loadSample(inst.sample);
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
  if (!ctx) return;
  clearInterval(watchTimer);
  watchTimer = null;
  mixer.bank.paused = true;                    // no rendering in the background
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
  if (mixer) {
    mixer.bank.paused = false;
    mixer.bank.kick();
    startWatching();
  }
  wake();
}

/* --------------------------------------------------------------- transport */

export function isPlaying() { return playing; }

export function play(m = 'song') {
  if (playing) halt();
  mode = m === 'chain' ? 'chain' : 'song';
  if (!ctx) unlock(); else wake();
  preloadSamples();
  playing = true;
  clock = 'audio';
  needSync = true;
  sawRunning = false;
  playedAt = nowMs();
  heardAt = -1e9;
  pos = { songId: null, chainIndex: 0, step: 0, fresh: true };
  const p = project();
  if (mode === 'chain' && !validChainIndex(p, 0, true)) mode = 'song';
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
  const now = clock === 'audio' ? ctx.currentTime : wall / 1000;
  if (needSync || nextTime < now - 0.08) {       // first step, or we fell far behind: do not machine-gun
    nextTime = now + START_DELAY;
    needSync = false;
    heardAt = -1e9;
  }
  let n = 0;
  while (playing && nextTime < now + lookahead && n < 32) { scheduleStep(now); n++; }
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

// First chain slot at or after `from` (wrapping) that points at a song which still exists.
function validChainIndex(p, from, justCheck) {
  const chain = p && Array.isArray(p.chain) ? p.chain : [];
  for (let k = 0; k < chain.length; k++) {
    const i = (from + k) % chain.length;
    const s = songById(p, chain[i]);
    if (s && stepCount(s) > 0) return justCheck ? true : i;
  }
  return justCheck ? false : -1;
}

function currentSong(p) {
  let s = songById(p, p.currentSongId);
  if (s && stepCount(s)) return s;
  const songs = Array.isArray(p.songs) ? p.songs : EMPTY;
  for (let i = 0; i < songs.length; i++) if (songs[i] && stepCount(songs[i]) > 0) return songs[i];
  return null;
}

function scheduleStep(now) {
  const p = project();
  if (!p) { nextTime += 0.25; return; }

  // which song are we in?
  let song = null;
  if (mode === 'chain') {
    const i = validChainIndex(p, pos.chainIndex < (p.chain || []).length ? pos.chainIndex : 0);
    if (i < 0) {                                  // the chain emptied out underneath us
      mode = 'song';
      emit('transport', { playing: true, mode });
    } else {
      if (i !== pos.chainIndex) { pos.chainIndex = i; pos.step = 0; pos.fresh = true; }
      song = songById(p, p.chain[i]);
    }
  }
  if (!song) song = currentSong(p);
  if (!song) { stop(); return; }

  let len = stepCount(song);
  if (song.id !== pos.songId) {                   // switched songs: keep the place in the bar
    if (pos.songId !== null && mode === 'song') pos.step = pos.step % len; else if (pos.songId !== null) pos.step = 0;
    pos.songId = song.id;
    pos.fresh = true;
  }
  if (pos.step >= len) {                          // end of the song (or bars were removed)
    pos.step = 0;
    pos.fresh = true;
    if (mode === 'chain') {
      const i = validChainIndex(p, (pos.chainIndex + 1) % p.chain.length);
      if (i >= 0) {
        pos.chainIndex = i;
        song = songById(p, p.chain[i]);
        pos.songId = song.id;
        len = stepCount(song);
      }
    }
  }

  const t = nextTime;
  const chainIndex = mode === 'chain' ? pos.chainIndex : 0;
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
        try { mixer.playNote(inst, pitch, ct > soonest ? ct : soonest, cellDur); } catch (e) { /* one bad note must not stop the band */ }
      }
      notes.push({ inst: note.inst, pitch });
    }
    emitAt(ct, 'step', { songId: song.id, chainIndex, step: pos.step, cell: c, notes, time: audible ? ct : 0, dur: cellDur });
  }

  nextTime = t + stepDur;
  pos.step++;
}

/* ------------------------------------------- events timed to what is heard */

// What to add to an audio-clock time (in ms) to get the performance.now() at which that moment
// reaches the listener's ears.
function measureHeardOffset(wall) {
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
  return wall - heardNow * 1000 + COMP_LOOKAHEAD * 1000;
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
    emit(ev.type, ev.payload);
  }
  armQueue();
}

/* ---------------------------------------------------------------- previews */

function stepSeconds(p) {
  const song = p ? currentSong(p) : null;
  return 60 / clamp(Number(song && song.tempo) || 200, 30, 600);
}

/** One shot through that instrument's effects (and the master effects). */
export function preview(instrumentId, pitch = 0) {
  const p = project();
  const inst = p && Array.isArray(p.instruments) ? p.instruments.find((x) => x && x.id === instrumentId) : null;
  if (!inst) return;
  if (!ctx) unlock(); else wake();
  if (!ctx) return;
  const dur = stepSeconds(p);
  const fire = () => {
    mixer.setMaster(p.masterFx, dur);
    return mixer.playNote(inst, Number(pitch) || 0, ctx.currentTime + 0.012, dur);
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
  if (!ctx) unlock(); else wake();
  if (!ctx) return;
  const p = project();
  const dur = stepSeconds(p);
  try {
    mixer.setMaster(p && p.masterFx, dur);
    mixer.playPreset(presetId, Number(pitch) || 0, ctx.currentTime + 0.012, dur);
  } catch (e) { /* skip the note */ }
}

export function invalidateSample(key) {
  if (mixer) mixer.invalidateSample(key);
}

export function analyser() { return mixer ? mixer.analyser : null; }
export function context() { return ctx; }

/** For the test page only: voice and clip-cache counts, the clock in use and its cost. */
export function debugStats() {
  return {
    ...(mixer ? mixer.stats() : {}), playing, mode, clock, queued: queue.length, state: ctx ? ctx.state : 'none', muted,
    sched: { steps: sched.steps, ms: +sched.ms.toFixed(2), max: +sched.max.toFixed(2) },
    tuning: { tickMs, lookahead, latencyHint },
  };
}

/** For the test page only: the live Mixer (null before unlock). */
export function debugMixer() { return mixer; }
