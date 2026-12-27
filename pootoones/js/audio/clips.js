// Scraggle Band sound engine: pre-rendered notes.
//
// Synthesising a note live costs a dozen audio nodes and an instrument with effects costs a
// whole channel strip, which is too much for a phone. So every note is rendered once, offline,
// through the same voice and effect code, trimmed, and kept as a small AudioBuffer (a "clip").
// Playing it afterwards costs one AudioBufferSourceNode.
//
//   describe()   everything that decides what one note sounds like, and the keys of its clips
//   ClipBank     the cache (least recently used first out, capped in bytes), the list of clips
//                the project needs, and the background queue that renders them
//
// What is baked into a clip: the voice, the instrument's pitch shift (and the master one, which
// also works by retuning notes), crunch, underwater, wobble, echo and reverb. What is not: the
// instrument's volume (a gain node per instrument) and the master effects (live, see fx.js).
//
// Echo and reverb tails are most of what a clip weighs (a long echo is seconds of stereo for
// every pitch at every tempo). When the clips a project needs would not fit the cache, the bank
// goes "lean": clips are rendered without echo and reverb, and the mixer sends each instrument
// to one echo and one room shared by the whole band instead (Tails in fx.js). It sounds the
// same, since both are linear, and costs a fraction of the memory.
//
// A note with its own preset or effects (notes.js) is described from the instrument it really
// plays through. Clip keys depend on the sound only, never on which instrument or note asked for
// it, so changing an instrument leaves the clips of its notes that override that setting alone,
// and changing one note's override touches only the clips of that note.

import { presetFor, ladderSemis, midiHz, fxRatio } from './presets.js';
import { soundOf } from './notes.js';
import { chainOf } from './links.js';
import { trigger, triggerSample, measure, effDur, sampleSeconds, rng, hashKey, isDrum, isBody, takeAt, recordingsOf } from './voices.js';
import { recState, recording, loadRecordings, recordingLoading } from './recordings.js';
import {
  Rig, Strip, ReverbBank, NOMINAL, UNDERWATER_HZ, WOBBLE_HZ, ECHO_REPEATS, REVERB_SECONDS, echoTime,
  clamp, level, offlineContext, offlineSlot, startRendering,
} from './fx.js';

const MB = 1024 * 1024;
export const CLIP_CAP_BYTES = 24 * MB;       // a modest phone
// How much memory the clips may take on this device. Chrome says roughly how much memory there
// is (navigator.deviceMemory: 0.25 .. 8); Safari and Firefox do not, so a phone or tablet there
// (which is every iPhone) is taken to be a modest one.
export function clipBudget() {
  const nav = globalThis.navigator;
  const gb = nav ? Number(nav.deviceMemory) : 0;
  if (gb > 0) return (gb >= 8 ? 64 : gb >= 4 ? 32 : gb >= 2 ? 20 : 12) * MB;
  let touch = false;
  try { touch = !!(globalThis.matchMedia && globalThis.matchMedia('(pointer: coarse)').matches); } catch (e) { /* no */ }
  return touch || !nav ? CLIP_CAP_BYTES : 48 * MB;
}
const TRIMMED = 0.75;              // a clip ends up about this much of the room set aside for it
const LEAN_ON = 0.9;               // go lean when the baked clips would need more than this much of the cache...
const LEAN_OFF = 0.5;              // ...and back only once they would need less than this (no flip-flopping)
const RANK_STRAY = 98;             // a clip nobody in the project needs (a preset being auditioned)
const MAX_CLIP_SECONDS = 6;        // a long echo at a slow tempo is cut (and faded) here
const BATCH_SECONDS = 12;          // reverb clips are rendered a few at a time, up to this much audio
const BATCH_CLIPS = 6;
const QUANTUM = 128;               // the render block: clips in a batch start on block edges
const TRIM_ABS = 2e-4;             // a clip ends once it stays under -74 dB full scale...
const TRIM_REL = 0.001;            // ...or 60 dB under its own peak, whichever comes first
const TRIM_REL_TAIL = 0.002;       // echo and reverb tails are where the memory goes: those end at -54 dB
const FADE_SECONDS = 0.008;
const TEMPO_SETTLE_MS = 250;       // wait this long after the tempo last moved before re-rendering
const NOTE_CEILING = 2800;         // Hz; the highest fundamental a melodic voice may play
const NOTE_FLOOR = 30;
const LOUDNESS_TILT = 0.35;        // gain follows (root / note) ^ tilt, about 2 dB per octave
const SLIDE_WINDOW = 1.2;          // a theremin slides from its last note if that was this recent
const NOFX = Object.freeze({ echo: 0, reverb: 0, crunch: 0, underwater: 0, wobble: 0, pitch: 0 });
const EMPTY_CELLS = [[]];

const nowMs = () => (globalThis.performance ? performance.now() : Date.now());
const mix = (h, x) => Math.imul(h ^ x, 16777619);
const FX_KEYS = ['echo', 'reverb', 'crunch', 'underwater', 'wobble', 'pitch'];
// A note's own effects as they are written (an invalid value hashes apart from 0: it means "the instrument's").
function rawFx(h, fx) {
  if (!fx || typeof fx !== 'object') return mix(h, 0x5bd1e995);
  for (let i = 0; i < FX_KEYS.length; i++) {
    const v = fx[FX_KEYS[i]];
    h = mix(h, typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 16) + 64 : typeof v === 'string' ? 4096 + v.length : 8191);
  }
  return h;
}

function idle(fn) {
  if (typeof globalThis.requestIdleCallback === 'function') globalThis.requestIdleCallback(fn, { timeout: 80 });
  else setTimeout(fn, 4);
}

function stepsOf(song) {
  const n = song && Array.isArray(song.steps) ? song.steps.length : 0;
  const bars = Number(song && song.bars);
  return bars > 0 ? Math.min(n, Math.round(bars) * 4) : n;
}
const stepDurOf = (song) => 60 / clamp(Number(song && song.tempo) || 200, 30, 600);

/* ------------------------------------------------------------ one note's recipe */

/**
 * Work out one note of an instrument: frequency, loudness tilt, effect levels and the keys its
 * clips are cached under. Pure: the same arguments always give the same answer.
 *
 * A note may have several clips ("variants"): a wobbling or underwater instrument is rendered
 * at a few points of its sweep so that successive notes differ the way they do live, and the
 * random bubble preset gets a few different takes. `keys[v]` is the key of variant v; a sliding
 * preset adds "|g<cents>" for where the slide starts.
 *
 * Some takes of a preset may be recordings (recordings.js): d.takes[v] says which. One whose file is not
 * here yet is synthesized for now (under the key of the synthesized take) and named in d.missing.
 *
 * lean: leave echo and reverb out of the clip (the mixer adds them live, shared by the band).
 * d.e and d.r are what is baked in; d.sendE and d.sendR what is left to the mixer.
 */
export function describe(inst, pitch, cellDur, stepDur, masterPitch = 0, sampleGen = 0, lean = false) {
  const fx = inst.fx || NOFX;
  const c = level(fx.crunch), u = level(fx.underwater), w = level(fx.wobble);
  const sendE = lean ? level(fx.echo) : 0, sendR = lean ? level(fx.reverb) : 0;
  const e = lean ? 0 : level(fx.echo), r = lean ? 0 : level(fx.reverb);
  const ratio = clamp(fxRatio(fx.pitch) * fxRatio(masterPitch), 0.25, 4);
  const hasFx = e + r + c + u + w > 0;
  const d = {
    sample: null, preset: null, f: 0, rate: 1, tilt: 1, dur: 0.3, nominal: 0.3,
    e, r, sendE, sendR, hasFx, fx: hasFx ? { echo: e, reverb: r, crunch: c, underwater: u, wobble: w } : null,
    stepDur, echo: e ? echoTime(stepDur) : 0,
    V: 1, lfoHz: u ? UNDERWATER_HZ[u] : w ? WOBBLE_HZ[w] : 0,
    slide: false, direct: false, base: '', keys: [], seeds: [], hits: null, stepK: 0, takes: null, missing: null,
  };
  let head, durPart = '', random = false;
  if (inst.kind === 'sample') {
    if (!inst.sample) return null;
    d.sample = inst.sample;
    d.rate = clamp(Math.pow(2, ladderSemis(pitch, 60) / 12) * ratio, 0.2, 5);
    d.nominal = NOMINAL.sample;
    d.direct = !hasFx;                       // nothing to bake: the recording itself is the clip
    head = `s:${inst.sample}#${sampleGen}|${Math.round(d.rate * 1e4)}`;
  } else {
    const p = presetFor(inst);
    let f;
    if (isDrum(p)) {
      // drums only lean a little with pitch, unless they are tuned (toms, tings)
      f = (p.tuned ? Math.pow(2, ladderSemis(pitch, p.root) / 12) : Math.pow(2, clamp(Number(pitch) || 0, -12, 12) / 24)) * ratio;
    } else {
      const root = midiHz(p.root);
      f = midiHz(p.root + ladderSemis(pitch, p.root)) * ratio;
      while (f > NOTE_CEILING) f /= 2;            // never squeal: fold very high notes down an octave
      while (f < NOTE_FLOOR) f *= 2;
      // high notes a little softer (plucked strings and voices thin out up there by themselves)
      if (p.engine === 'tone' || p.engine === 'bubble' || (isBody(p) && !p.flat)) d.tilt = clamp(Math.pow(root / f, LOUDNESS_TILT), 0.5, 1.2);
    }
    const dur = effDur(p, cellDur > 0 ? cellDur : stepDur);
    d.preset = p;
    d.f = f;
    d.dur = dur || 0.3;
    d.nominal = NOMINAL[p.family] || 0.3;
    d.slide = !!(p.glide && p.glide.slide);
    random = !!p.random;
    head = `p:${p.id}|${Math.round(f * 1000)}`;
    durPart = `|d${Math.round(dur * 1e5)}`;
  }
  if (d.lfoHz || random) d.V = e || r ? 2 : 4;     // long tails cost memory: fewer versions of those
  const rec = d.preset && d.preset.rec && recState.on ? d.preset.rec : null;
  if (rec && d.V === 1) d.V = Math.min(rec.length, e || r ? 2 : 4);
  const levels = hasFx ? `|x${e}${r}${c}${u}${w}` : '';
  d.base = head + levels;
  const stem = head + durPart + (hasFx ? `${levels}@${Math.round(d.echo * 1e5)}` : '');
  // What a voice's randomness is drawn from: the key the clip has without echo and reverb, so
  // that a note is the same take whether its tail is baked in or added by the mixer.
  const seed = head + durPart + (c + u + w > 0 ? `|x00${c}${u}${w}@0` : '');
  if (rec) d.takes = [];
  for (let v = 0; v < d.V; v++) {
    let take = rec ? takeAt(d.preset, d.f, v) : null;
    if (take && !recording(take.file)) { (d.missing || (d.missing = [])).push(take.file); take = null; }
    if (rec) d.takes.push(take);
    const mark = take ? `${take.file}:` : '';
    d.keys.push(`${mark}${stem}|v${v}`); d.seeds.push(`${mark}${seed}|v${v}`);
  }
  d.hits = new Array(d.V).fill(null);
  return d;
}

/** Every recording the project's instruments and notes can use, by name. */
export function projectRecordings(p) {
  const names = new Set(), add = (sound) => { if (sound && sound.kind !== 'sample') for (const n of recordingsOf(presetFor(sound))) names.add(n); };
  const byId = new Map();
  if (recState.on) for (const x of (p && p.instruments) || []) if (x) { byId.set(x.id, x); add(x); }
  if (byId.size) for (const song of p.songs || []) for (const st of (song && song.steps) || []) for (const cell of (st && st.cells) || []) {
    if (Array.isArray(cell)) for (const n of cell) if (n && n.preset != null && byId.has(n.inst)) add(soundOf(byId.get(n.inst), n));
  }
  return [...names];
}

/** Which variant a note starting at time t plays. `turn` counts that instrument's notes. */
export function variantAt(d, t, turn) {
  if (d.V === 1) return 0;
  if (!d.lfoHz) return turn % d.V;
  const x = t * d.lfoHz;                          // where a free-running sweep would be at t
  return Math.round((x - Math.floor(x)) * d.V) % d.V;
}

/** Where a sliding preset starts, in cents from the note, or null for its usual scoop. */
export function slideFrom(d, lastFreq, lastTime, t) {
  if (!d.slide || !(lastFreq > 0) || t < lastTime || t - lastTime >= SLIDE_WINDOW - 1e-6) return null;
  return Math.round(clamp(1200 * Math.log2(lastFreq / d.f), -2400, 2400));
}

export const clipKey = (d, v, from) => (from == null ? d.keys[v] : `${d.keys[v]}|g${from}`);
export const seedKey = (d, v, from) => (from == null ? d.seeds[v] : `${d.seeds[v]}|g${from}`);

/* ------------------------------------------------------------------ rendering */

// How long a clip can possibly sound, in seconds, before trimming.
function clipSeconds(sr, req, sample) {
  const { d } = req;
  let voice;
  if (d.sample) voice = sample ? sampleSeconds(sample.buffer, d.rate) + 0.01 : 1;
  else voice = measure(sr, d.f, d.preset, { dur: d.dur, from: req.from, take: d.takes && d.takes[req.v], rand: rng(hashKey(seedKey(d, req.v, req.from))) });
  const tail = d.hasFx ? Math.max(ECHO_REPEATS[d.e] * d.echo, REVERB_SECONDS[d.r]) + 0.04 : 0;
  return voice + tail + 0.02;
}

/**
 * Render clips. jobs: [{ req, sample }]. Resolves to one { data: [Float32Array per channel],
 * frames, fade } or null per job.
 *
 * Usually there is one job. Clips with reverb come a few at a time, laid end to end in a single
 * offline context, because setting up the reverb is the one expensive thing that happens on the
 * main thread and this way it happens once for all of them. Each clip gets its own strip and
 * starts on a render-block edge, so it comes out exactly as it would alone.
 */
async function renderClips(sr, jobs, timing) {
  const free = await offlineSlot();
  try {
    return await renderNow(sr, jobs, timing);
  } finally {
    free();
  }
}

async function renderNow(sr, jobs, timing) {
  const t0 = nowMs();
  let total = 0, stereo = false;
  for (const j of jobs) {
    j.at = total;
    // alone, a clip is rendered no further than it will be kept; in a batch it gets all the room
    // its tail could need, so that nothing of it is left ringing when the next clip starts
    const seconds = clipSeconds(sr, j.req, j.sample);
    j.extent = Math.max(2 * QUANTUM, Math.ceil((jobs.length > 1 ? seconds : Math.min(seconds, MAX_CLIP_SECONDS)) * sr));
    total += Math.ceil(j.extent / QUANTUM) * QUANTUM;
    if (j.req.d.r) stereo = true;                           // only reverb is stereo
  }
  const ctx = offlineContext(stereo ? 2 : 1, total, sr);
  const rig = new Rig(ctx, { instant: true });
  const rooms = new ReverbBank(rig, ctx.destination);
  for (const j of jobs) {
    const { d, v, from, key } = j.req, t = j.at / sr;
    let dest = ctx.destination;
    if (d.hasFx) {
      rig.stepDur = d.stepDur;                              // the echo time comes from the tempo
      const strip = new Strip(rig, ctx.destination, rooms, d.lfoHz ? v / d.V : 0, t);
      strip.update(d.fx, 1, d.nominal);
      dest = strip.in;
    }
    if (d.sample) triggerSample(rig, dest, t, j.sample.buffer, d.rate, j.sample.gain);
    else {
      const voice = trigger(rig, dest, t, d.f, d.preset, { dur: d.dur, from, take: d.takes && d.takes[v], rand: rng(hashKey(seedKey(d, v, from))) });
      if (d.tilt !== 1) voice.out.gain.value *= d.tilt;
    }
  }
  if (timing) timing.ms += nowMs() - t0;           // building the graph is the main-thread part
  const rendered = await startRendering(ctx);

  // cut each clip out and trim the silence off its end
  const channels = rendered.numberOfChannels, fade = Math.round(sr * FADE_SECONDS), whole = [];
  for (let c = 0; c < channels; c++) whole.push(rendered.getChannelData(c));
  return jobs.map((j) => {
    const d = j.req.d, n = Math.min(j.extent, Math.ceil(MAX_CLIP_SECONDS * sr));
    const data = whole.map((x) => x.subarray(j.at, j.at + n));
    let peak = 0;
    for (let c = 0; c < channels; c++) {
      const x = data[c];
      for (let i = 0; i < n; i++) {
        const a = Math.abs(x[i]);
        if (a > peak) peak = a; else if (a !== a) return null;    // NaN: never cache a broken render
      }
    }
    const floor = Math.max(TRIM_ABS, peak * (d.e || d.r ? TRIM_REL_TAIL : TRIM_REL));
    let last = 0;
    for (let c = 0; c < channels; c++) {
      const x = data[c];
      let i = n - 1;
      while (i > last && Math.abs(x[i]) <= floor) i--;
      if (i > last) last = i;
    }
    return { data, frames: Math.min(n, Math.max(QUANTUM, last + 1 + fade)), fade };
  });
}

/* ---------------------------------------------------------------------- bank */

export class ClipBank {
  /**
   * ctx: the context the clips will play in (its sample rate is the clips' sample rate).
   * getSample(key) -> { buffer, gain } once decoded, else null.  loadSample(key) -> Promise.
   * genOf(key) -> how many times that recording has been replaced.
   * cap: bytes the clips may take (default: what suits this device, see clipBudget).
   */
  constructor(ctx, { getSample = () => null, loadSample = async () => null, genOf = () => 0, cap = clipBudget() } = {}) {
    this.ctx = ctx;
    this.sr = ctx.sampleRate;
    this.enabled = !!(globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext);
    this.getSample = getSample;
    this.loadSample = loadSample;
    this.genOf = genOf;
    this.cap = cap;

    this.map = new Map();            // key -> clip { key, base, buffer, bytes, dur, used }
    this.latest = new Map();         // base -> newest clip of that sound, played while an exact one renders
    this.bytes = 0;
    this.clock = 0;                  // counts plays; clip.used is the clock at its last play

    this.wanted = new Map();         // key -> request { key, d, v, from, rank }: what the project needs
    this.queue = [];                 // the wanted clips still to render, most urgent first
    this.qi = 0;
    this.urgent = [];                // misses and previews jump the queue
    this.asked = new Set();
    this.inflight = new Map();       // key -> Promise
    this.reserved = 0;               // bytes the clips in flight will need (an upper bound)
    this.failed = new Set();
    this.sizes = new Map();          // key -> seconds a clip may run to (working it out costs a little)
    // never more than two offline contexts at once, and one on a small machine
    this.maxInflight = ((globalThis.navigator && navigator.hardwareConcurrency) || 4) > 4 ? 2 : 1;

    this.lean = false;               // echo and reverb are left to the mixer (the clips would not fit otherwise)
    this.need = 0;                   // bytes the project's clips would take with everything baked in (an estimate)
    this.sigA = -1;                  // hash of the project's notes, sounds and effects
    this.sigB = -1;                  // hash of its tempos
    this.tmpA = 0;
    this.tmpB = 0;
    this.ids = new Map();            // string -> small int, so hashing does not walk strings
    this.loop = null;                // the bar being looped: { songId, from, to } in steps (engine.js sets it)
    this.dirty = false;              // the project changed since the last scan
    this.holdUntil = 0;              // the tempo is still moving: nothing renders before this
    this.paused = false;             // page hidden
    this.kicked = false;
    this.rushed = false;
    this.stats = { renders: 0, batches: 0, renderMs: 0, plays: 0, stale: 0, fallbacks: 0, waited: 0, caught: 0, evictions: 0, skipped: 0, scans: 0, failed: 0, flips: 0 };
  }

  /* ---- noticing changes ---- */

  idOf(s) {
    if (s == null) return 0;
    let n = this.ids.get(s);
    if (n === undefined) { n = this.ids.size + 1; this.ids.set(s, n); }
    return n;
  }

  // Two cheap hashes of the project: everything that changes which clips are needed (tmpA) and
  // the tempos alone (tmpB). No allocation; runs a few times a second.
  signature(p) {
    let a = mix(0x811c9dc5, recState.version), b = 5381;      // (a recording has arrived: other clips are needed)
    const insts = p.instruments;
    if (Array.isArray(insts)) {
      for (let i = 0; i < insts.length; i++) {
        const x = insts[i];
        if (!x) continue;
        const fx = x.fx || NOFX;
        a = mix(a, this.idOf(x.id));
        if (x.kind === 'sample') a = mix(a, this.idOf(x.sample) + 1);
        else a = mix(mix(a, -this.idOf(x.preset)), this.idOf(x.character));
        a = mix(a, (fx.echo | 0) + 3 * (fx.reverb | 0) + 9 * (fx.crunch | 0) + 27 * (fx.underwater | 0) + 81 * (fx.wobble | 0) + 243 * (fx.pitch | 0));
      }
    }
    a = mix(a, (p.masterFx && p.masterFx.pitch) | 0);
    a = mix(a, this.idOf(p.currentSongId));
    a = mix(a, p.chainOn ? 2 : 1);
    const songs = p.songs;
    if (Array.isArray(songs)) {
      for (let s = 0; s < songs.length; s++) {
        const song = songs[s];
        if (!song) continue;
        a = mix(a, this.idOf(song.id));
        a = mix(a, song.bars | 0);
        b = mix(b, Math.round((Number(song.tempo) || 0) * 100));
        const steps = song.steps;
        if (!Array.isArray(steps)) continue;
        for (let i = 0; i < steps.length; i++) {
          const cells = steps[i] && steps[i].cells;
          if (!Array.isArray(cells)) { a = mix(a, 99); continue; }
          a = mix(a, cells.length);
          for (let c = 0; c < cells.length; c++) {
            const cell = cells[c];
            if (!Array.isArray(cell)) continue;
            a = mix(a, cell.length + 7);
            for (let k = 0; k < cell.length; k++) {
              const note = cell[k];
              if (!note) continue;
              a = mix(mix(a, this.idOf(note.inst)), (Number(note.pitch) | 0) + 64);
              if (note.preset != null) a = mix(a, -this.idOf(typeof note.preset === 'string' ? note.preset : '?'));
              if (note.fx != null) a = rawFx(a, note.fx);
            }
          }
        }
      }
    }
    const { links } = chainOf(p);
    for (let i = 0; i < links.length; i++) a = mix(a, this.idOf(links[i]) + 13);
    if (this.loop) a = mix(mix(a, this.idOf(this.loop.songId) + 31), this.loop.from * 64 + this.loop.to);
    this.tmpA = a >>> 0;
    this.tmpB = b >>> 0;
  }

  /**
   * Call often (a few times a second, and from the step clock). Notices a changed project and
   * queues the clips it now needs.
   * where = { songId, step, chainIndex, chain } while playing (chain: link play is on; chainIndex: the
   * link it is at, -1 before the first), else null.
   * now: true when it cannot wait (play was pressed): a tempo that just moved counts as settled.
   */
  sync(p, where, now = false) {
    if (!this.enabled || this.paused || !p) return;
    this.signature(p);
    const t = nowMs();
    if (this.tmpA !== this.sigA) {
      this.dirty = true;
    } else if (this.tmpB !== this.sigB) {
      // only the tempo moved (a slider being dragged): let it settle, the old clips play meanwhile
      this.dirty = true;
      this.holdUntil = t + TEMPO_SETTLE_MS;
    }
    this.sigA = this.tmpA;
    this.sigB = this.tmpB;
    if (now) { this.holdUntil = 0; if (this.pending()) this.dirty = true; }
    if (this.dirty && t >= this.holdUntil) {
      this.dirty = false;
      this.scan(p, where);
    }
  }

  /**
   * Walk the project and list every clip it needs, in the order they will be needed: the song
   * that plays (or will play) first, from the step it is on; then the rest of what the play
   * button plays (the links of the current song, when link play is on); then the other songs' links
   * and the parts nobody links. A bar that is being looped comes before everything, with the slide
   * from its last note back to its first. (In this file `song` is one part: project.songs[].)
   *
   * Every request gets a rank, and they are rendered in that order: 0 the notes the play button
   * plays (one clip of each), 1 each instrument's plain note (for tapping its sticker), 2 and 3
   * the other takes of those two, 4 and 5 the other songs. When the cache is too small for
   * everything, a clip may only push out one of a higher rank number than its own, so what is
   * playing is never thrown out for what is not, and two clips of the same rank never push each
   * other out (which would mean rendering them again and again).
   */
  scan(p, where) {
    this.stats.scans++;
    let plan = this.collect(p, where, false);
    this.need = Math.round(plan.bytes * TRIMMED);
    const lean = this.need > this.cap * (this.lean ? LEAN_OFF : LEAN_ON);
    if (lean) plan = this.collect(p, where, true);
    if (lean !== this.lean) { this.lean = lean; this.stats.flips++; }
    this.wanted = plan.wanted;
    this.queue = plan.queue;
    this.qi = 0;
    this.kick();
  }

  collect(p, where, lean) {
    const insts = Array.isArray(p.instruments) ? p.instruments : [];
    const byId = new Map();
    for (const x of insts) if (x) byId.set(x.id, x);
    const masterPitch = (p.masterFx && p.masterFx.pitch) || 0;
    const wanted = new Map();
    const tiers = [[], [], [], [], [], []];     // by rank
    const memo = new Map();
    let part = 0, bytes = 0;            // part: 0 what the play button plays, 1 sticker taps, 2 the other songs

    const want = (inst, pitch, cellDur, stepDur, lastF, lastT, t, note = null) => {
      if (note) inst = soundOf(inst, note);
      const mk = `${inst.id}|${inst.okey || ''}|${pitch}|${Math.round(cellDur * 1e5)}|${Math.round(stepDur * 1e5)}`;
      let d = memo.get(mk);
      if (d === undefined) {
        d = describe(inst, pitch, cellDur, stepDur, masterPitch, inst.kind === 'sample' ? this.genOf(inst.sample) : 0, lean);
        memo.set(mk, d);
        if (d && d.sample && !this.getSample(d.sample)) this.loadSample(d.sample);
        if (d && d.missing) loadRecordings(d.missing);
      }
      if (!d || d.direct) return d;
      const from = slideFrom(d, lastF, lastT, t);
      for (let v = 0; v < d.V; v++) {
        const key = clipKey(d, v, from);
        if (wanted.has(key)) continue;
        const req = { key, d, v, from, rank: part === 2 ? (v ? 5 : 4) : part + (v ? 2 : 0), bytes: null, seconds: 0 };
        wanted.set(key, req);
        tiers[req.rank].push(req);
        bytes += this.size(req);
      }
      return d;
    };

    // the steps lo to hi (the whole part when left out) in playing order, from step `start`
    const walk = (song, start, lo = 0, hi = stepsOf(song)) => {
      const len = hi - lo;
      if (!len) return;
      const stepDur = stepDurOf(song);
      const last = new Map();           // sliding instruments: id -> { f, t } of their latest note
      let t = 0;
      // the second lap only matters for slides (the first note sliding from the last one)
      for (let lap = 0; lap < 2; lap++) {
        if (lap && !last.size) break;
        for (let k = 0; k < len; k++) {
          const step = song.steps[lo + (start - lo + k) % len];
          const cells = step && Array.isArray(step.cells) && step.cells.length ? step.cells : EMPTY_CELLS;
          const n = Math.min(cells.length, 4), cellDur = stepDur / n;
          for (let c = 0; c < n; c++) {
            const cell = cells[c], ct = t + c * cellDur;
            if (!Array.isArray(cell)) continue;
            let count = 0;
            for (const note of cell) {
              if (count >= 4 || !note) continue;
              const inst = byId.get(note.inst);
              if (!inst) continue;
              count++;
              const l = last.get(inst.id);
              if (lap && !l) continue;
              const d = want(inst, Number(note.pitch) || 0, cellDur, stepDur, l ? l.f : 0, l ? l.t : 0, ct, note);
              if (d && d.slide) { if (l) { l.f = d.f; l.t = ct; } else last.set(inst.id, { f: d.f, t: ct }); }
            }
          }
          t += stepDur;
        }
      }
    };

    const songs = Array.isArray(p.songs) ? p.songs.filter((s) => s && stepsOf(s) > 0) : [];
    const bySong = (id) => songs.find((s) => s.id === id) || null;
    const current = bySong(p.currentSongId) || songs[0] || null;
    const chain = chainOf(p).links.map(bySong);
    const linked = chain.some(Boolean);
    const inChain = linked && (where ? !!where.chain : !!p.chainOn);
    // the song that plays first: the link of the chain that is playing; else the head of the chain;
    // else the song on screen (which is also what is playing when the chain is not being walked,
    // from the next step on, even if the kid has just switched songs)
    const loop = this.loop && current && this.loop.songId === current.id ? this.loop : null;
    let first = loop ? current : where && where.chain ? bySong(where.songId) : null;
    if (!first) first = (inChain && !where && chain.find(Boolean)) || current;
    let at = where && first ? (Number(where.step) || 0) % stepsOf(first) : 0;
    if (loop) {
      if (at < loop.from || at >= loop.to || (where && where.songId !== first.id)) at = loop.from;
      walk(first, at, loop.from, loop.to);
    }
    const done = new Set();
    const take = (song, start = 0) => { if (song && !done.has(song.id)) { done.add(song.id); walk(song, start); } };

    take(first, at);
    if (inChain) {
      // the rest of the chain, from the link after the one that is playing
      const from = where && where.chain ? (Number(where.chainIndex) || 0) + 1 : 1;
      for (let k = 0; k < chain.length; k++) take(chain[(from + k) % chain.length]);
    }
    part = 1;                           // each instrument's plain note, so tapping a sticker is instant
    const tapDur = stepDurOf(current);
    for (const inst of insts) if (inst) want(inst, 0, tapDur, tapDur, 0, 0, 0);
    part = 2;                           // songs the play button does not play
    take(current);
    for (const song of chain) take(song);
    if (Array.isArray(p.chains)) for (const c of p.chains) if (c && Array.isArray(c.links)) for (const id of c.links) take(bySong(id));
    for (const song of songs) take(song);

    return { wanted, queue: [].concat(...tiers), bytes };
  }

  /**
   * Will the next `count` steps of `song`, from `step`, play from clips? Used to hold a start for
   * a moment instead of falling back to live voices. Whatever is missing jumps the queue.
   */
  ready(p, song, step = 0, count = 4) {
    if (!this.enabled || !p || !song) return true;
    const len = stepsOf(song);
    if (!len) return true;
    const insts = Array.isArray(p.instruments) ? p.instruments : [];
    const masterPitch = (p.masterFx && p.masterFx.pitch) || 0;
    const stepDur = stepDurOf(song);
    const last = new Map();             // sliding instruments: where their latest note was
    let ok = true;
    for (let k = 0; k < count && k < len; k++) {
      const st = song.steps[(step + k) % len];
      const cells = st && Array.isArray(st.cells) && st.cells.length ? st.cells : EMPTY_CELLS;
      const n = Math.min(cells.length, 4), cellDur = stepDur / n;
      for (let c = 0; c < n; c++) {
        const cell = cells[c], ct = k * stepDur + c * cellDur;
        if (!Array.isArray(cell)) continue;
        let seen = 0;
        for (const note of cell) {
          if (seen >= 4 || !note) continue;
          let inst = null;
          for (let i = 0; i < insts.length; i++) if (insts[i] && insts[i].id === note.inst) { inst = insts[i]; break; }
          if (!inst) continue;
          seen++;
          const s = soundOf(inst, note);
          const d = describe(s, Number(note.pitch) || 0, cellDur, stepDur, masterPitch, s.kind === 'sample' ? this.genOf(s.sample) : 0, this.lean);
          if (!d) continue;
          if (d.sample && !this.getSample(d.sample)) { this.loadSample(d.sample); ok = false; continue; }
          if (d.missing) { loadRecordings(d.missing); if (d.missing.some(recordingLoading)) { ok = false; continue; } }
          if (d.direct) continue;
          let from = null;
          if (d.slide) {
            const l = last.get(inst.id);
            if (l) from = slideFrom(d, l.f, l.t, ct);
            last.set(inst.id, { f: d.f, t: ct });
          }
          let have = false;
          for (let v = 0; v < d.V && !have; v++) have = this.map.has(clipKey(d, v, from));
          const key = clipKey(d, 0, from);
          if (have || this.failed.has(key)) continue;
          const req = this.wanted.get(key) || { key, d, v: 0, from, rank: RANK_STRAY, bytes: null, seconds: 0 };
          if (this.inflight.has(key)) { ok = false; continue; }
          if (!this.fits(req)) continue;           // no room for it: waiting would not help
          ok = false;
          this.miss(d, 0, from, key);
        }
      }
    }
    return ok;
  }

  /* ---- the cache ---- */

  /** A note wanted a clip that is not there. Never renders here: it only jumps the queue. */
  miss(d, v, from, key) {
    if (!this.enabled || this.asked.has(key) || nowMs() < this.holdUntil) return;
    if (this.inflight.has(key) || this.failed.has(key)) return;
    this.asked.add(key);
    this.urgent.push(this.wanted.get(key) || { key, d, v, from, rank: RANK_STRAY, bytes: null, seconds: 0 });
    this.kick(true);
  }

  insert(key, base, buffer) {
    const clip = { key, base, buffer, bytes: buffer.length * buffer.numberOfChannels * 4, dur: buffer.duration, used: ++this.clock };
    const old = this.map.get(key);
    if (old) this.remove(old);
    this.map.set(key, clip);
    this.latest.set(base, clip);
    this.bytes += clip.bytes;
    this.evict(clip);
    return clip;
  }

  remove(clip) {
    this.map.delete(clip.key);
    this.bytes -= clip.bytes;
    clip.buffer = null;              // anything still holding the clip sees that it is gone
    if (this.latest.get(clip.base) === clip) this.latest.delete(clip.base);
  }

  rankOf(key) {
    const req = this.wanted.get(key);
    return req ? req.rank : RANK_STRAY + 1;
  }

  // Over the limit: clips the project does not need go first (least recently played first),
  // then the ones it needs least.
  evict(keep) {
    while (this.bytes > this.cap) {
      let victim = null, worst = -1;
      for (const clip of this.map.values()) {
        if (clip === keep) continue;
        const rank = this.rankOf(clip.key);
        if (rank > worst || (rank === worst && clip.used < victim.used)) { victim = clip; worst = rank; }
      }
      if (!victim) break;
      this.remove(victim);
      this.stats.evictions++;
    }
  }

  // How long (and so how big) a clip may turn out: an upper bound, before trimming.
  size(req) {
    if (req.bytes != null) return req.bytes;
    let seconds = this.sizes.get(req.key);
    if (seconds === undefined) {
      const sample = req.d.sample ? this.getSample(req.d.sample) : null;
      seconds = Math.min(MAX_CLIP_SECONDS, clipSeconds(this.sr, req, sample));
      if (!req.d.sample || sample) {                 // (a recording still loading is a guess: ask again later)
        if (this.sizes.size > 5000) this.sizes.clear();
        this.sizes.set(req.key, seconds);
      }
    }
    req.seconds = seconds;
    req.bytes = Math.ceil(seconds * this.sr) * (req.d.r ? 8 : 4);
    return req.bytes;
  }

  // Is there room for this clip without throwing out one the project needs as much or more?
  fits(req) {
    const need = this.size(req);
    const used = this.bytes + this.reserved;       // counting the clips being rendered right now
    if (used + need <= this.cap) return true;
    let free = this.cap - used;
    for (const clip of this.map.values()) {
      if (this.rankOf(clip.key) <= req.rank) continue;
      free += clip.bytes;
      if (free >= need) return true;
    }
    return false;
  }

  /** Drop every clip whose key starts with `prefix` (a recording was replaced). */
  forget(prefix) {
    for (const clip of [...this.map.values()]) if (clip.key.startsWith(prefix)) this.remove(clip);
    for (const key of [...this.sizes.keys()]) if (key.startsWith(prefix)) this.sizes.delete(key);
    this.dirty = true;
  }

  clear() {
    for (const clip of [...this.map.values()]) this.remove(clip);
    this.asked.clear();
    this.failed.clear();
    this.dirty = true;
  }

  /* ---- the render queue ---- */

  /** The page went out of sight (nothing renders there) or came back. */
  pause(on) {
    if (this.paused === !!on) return;
    this.paused = !!on;
    if (!on) { this.dirty = true; this.kick(); }
  }

  // fast: a note is waiting for this clip, so do not wait for an idle moment
  kick(fast = false) {
    if (this.paused || !this.enabled) return;
    if (fast) {
      if (this.rushed) return;
      this.rushed = true;
      setTimeout(() => { this.rushed = false; this.pump(); }, 0);
      return;
    }
    if (this.kicked) return;
    this.kicked = true;
    idle(() => { this.kicked = false; this.pump(); });
  }

  needs(req) {
    return !this.map.has(req.key) && !this.inflight.has(req.key) && !this.failed.has(req.key);
  }

  next() {
    while (this.urgent.length) {
      const req = this.urgent.shift();
      this.asked.delete(req.key);
      if (this.needs(req) && this.fits(req)) { req.alone = true; return req; }
    }
    if (nowMs() < this.holdUntil) return null;
    while (this.qi < this.queue.length) {
      const req = this.queue[this.qi++];
      if (!this.needs(req)) continue;
      if (this.fits(req)) { req.alone = false; return req; }
      // The clips being rendered usually come out smaller than the room held for them: ask again
      // when they are done.
      if (this.reserved > 0) { this.qi--; return null; }
      // No room, and the cache is full of clips this project needs as much: this one keeps
      // playing live. (Nothing is thrown out to make room for an equal, so nothing is ever
      // rendered twice over.) Smaller ones further down may still fit.
      this.stats.skipped++;
    }
    return null;
  }

  // Start renders until the limit is in flight. Each finished render comes back through kick(),
  // which waits for an idle moment, so the main thread gets a breather between clips.
  pump() {
    if (this.paused || !this.enabled) return;
    while (this.inflight.size < this.maxInflight) {
      const req = this.next();
      if (!req) return;
      this.start(req, req.alone);
    }
  }

  // Clips that can share the render of `first`: the next few in the queue with the same reverb.
  batch(first) {
    const reqs = [first];
    if (!first.d.r || first.d.sample) return reqs;
    let seconds = first.seconds || MAX_CLIP_SECONDS, held = first.bytes || 0;
    for (let i = this.qi; i < this.queue.length && i < this.qi + 48 && reqs.length < BATCH_CLIPS; i++) {
      const req = this.queue[i];
      if (req.d.r !== first.d.r || req.d.sample || req === first || !this.needs(req)) continue;
      this.reserved += held;
      const ok = this.fits(req) && seconds + req.seconds <= BATCH_SECONDS;
      this.reserved -= held;
      if (!ok) continue;
      seconds += req.seconds;
      held += req.bytes;
      reqs.push(req);
    }
    return reqs;
  }

  start(first, alone = false) {
    const reqs = alone ? [first] : this.batch(first);
    // a render that died because the page went to sleep is not the clip's fault: it is tried again
    const fail = () => { if (this.paused) return; for (const r of reqs) if (!this.map.has(r.key)) { this.failed.add(r.key); this.stats.failed++; } };
    let bytes = 0;
    for (const r of reqs) bytes += this.size(r);
    this.reserved += bytes;
    const job = this.render(reqs).catch(fail);
    for (const r of reqs) this.inflight.set(r.key, job);
    job.then(() => { this.reserved -= bytes; for (const r of reqs) this.inflight.delete(r.key); this.kick(this.urgent.length > 0); });
    return job;
  }

  async render(reqs) {
    const jobs = [];
    for (const req of reqs) {
      let sample = null;
      if (req.d.sample) {
        sample = this.getSample(req.d.sample);
        if (!sample) { await this.loadSample(req.d.sample); sample = this.getSample(req.d.sample); }
        if (!sample) continue;                    // no such recording (yet): not a failure, just nothing to do
      }
      jobs.push({ req, sample });
    }
    if (!jobs.length) return;
    const timing = { ms: 0 };
    const outs = await renderClips(this.sr, jobs, timing);    // builds the graph, then renders on another thread
    const t1 = nowMs();
    for (let k = 0; k < jobs.length; k++) {
      const out = outs[k], { key, d } = jobs[k].req;
      if (!out) { this.failed.add(key); this.stats.failed++; continue; }
      const buffer = this.ctx.createBuffer(d.r ? 2 : 1, out.frames, this.sr);
      for (let c = 0; c < buffer.numberOfChannels; c++) {
        const x = buffer.getChannelData(c);
        x.set(out.data[c].subarray(0, out.frames));
        for (let i = 0; i < out.fade; i++) x[out.frames - 1 - i] *= i / out.fade;
      }
      this.insert(key, d.base, buffer);
      this.stats.renders++;
    }
    this.stats.batches++;
    this.stats.renderMs += timing.ms + nowMs() - t1;
  }

  /** Render a clip now if it is missing. Resolves to the clip or null. (Tests and offline use.) */
  async ensure(req) {
    const have = this.map.get(req.key);
    if (have) return have;
    if (!this.enabled || this.failed.has(req.key)) return null;
    if (req.rank == null) req.rank = this.rankOf(req.key);
    await (this.inflight.get(req.key) || this.start(req, true));
    return this.map.get(req.key) || null;
  }

  /** Resolves when nothing is queued or rendering. */
  async settled(timeoutMs = 30000) {
    const end = nowMs() + timeoutMs;
    while (nowMs() < end) {
      if (!this.dirty && !this.pending() && !this.inflight.size && !this.kicked && !this.rushed) return true;
      await new Promise((r) => setTimeout(r, 25));
    }
    return false;
  }

  pending() {
    let n = this.urgent.length;
    for (let i = this.qi; i < this.queue.length; i++) if (this.needs(this.queue[i])) n++;
    return n;
  }

  report() {
    let missing = 0;
    for (const key of this.wanted.keys()) if (!this.map.has(key)) missing++;
    return {
      ...this.stats, renderMs: +this.stats.renderMs.toFixed(1), count: this.map.size, bytes: this.bytes, cap: this.cap,
      wanted: this.wanted.size, missing, pending: this.pending(), inflight: this.inflight.size, dirty: this.dirty,
      held: nowMs() < this.holdUntil, lean: this.lean, need: this.need, paused: this.paused,
    };
  }
}
