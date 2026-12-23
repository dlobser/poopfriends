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

import { presetFor, ladderSemis, midiHz, fxRatio } from './presets.js';
import { trigger, triggerSample, measure, effDur, sampleSeconds, rng, hashKey } from './voices.js';
import {
  Rig, Strip, ReverbBank, NOMINAL, UNDERWATER_HZ, WOBBLE_HZ, ECHO_REPEATS, REVERB_SECONDS, echoTime,
  clamp, level, offlineContext, startRendering,
} from './fx.js';

export const CLIP_CAP_BYTES = 24 * 1024 * 1024;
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

function idle(fn) {
  if (typeof globalThis.requestIdleCallback === 'function') globalThis.requestIdleCallback(fn, { timeout: 80 });
  else setTimeout(fn, 4);
}

/* ------------------------------------------------------------ one note's recipe */

/**
 * Work out one note of an instrument: frequency, loudness tilt, effect levels and the keys its
 * clips are cached under. Pure: the same arguments always give the same answer.
 *
 * A note may have several clips ("variants"): a wobbling or underwater instrument is rendered
 * at a few points of its sweep so that successive notes differ the way they do live, and the
 * random bubble preset gets a few different takes. `keys[v]` is the key of variant v; a sliding
 * preset adds "|g<cents>" for where the slide starts.
 */
export function describe(inst, pitch, cellDur, stepDur, masterPitch = 0, sampleGen = 0) {
  const fx = inst.fx || NOFX;
  const e = level(fx.echo), r = level(fx.reverb), c = level(fx.crunch), u = level(fx.underwater), w = level(fx.wobble);
  const ratio = clamp(fxRatio(fx.pitch) * fxRatio(masterPitch), 0.25, 4);
  const hasFx = e + r + c + u + w > 0;
  const d = {
    sample: null, preset: null, f: 0, rate: 1, tilt: 1, dur: 0.3, nominal: 0.3,
    e, r, hasFx, fx: hasFx ? { echo: e, reverb: r, crunch: c, underwater: u, wobble: w } : null,
    stepDur, echo: e ? echoTime(stepDur) : 0,
    V: 1, lfoHz: u ? UNDERWATER_HZ[u] : w ? WOBBLE_HZ[w] : 0,
    slide: false, direct: false, base: '', keys: [], hits: null, stepK: 0,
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
    if (p.engine === 'drum') {
      // drums only lean a little with pitch, unless they are tuned (toms, tings)
      f = (p.tuned ? Math.pow(2, ladderSemis(pitch, p.root) / 12) : Math.pow(2, clamp(Number(pitch) || 0, -12, 12) / 24)) * ratio;
    } else {
      const root = midiHz(p.root);
      f = midiHz(p.root + ladderSemis(pitch, p.root)) * ratio;
      while (f > NOTE_CEILING) f /= 2;            // never squeal: fold very high notes down an octave
      while (f < NOTE_FLOOR) f *= 2;
      // high notes a little softer (plucked strings and voices thin out up there by themselves)
      if (p.engine === 'tone' || p.engine === 'bubble') d.tilt = clamp(Math.pow(root / f, LOUDNESS_TILT), 0.5, 1.2);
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
  const levels = hasFx ? `|x${e}${r}${c}${u}${w}` : '';
  d.base = head + levels;
  const stem = head + durPart + (hasFx ? `${levels}@${Math.round(d.echo * 1e5)}` : '');
  for (let v = 0; v < d.V; v++) d.keys.push(`${stem}|v${v}`);
  d.hits = new Array(d.V).fill(null);
  return d;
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

/* ------------------------------------------------------------------ rendering */

// How long a clip can possibly sound, in seconds, before trimming.
function clipSeconds(sr, req, sample) {
  const { d } = req;
  let voice;
  if (d.sample) voice = sample ? sampleSeconds(sample.buffer, d.rate) + 0.01 : 1;
  else voice = measure(sr, d.f, d.preset, { dur: d.dur, from: req.from, rand: rng(hashKey(req.key)) });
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
async function renderClips(sr, jobs) {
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
      const voice = trigger(rig, dest, t, d.f, d.preset, { dur: d.dur, from, rand: rng(hashKey(key)) });
      if (d.tilt !== 1) voice.out.gain.value *= d.tilt;
    }
  }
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
   */
  constructor(ctx, { getSample = () => null, loadSample = async () => null, genOf = () => 0, cap = CLIP_CAP_BYTES } = {}) {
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

    this.wanted = new Map();         // key -> request { key, d, v, from }: what the project needs
    this.queue = [];                 // the wanted clips still to render, most urgent first
    this.qi = 0;
    this.urgent = [];                // misses and previews jump the queue
    this.asked = new Set();
    this.inflight = new Map();       // key -> Promise
    this.reserved = 0;               // bytes the clips in flight will need (an upper bound)
    this.failed = new Set();
    this.maxInflight = ((globalThis.navigator && navigator.hardwareConcurrency) || 4) > 4 ? 2 : 1;

    this.sigA = -1;                  // hash of the project's notes, sounds and effects
    this.sigB = -1;                  // hash of its tempos
    this.tmpA = 0;
    this.tmpB = 0;
    this.ids = new Map();            // string -> small int, so hashing does not walk strings
    this.dirty = false;              // the project changed since the last scan
    this.holdUntil = 0;              // the tempo is still moving: nothing renders before this
    this.paused = false;             // page hidden
    this.kicked = false;
    this.stats = { renders: 0, batches: 0, renderMs: 0, plays: 0, stale: 0, fallbacks: 0, evictions: 0, skipped: 0, scans: 0, failed: 0 };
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
    let a = 0x811c9dc5, b = 5381;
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
              if (note) a = mix(mix(a, this.idOf(note.inst)), (Number(note.pitch) | 0) + 64);
            }
          }
        }
      }
    }
    const chain = p.chain;
    if (Array.isArray(chain)) for (let i = 0; i < chain.length; i++) a = mix(a, this.idOf(chain[i]) + 13);
    this.tmpA = a >>> 0;
    this.tmpB = b >>> 0;
  }

  /**
   * Call often (a few times a second, and from the step clock). Notices a changed project and
   * queues the clips it now needs. where = { songId, step } while playing, else null.
   */
  sync(p, where) {
    if (!this.enabled || this.paused || !p) return;
    this.signature(p);
    const now = nowMs();
    if (this.tmpA !== this.sigA) {
      this.dirty = true;
    } else if (this.tmpB !== this.sigB) {
      // only the tempo moved (a slider being dragged): let it settle, the old clips play meanwhile
      this.dirty = true;
      this.holdUntil = now + TEMPO_SETTLE_MS;
    }
    this.sigA = this.tmpA;
    this.sigB = this.tmpB;
    if (this.dirty && now >= this.holdUntil) {
      this.dirty = false;
      this.scan(p, where);
    }
  }

  /** Walk the project and list every clip it needs: the song being played first. */
  scan(p, where) {
    this.stats.scans++;
    const insts = Array.isArray(p.instruments) ? p.instruments : [];
    const byId = new Map();
    for (const x of insts) if (x) byId.set(x.id, x);
    const masterPitch = (p.masterFx && p.masterFx.pitch) || 0;
    const wanted = new Map();
    const tiers = [[], [], [], []];     // by variant: every sound gets one clip before any gets a second
    const memo = new Map();

    const want = (inst, pitch, cellDur, stepDur, lastF, lastT, t) => {
      const mk = `${inst.id}|${pitch}|${Math.round(cellDur * 1e5)}|${Math.round(stepDur * 1e5)}`;
      let d = memo.get(mk);
      if (d === undefined) {
        d = describe(inst, pitch, cellDur, stepDur, masterPitch, inst.kind === 'sample' ? this.genOf(inst.sample) : 0);
        memo.set(mk, d);
        if (d && d.sample && !this.getSample(d.sample)) this.loadSample(d.sample);
      }
      if (!d || d.direct) return d;
      const from = slideFrom(d, lastF, lastT, t);
      for (let v = 0; v < d.V; v++) {
        const key = clipKey(d, v, from);
        if (wanted.has(key)) continue;
        const req = { key, d, v, from };
        wanted.set(key, req);
        tiers[v].push(req);
      }
      return d;
    };

    const stepsOf = (song) => {
      const n = song && Array.isArray(song.steps) ? song.steps.length : 0;
      const bars = Number(song && song.bars);
      return bars > 0 ? Math.min(n, Math.round(bars) * 4) : n;
    };
    const stepDurOf = (song) => 60 / clamp(Number(song && song.tempo) || 200, 30, 600);
    const walk = (song, start) => {
      const len = stepsOf(song);
      if (!len) return;
      const stepDur = stepDurOf(song);
      const last = new Map();           // sliding instruments: id -> { f, t } of their latest note
      let t = 0;
      // the second lap only matters for slides (the first note sliding from the last one)
      for (let lap = 0; lap < 2; lap++) {
        if (lap && !last.size) break;
        for (let k = 0; k < len; k++) {
          const step = song.steps[(start + k) % len];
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
              const d = want(inst, Number(note.pitch) || 0, cellDur, stepDur, l ? l.f : 0, l ? l.t : 0, ct);
              if (d && d.slide) { if (l) { l.f = d.f; l.t = ct; } else last.set(inst.id, { f: d.f, t: ct }); }
            }
          }
          t += stepDur;
        }
      }
    };

    const songs = Array.isArray(p.songs) ? p.songs.filter((s) => s && stepsOf(s) > 0) : [];
    const current = (where && songs.find((s) => s.id === where.songId)) || songs.find((s) => s.id === p.currentSongId) || songs[0] || null;
    if (current) walk(current, where && where.songId === current.id ? where.step % stepsOf(current) : 0);
    // each instrument's plain note, so tapping a sticker is instant
    const tapDur = stepDurOf(songs.find((s) => s.id === p.currentSongId) || songs[0]);
    for (const inst of insts) if (inst) want(inst, 0, tapDur, tapDur, 0, 0, 0);
    const done = new Set(current ? [current.id] : []);
    const rest = (Array.isArray(p.chain) ? p.chain.map((id) => songs.find((s) => s.id === id)) : []).concat(songs);
    for (const song of rest) {
      if (!song || done.has(song.id)) continue;
      done.add(song.id);
      walk(song, 0);
    }

    this.wanted = wanted;
    this.queue = tiers[0].concat(tiers[1], tiers[2], tiers[3]);
    this.qi = 0;
    this.kick();
  }

  /* ---- the cache ---- */

  /** A note wanted a clip that is not there. Never renders here: it only joins the queue. */
  miss(d, v, from, key) {
    if (!this.enabled || this.asked.has(key) || nowMs() < this.holdUntil) return;
    if (this.inflight.has(key) || this.failed.has(key) || this.wanted.has(key)) return;
    this.asked.add(key);
    this.urgent.push({ key, d, v, from });
    this.kick();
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

  // Least recently played first; clips the project still needs go last.
  evict(keep) {
    while (this.bytes > this.cap) {
      let victim = null, spare = null;
      for (const clip of this.map.values()) {
        if (clip === keep) continue;
        if (this.wanted.has(clip.key)) { if (!spare || clip.used < spare.used) spare = clip; }
        else if (!victim || clip.used < victim.used) victim = clip;
      }
      victim = victim || spare;
      if (!victim) break;
      this.remove(victim);
      this.stats.evictions++;
    }
  }

  // Is there room for this clip without throwing out one the project needs?
  fits(req) {
    if (req.bytes == null) {
      const seconds = Math.min(MAX_CLIP_SECONDS, clipSeconds(this.sr, req, req.d.sample ? this.getSample(req.d.sample) : null));
      req.seconds = seconds;
      req.bytes = Math.ceil(seconds * this.sr) * (req.d.r ? 8 : 4);
    }
    const used = this.bytes + this.reserved;       // counting the clips being rendered right now
    if (used + req.bytes <= this.cap) return true;
    let free = this.cap - used;
    for (const clip of this.map.values()) {
      if (this.wanted.has(clip.key)) continue;
      free += clip.bytes;
      if (free >= req.bytes) return true;
    }
    return false;
  }

  /** Drop every clip whose key starts with `prefix` (a recording was replaced). */
  forget(prefix) {
    for (const clip of [...this.map.values()]) if (clip.key.startsWith(prefix)) this.remove(clip);
    this.dirty = true;
  }

  clear() {
    for (const clip of [...this.map.values()]) this.remove(clip);
    this.asked.clear();
    this.failed.clear();
    this.dirty = true;
  }

  /* ---- the render queue ---- */

  kick() {
    if (this.kicked || this.paused || !this.enabled) return;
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
      if (this.needs(req) && this.fits(req)) return req;
    }
    if (nowMs() < this.holdUntil) return null;
    while (this.qi < this.queue.length) {
      const req = this.queue[this.qi++];
      if (!this.needs(req)) continue;
      if (this.fits(req)) return req;
      // the cache is full of clips this project needs: the rest keep playing live
      this.stats.skipped += this.queue.length - this.qi + 1;
      this.qi = this.queue.length;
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
      this.start(req);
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
    const fail = () => { for (const r of reqs) if (!this.map.has(r.key)) { this.failed.add(r.key); this.stats.failed++; } };
    let bytes = 0;
    for (const r of reqs) bytes += r.bytes || 0;
    this.reserved += bytes;
    const job = this.render(reqs).catch(fail);
    for (const r of reqs) this.inflight.set(r.key, job);
    job.then(() => { this.reserved -= bytes; for (const r of reqs) this.inflight.delete(r.key); this.kick(); });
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
    const t0 = nowMs();
    const rendering = renderClips(this.sr, jobs);    // builds the graph now, renders on another thread
    this.stats.renderMs += nowMs() - t0;
    const outs = await rendering;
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
    this.stats.renderMs += nowMs() - t1;
  }

  /** Render a clip now if it is missing. Resolves to the clip or null. (Tests and offline use.) */
  async ensure(req) {
    const have = this.map.get(req.key);
    if (have) return have;
    if (!this.enabled || this.failed.has(req.key)) return null;
    await (this.inflight.get(req.key) || this.start(req, true));
    return this.map.get(req.key) || null;
  }

  /** Resolves when nothing is queued or rendering. */
  async settled(timeoutMs = 30000) {
    const end = nowMs() + timeoutMs;
    while (nowMs() < end) {
      if (!this.dirty && !this.pending() && !this.inflight.size && !this.kicked) return true;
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
      held: nowMs() < this.holdUntil,
    };
  }
}
