// STUB audio: a working step clock with oscillator blips, implementing the PLAN.md §7 audio contract.
// The real engine lives in js/audio/index.js; js/deps.js decides which one the app uses.
// No imports from the rest of the app.
//
// Stub notes: the clock runs on setTimeout + performance.now() (good enough to build the UI against,
// and it keeps stepping even when the AudioContext is still suspended). Effects are ignored.
// In `step` events, `time` is AudioContext seconds (0 while suspended) and `dur` is seconds.
// Songs may have 1 to 8 bars. A note may carry its own `preset` (synth instruments, same family);
// the stub plays it instead of the instrument's. A note's own `gain` replaces the instrument's; its `fx` is ignored like every effect.

const FAMILY_DEFS = {
  snare:    { kind: 'noise', filter: 'bandpass', freq: 1900, dur: 0.13, body: 185 },
  kick:     { kind: 'drop', from: 160, to: 46, dur: 0.2 },
  hat:      { kind: 'noise', filter: 'highpass', freq: 7000, dur: 0.05 },
  shaker:   { kind: 'noise', filter: 'bandpass', freq: 5200, dur: 0.09 },
  bass:     { kind: 'tone', wave: 'sawtooth', midi: 36, dur: 0.3, vol: 0.3 },
  pluck:    { kind: 'tone', wave: 'triangle', midi: 60, dur: 0.22, vol: 0.4 },
  flute:    { kind: 'tone', wave: 'sine', midi: 72, dur: 0.28, vol: 0.3, attack: 0.04, vibrato: 6 },
  keytar:   { kind: 'tone', wave: 'square', midi: 60, dur: 0.18, vol: 0.14 },
  bubble:   { kind: 'tone', wave: 'sine', midi: 55, dur: 0.16, vol: 0.35, sweep: 2 },
  theremin: { kind: 'tone', wave: 'sine', midi: 67, dur: 0.34, vol: 0.28, attack: 0.05, vibrato: 7 },
  bell:     { kind: 'tone', wave: 'sine', midi: 72, dur: 0.45, vol: 0.3, partial: 2.76 },
  organ:    { kind: 'tone', wave: 'square', midi: 60, dur: 0.3, vol: 0.1, partial: 2 },
  meow:     { kind: 'meow', dur: 0.32 },
};
// Four variations per family: plain, long, high and short, low.
const VARIANTS = [{ mul: 1, len: 1 }, { mul: 1, len: 1.8 }, { mul: 2, len: 0.7 }, { mul: 0.5, len: 1.3 }];

export const FAMILIES = {};
export const PRESETS = {};
for (const [family, def] of Object.entries(FAMILY_DEFS)) {
  FAMILIES[family] = VARIANTS.map((v, i) => {
    const id = `${family}-${i}`;
    PRESETS[id] = { family, ...def, ...v };
    return id;
  });
}

let cfg = null;
let ctx = null, master = null, tap = null, noiseBuf = null;
let playing = false, mode = 'song', timer = null, nextAt = 0;
let pos = { songId: null, chainIndex: 0, step: 0, cell: 0 };
let loop = null;             // setLoop({ bar }): that bar of the showing part goes round
let loopOff = false;

// The links of the current song (project.chains + currentChainId, or the older single project.chain).
function currentLinks(p) {
  const list = Array.isArray(p.chains) ? p.chains.find((c) => c && c.id === p.currentChainId)?.links : p.chain;
  return Array.isArray(list) ? list : [];
}
const samples = new Map();   // blob key -> AudioBuffer | Promise<AudioBuffer|null>

export function init({ getProject, emit, loadBlob }) {
  cfg = { getProject, emit, loadBlob };
}

export async function unlock() {
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.6;
    const comp = ctx.createDynamicsCompressor();
    tap = ctx.createAnalyser();
    tap.fftSize = 256;
    master.connect(comp); comp.connect(tap); tap.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});   // not awaited: it never settles without a gesture
}

export function analyser() { return tap; }
export function context() { return ctx; }
export function isPlaying() { return playing; }

// Stub notes: a change of song is taken up at once instead of at the end of the part.
export function setLoop(range) {
  const bar = range && range.bar != null ? Math.floor(+range.bar) : NaN;
  loop = bar >= 0 ? { bar } : null;
}
export function getLoop() {
  const p = cfg?.getProject(), song = p && (p.songs.find((s) => s.id === p.currentSongId) ?? p.songs[0]);
  return loop && !loopOff && song ? { bar: Math.min(loop.bar, Math.ceil(song.steps.length / 4) - 1) } : null;
}

export function play(m = 'song', { loop: useLoop = true } = {}) {
  if (!cfg) return;
  clearTimeout(timer);
  mode = m === 'chain' ? 'chain' : 'song';
  playing = true;
  loopOff = !useLoop;
  pos = { songId: null, chainIndex: 0, step: 0, cell: 0 };
  unlock();
  cfg.emit('transport', { playing: true, mode });
  nextAt = performance.now() + 40;
  timer = setTimeout(tick, 40);
}

export function stop() {
  clearTimeout(timer);
  timer = null;
  if (!playing) return;
  playing = false;
  loopOff = false;
  cfg.emit('transport', { playing: false, mode });
}

function tick() {
  if (!playing) return;
  const p = cfg.getProject();
  const lap = getLoop();
  const chain = mode === 'chain' && !lap ? currentLinks(p) : [];
  let song = null;
  if (chain.length) {
    pos.chainIndex %= chain.length;
    song = p.songs.find((s) => s.id === chain[pos.chainIndex]) ?? null;
  }
  if (!song) song = p.songs.find((s) => s.id === p.currentSongId) ?? p.songs[0];
  if (!song || !song.steps.length) { stop(); return; }
  if (song.id !== pos.songId) { pos.songId = song.id; pos.step = 0; pos.cell = 0; }
  if (pos.step >= song.steps.length) { pos.step = 0; pos.cell = 0; }
  if (lap && Math.floor(pos.step / 4) !== lap.bar) { pos.step = lap.bar * 4; pos.cell = 0; }
  const chainIndex = chain.length ? pos.chainIndex : lap && mode === 'chain' ? currentLinks(p).indexOf(song.id) : 0;
  if (pos.cell === 0 && (lap ? !pos.begun : pos.step === 0)) cfg.emit('songstart', { songId: song.id, chainIndex });
  pos.begun = true;

  const cells = song.steps[pos.step].cells;
  if (pos.cell >= cells.length) pos.cell = 0;
  const notes = cells[pos.cell] ?? [];
  const tempo = Math.min(320, Math.max(90, +song.tempo || 200));
  const dur = 60 / tempo / cells.length;
  for (const n of notes) {
    const inst = p.instruments.find((i) => i.id === n.inst);
    if (inst) trigger(inst, n.pitch, n);
  }
  cfg.emit('step', {
    songId: song.id, chainIndex, step: pos.step, cell: pos.cell,
    notes: notes.map((n) => ({ inst: n.inst, pitch: n.pitch })),
    time: ctx && ctx.state === 'running' ? ctx.currentTime : 0, dur,
  });

  pos.cell++;
  if (pos.cell >= cells.length) {
    pos.cell = 0;
    pos.step++;
    if (lap) { if (pos.step % 4 === 0 || pos.step >= song.steps.length) pos.step = lap.bar * 4; }
    else if (pos.step >= song.steps.length) {
      pos.step = 0;
      if (chain.length) pos.chainIndex = (pos.chainIndex + 1) % chain.length;
    }
  }
  const now = performance.now();
  nextAt += dur * 1000;
  if (nextAt < now - 400) nextAt = now;        // the tab was asleep: do not machine-gun to catch up
  timer = setTimeout(tick, Math.max(0, nextAt - now));
}

export function preview(instrumentId, pitch = 0, { preset, fx, gain } = {}) {
  if (!cfg) return;
  unlock();
  const inst = cfg.getProject().instruments.find((i) => i.id === instrumentId);
  if (inst) trigger(inst, pitch, { preset, fx, gain });
}

export function previewPreset(presetId, pitch = 0) {
  unlock();
  if (PRESETS[presetId]) synth(PRESETS[presetId], pitch, 1);
}

export function invalidateSample(key) {
  samples.delete(key);
}

// ---------- sound ----------
const LADDER = [0, 2, 4, 7, 9];   // major pentatonic
const semis = (pitch) => 12 * Math.floor(pitch / 5) + LADDER[((pitch % 5) + 5) % 5];
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const ready = () => ctx && ctx.state === 'running';

function trigger(inst, pitch = 0, note = null) {
  if (!ready()) return;
  const gain = Number.isFinite(note?.gain) ? note.gain : Number.isFinite(inst.gain) ? inst.gain : 1;
  if (inst.kind === 'sample' && inst.sample) { sample(inst.sample, pitch, gain); return; }
  const own = note && PRESETS[note.preset];
  const base = PRESETS[inst.preset];
  synth((own && (!base || own.family === base.family) ? own : base) ?? PRESETS['pluck-0'], pitch, gain);
}

function env(vol, dur, attack = 0.008) {
  const t = ctx.currentTime, g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
  g.connect(master);
  return g;
}
function osc(type, freq, dur, out) {
  const t = ctx.currentTime, o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.connect(out);
  o.start(t);
  o.stop(t + dur + 0.08);
  return o;
}
function synth(pr, pitch, gain) {
  if (!ready()) return;
  const t = ctx.currentTime, dur = pr.dur * pr.len, shift = Math.pow(2, semis(pitch) / 12) * pr.mul;
  if (pr.kind === 'noise') {
    const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter();
    src.buffer = noiseBuf;
    fl.type = pr.filter;
    fl.frequency.value = pr.freq * Math.pow(shift, 0.5);
    src.connect(fl); fl.connect(env(0.5 * gain, dur, 0.002));
    src.start(t); src.stop(t + dur + 0.05);
    if (pr.body) osc('sine', pr.body * pr.mul, dur, env(0.5 * gain, dur * 0.8)).frequency.exponentialRampToValueAtTime(60, t + dur);
  } else if (pr.kind === 'drop') {
    osc('sine', pr.from * shift, dur, env(0.9 * gain, dur, 0.004)).frequency.exponentialRampToValueAtTime(pr.to * pr.mul, t + dur);
  } else if (pr.kind === 'meow') {
    const o = osc('triangle', 520 * shift, dur, env(0.34 * gain, dur, 0.02));
    o.frequency.linearRampToValueAtTime(900 * shift, t + dur * 0.3);
    o.frequency.linearRampToValueAtTime(470 * shift, t + dur);
  } else {
    const f = mtof(pr.midi) * shift, out = env(pr.vol * gain, dur, pr.attack ?? 0.008);
    const o = osc(pr.wave, pr.sweep ? f / pr.sweep : f, dur, out);
    if (pr.sweep) o.frequency.exponentialRampToValueAtTime(f, t + dur * 0.7);
    if (pr.partial) osc('sine', f * pr.partial, dur * 0.6, env(pr.vol * 0.35 * gain, dur * 0.6));
    if (pr.vibrato) {
      const l = ctx.createOscillator(), lg = ctx.createGain();
      l.frequency.value = pr.vibrato;
      lg.gain.value = f * 0.012;
      l.connect(lg); lg.connect(o.frequency);
      l.start(t); l.stop(t + dur + 0.08);
    }
  }
}

function sample(key, pitch, gain) {
  const hit = samples.get(key);
  if (hit && !(hit instanceof Promise)) {
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = hit;
    src.playbackRate.value = Math.pow(2, semis(pitch) / 12);
    g.gain.value = gain;
    src.connect(g); g.connect(master);
    src.start();
    return;
  }
  if (hit) return;                                   // still decoding; the next trigger will sound
  const loading = Promise.resolve(cfg.loadBlob(key))
    .then((blob) => (blob ? blob.arrayBuffer() : null))
    .then((buf) => (buf ? ctx.decodeAudioData(buf) : null))
    .then((audio) => {
      if (samples.get(key) !== loading) return;      // invalidated while loading
      if (audio) { samples.set(key, audio); sample(key, pitch, gain); } else samples.delete(key);
    })
    .catch(() => { samples.delete(key); });
  samples.set(key, loading);
}
