// Scraggle Band sound engine: the mixing desk.
// One Mixer per audio context (the live one, or an OfflineAudioContext in the self-test):
//
//   clip (one AudioBufferSourceNode per note) -> instrument volume -\
//   live voice -> instrument Strip (only until its clip is ready) ---+-> sum -> master effects
//          -> compressor -> makeup -> soft-clip ceiling -> analyser -> out
//
// Notes are pre-rendered, effects and all, by the ClipBank (clips.js), so playing one is a
// buffer source into a gain node that already exists. A note whose clip is still being rendered
// waits for it for as long as it can (it is scheduled a little ahead of time); only if the clip
// is not there by then is the sound synthesised live instead, exactly as it would be rendered.
// When a project is too big for its echo and reverb tails to be baked in, the instrument volume
// nodes also feed one shared echo and room (Tails in fx.js; `bank.lean`).
// The master effects are live but only in the graph while switched on (fx.js).
//
// A note may carry its own preset and effects (notes.js). It then plays through a volume node of
// its own, one per instrument and distinct override, at the instrument's volume: in a lean
// project that node feeds the shared echo and room with the note's own amounts, so a note never
// borrows its instrument's echo or reverb. Such nodes go again after a while unused.

import { PRESETS, FAMILIES } from './presets.js';
import { trigger, triggerSample, rng, hashKey, recordingsOf } from './voices.js';
import { recState, loadRecordings } from './recordings.js';
import {
  Rig, Strip, ReverbBank, MasterFx, Tails, SAMPLE_PEAK, COMP_MAKEUP_GUESS, COMP_LOOKAHEAD,
  applyComp, getClipCurve, calibrateComp, clamp, level,
} from './fx.js';
import { ClipBank, describe, variantAt, slideFrom, clipKey, seedKey } from './clips.js';
import { soundOf } from './notes.js';

export { COMP_LOOKAHEAD };

const MAX_VOICES = 40;            // live (synthesised) voices
const MAX_CLIPS = 72;             // clips sounding at once; echo tails make them long but they are cheap
const MASTER_LEVEL = 1.0;         // after the ceiling, so it must stay at or below 1
const BAND_GAIN = 1.25;           // level of the whole band going into the master effects
const IDLE_SECONDS = 15;          // an unused strip or a deleted instrument's volume node goes after this
const MAX_WAITING = 64;            // notes that may wait for their clip at once
const PREVIEW_ID = '\u0000preview';
const NOFX = Object.freeze({ echo: 0, reverb: 0, crunch: 0, underwater: 0, wobble: 0, pitch: 0 });

function toArrayBuffer(blob) {
  if (blob.arrayBuffer) return blob.arrayBuffer();
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.readAsArrayBuffer(blob);
  });
}

function decode(ctx, ab) {
  return new Promise((res, rej) => {
    const p = ctx.decodeAudioData(ab, res, rej);
    if (p && p.then) p.then(res, rej);
  });
}

// One instrument's place on the desk: its volume, and what its notes resolved to last time so
// that the next identical note costs a couple of map lookups and no strings.
// An instrument's notes that carry their own preset or effects get a Bus of their own (key
// `id \u0001 okey`), with the same volume.
class Bus {
  constructor(mixer, key, inst) {
    this.id = key;
    this.instId = inst.id;
    this.own = key !== inst.id;    // a bus for notes with their own sound
    this.node = mixer.ctx.createGain();
    this.g = clamp(Number.isFinite(inst.gain) ? inst.gain : 1, 0, 2);
    this.node.gain.value = this.g;
    this.node.connect(mixer.sum);
    this.used = 0;
    this.routes = new Map();       // (pitch, cell length) -> describe() result
    this.turn = 0;                 // counts notes, for presets with several random takes
    // the instrument settings the routes were worked out for
    this.kind = ''; this.preset = null; this.sample = null; this.character = null; this.gen = 0;
    this.fx = null; this.e = 0; this.r = 0; this.c = 0; this.u = 0; this.w = 0; this.p = 0; this.mp = 0;
    // lean clips: which shared echo and room this instrument feeds (Tails.route)
    this.recs = -1;                // recordings that have arrived since (recState.version)
    this.lean = false; this.se = 0; this.sr = 0; this.send = null;
  }
}

/* ------------------------------------------------------------------- mixer */

export class Mixer extends Rig {
  /**
   * clips: play pre-rendered clips (default). false = always synthesise live (the old engine).
   * seeded: live voices draw their randomness from the clip key, so a live render and a clip
   *         render of the same note come out the same (the self-test compares them).
   * limits: false when a whole stretch of music is scheduled at once (mix.js): nothing is thinned out.
   */
  constructor(ctx, { loadBlob, instant = false, clips = true, seeded = false, limits = true } = {}) {
    super(ctx, { instant });
    this.loadBlob = loadBlob || (async () => null);
    this.seeded = seeded;
    this.limits = limits;
    this.masterPitch = 0;

    this.sum = ctx.createGain();
    this.sum.gain.value = BAND_GAIN;
    this.pre = ctx.createGain();
    this.comp = ctx.createDynamicsCompressor();
    applyComp(this.comp);
    this.makeup = ctx.createGain();
    this.makeup.gain.value = COMP_MAKEUP_GUESS;
    this.clip = ctx.createWaveShaper();
    this.clip.curve = getClipCurve();
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.7;
    this.out = ctx.createGain();
    this.level = MASTER_LEVEL;
    this.out.gain.value = MASTER_LEVEL;
    this.pre.connect(this.comp);
    this.comp.connect(this.makeup);
    this.makeup.connect(this.clip);
    this.clip.connect(this.analyser);
    this.analyser.connect(this.out);
    this.master = new MasterFx(this, this.sum, this.pre);

    this.bank2 = null;             // reverb rooms shared by every live strip, made when first needed
    this.tails = new Tails(this, this.sum);   // echo and room shared by every instrument, while the bank is lean
    this.waiting = [];             // notes whose clip is being rendered: { b, inst, d, v, from, key, t }
    this.deferBy = 0;              // seconds before its time at which a waiting note stops waiting; 0: never wait
    this.buses = new Map();
    this.slides = new Map();       // instrument id -> its latest sliding note { f, t } (theremin slides)
    this.strips = new Map();
    this.voices = new Set();       // live voices (synthesised, or a recording played as it is)
    this.active = [];              // clip sources that have not ended yet
    this.samples = new Map();
    this.sampleGen = new Map();
    this.started = 0;              // lifetime note count, for the test page
    this.pruned = 0;
    this.previewInst = { id: PREVIEW_ID, character: null, kind: 'synth', preset: null, sample: null, fx: null, gain: 1 };

    this.bank = new ClipBank(ctx, {
      getSample: (key) => { const e = this.samples.get(key); return e && e.state === 'ready' ? e : null; },
      loadSample: (key) => this.loadSample(key),
      genOf: (key) => this.sampleGen.get(key) || 0,
    });
    this.useClips = clips && this.bank.enabled;

    this.ready = calibrateComp().then((g) => { this.makeup.gain.value = g; });
  }

  /* ---- routing a note ---- */

  bus(inst) {
    const key = inst.okey ? `${inst.id}\u0001${inst.okey}` : inst.id;
    let b = this.buses.get(key);
    if (!b) { b = new Bus(this, key, inst); this.buses.set(key, b); }
    const fx = inst.fx || NOFX;
    const gen = inst.kind === 'sample' ? this.sampleGen.get(inst.sample) || 0 : 0;
    if (b.preset !== inst.preset || b.kind !== inst.kind || b.sample !== inst.sample || b.character !== inst.character
      || b.e !== fx.echo || b.r !== fx.reverb || b.c !== fx.crunch || b.u !== fx.underwater || b.w !== fx.wobble
      || b.p !== fx.pitch || b.mp !== this.masterPitch || b.gen !== gen) {
      b.preset = inst.preset; b.kind = inst.kind; b.sample = inst.sample; b.character = inst.character;
      b.e = fx.echo; b.r = fx.reverb; b.c = fx.crunch; b.u = fx.underwater; b.w = fx.wobble;
      b.p = fx.pitch; b.mp = this.masterPitch; b.gen = gen;
      b.routes.clear();
    }
    if (b.recs !== recState.version) { b.recs = recState.version; b.routes.clear(); }
    const lean = this.useClips && this.bank.lean;
    if (lean !== b.lean) { b.lean = lean; b.routes.clear(); }
    const se = lean ? level(fx.echo) : 0, sr = lean ? level(fx.reverb) : 0;
    if (se !== b.se || sr !== b.sr) this.tails.route(b, se, sr);
    const g = clamp(Number.isFinite(inst.gain) ? inst.gain : 1, 0, 2);
    if (g !== b.g) { b.g = g; this.ramp(b.node.gain, g); }
    b.used = this.ctx.currentTime;
    return b;
  }

  route(b, inst, pitch, cellDur) {
    const dur = cellDur > 0 ? cellDur : this.stepDur;
    const stepK = Math.round(this.stepDur * 1e5);
    const rk = (Math.round(pitch) + 64) * 4194304 + Math.round(dur * 1e5);
    let d = b.routes.get(rk);
    if (d === undefined || (d && d.stepK !== stepK)) {
      d = describe(inst, pitch, dur, this.stepDur, this.masterPitch, b.gen, b.lean);
      if (d) d.stepK = stepK;
      if (d && d.missing) this.fetchRecordings(d);
      if (b.routes.size > 96) b.routes.clear();
      b.routes.set(rk, d);
    }
    return d;
  }

  // A note that will use recordings once they are here: fetch them, and then those of its family's other sounds, which
  // are what gets tried next.
  fetchRecordings(d) {
    const family = [];
    for (const id of FAMILIES[d.preset.family] || []) family.push(...recordingsOf(PRESETS[id]));
    loadRecordings(d.missing).then(() => loadRecordings(family));
  }

  /** Call once per step before its notes: tempo (for echo), master effects and master pitch. */
  setMaster(fx, stepDur) {
    if (stepDur > 0) this.stepDur = stepDur;
    this.masterPitch = (fx && fx.pitch) || 0;
    this.master.update(fx, this.stepDur);
    this.tails.tempo(this.stepDur);
    if (this.active.length) this.sweep(this.ctx.currentTime);
  }

  // Where a sliding note starts (null: its usual scoop), and remember it as the instrument's latest.
  slide(inst, d, t, peek = false) {
    if (!d.slide) return null;
    const l = this.slides.get(inst.id);
    const from = l ? slideFrom(d, l.f, l.t, t) : null;
    if (!peek) { if (l) { l.f = d.f; l.t = t; } else this.slides.set(inst.id, { f: d.f, t }); }
    return from;
  }

  /**
   * Play one note of an instrument object ({ id, kind, preset, sample, fx, gain, character }).
   * note: the note itself ({ preset?, fx? }), when it may sound different from its instrument.
   */
  playNote(inst, pitch, t, cellDur, note = null) {
    if (!inst) return null;
    if (note) inst = soundOf(inst, note);
    const b = this.bus(inst);
    const d = this.route(b, inst, pitch, cellDur);
    if (!d) return null;
    const from = this.slide(inst, d, t);
    if (d.direct) return this.playSample(b.node, d, t);
    const v = d.V > 1 ? variantAt(d, t, b.turn++) : 0;
    if (this.useClips) {
      let clip = from === null ? d.hits[v] : null;
      if (!clip || !clip.buffer) {
        const key = clipKey(d, v, from);
        clip = this.bank.map.get(key);
        if (clip) { if (from === null) d.hits[v] = clip; } else {
          // Not rendered yet. Ask for it (it jumps the queue). A note that is still some way
          // off waits for it; one that is due now plays the nearest thing.
          this.bank.miss(d, v, from, key);
          if (this.deferBy > 0 && t - this.ctx.currentTime > this.deferBy + 0.01 && this.waiting.length < MAX_WAITING) {
            const w = { b, inst, d, v, from, key, t };
            this.waiting.push(w);
            this.bank.stats.waited++;
            return w;
          }
          return this.nearest(b, inst, d, v, from, t);
        }
      }
      return this.playClip(b, clip, t);
    }
    return this.playLive(b, inst, d, t, v, from);
  }

  // No clip in time: the same sound at the old tempo if there is one, else the live voice.
  nearest(b, inst, d, v, from, t) {
    const clip = this.bank.latest.get(d.base);
    if (clip && clip.buffer) { this.bank.stats.stale++; return this.playClip(b, clip, t); }
    this.bank.stats.fallbacks++;
    return this.playLive(b, inst, d, t, v, from);
  }

  /**
   * Call from the step clock, every time it wakes up: starts the waiting notes whose clips have
   * arrived (at exactly the time they were meant for) and gives up on the ones that are due.
   */
  settle(now) {
    const a = this.waiting;
    if (!a.length) return;
    let n = 0;
    for (let i = 0; i < a.length; i++) {
      const w = a[i];
      const clip = this.bank.map.get(w.key);
      const t = w.t > now + 0.002 ? w.t : now + 0.002;
      if (clip) {
        if (w.from === null) w.d.hits[w.v] = clip;
        this.bank.stats.caught++;
        this.playClip(w.b, clip, t);
      } else if (w.t - now <= this.deferBy) this.nearest(w.b, w.inst, w.d, w.v, w.from, t);
      else a[n++] = w;
    }
    a.length = n;
  }

  /** Play a bare preset with no effects (the library audition). */
  playPreset(presetId, pitch, t, cellDur) {
    if (!PRESETS[presetId]) return null;
    this.previewInst.preset = presetId;
    return this.playNote(this.previewInst, pitch, t, cellDur);
  }

  async preparePreset(presetId, pitch, t, cellDur) {
    if (!PRESETS[presetId]) return null;
    this.previewInst.preset = presetId;
    return this.prepare(this.previewInst, pitch, t, cellDur);
  }

  /** Render (if need be) the clip playNote would play for this note. Offline rendering and tests. */
  async prepare(inst, pitch, t, cellDur, note = null) {
    if (!inst || !this.useClips) return null;
    if (note) inst = soundOf(inst, note);
    const b = this.bus(inst);
    const d = this.route(b, inst, pitch, cellDur);
    if (!d || d.direct) return null;
    const from = this.slide(inst, d, t, true);
    const v = d.V > 1 ? variantAt(d, t, b.turn) : 0;
    return this.bank.ensure({ key: clipKey(d, v, from), d, v, from });
  }

  /* ---- the three ways a note sounds ---- */

  // The normal one: a buffer source into the instrument's volume node. Nothing else.
  playClip(b, clip, t) {
    const ctx = this.ctx, sr = ctx.sampleRate;
    if (this.limits && this.active.length >= MAX_CLIPS) this.thin();
    const src = ctx.createBufferSource();
    src.buffer = clip.buffer;
    src.connect(b.node);
    src.start(Math.round(t * sr) / sr);        // on a sample boundary, so it is copied and not interpolated
    src._t = t;
    src._end = t + clip.dur;
    clip.used = ++this.bank.clock;
    this.bank.stats.plays++;
    this.active.push(src);
    this.started++;
    return src;
  }

  // The live voice through a full channel strip: what the clip is rendered from. One strip per
  // bus, so a note with its own effects never retunes the strip its instrument's notes ring in.
  playLive(b, inst, d, t, v, from) {
    const strip = this.strip(b.id);
    strip.update(inst.fx, inst.gain, d.nominal);
    strip.used = this.ctx.currentTime;
    if (d.sample) return this.playSample(strip.in, d, t);
    this.steal();
    const rand = this.seeded ? rng(hashKey(seedKey(d, v, from))) : undefined;
    const voice = trigger(this, strip.in, t, d.f, d.preset, { dur: d.dur, from, rand, take: d.takes && d.takes[v] });
    if (d.tilt !== 1) voice.out.gain.value *= d.tilt;
    return this.track(voice);
  }

  // A recording as it is (one source and its fade), into a volume node or a strip.
  playSample(dest, d, t) {
    const key = d.sample;
    const e = this.samples.get(key);
    if (!e) { this.loadSample(key); return null; }
    if (e.state !== 'ready') {
      if (e.state === 'missing' && Date.now() - e.at > 2000) { this.samples.delete(key); this.loadSample(key); }
      return null;
    }
    this.steal();
    return this.track(triggerSample(this, dest, t, e.buffer, d.rate, e.gain));
  }

  strip(id) {
    let s = this.strips.get(id);
    if (!s) {
      if (!this.bank2) this.bank2 = new ReverbBank(this, this.sum);
      s = new Strip(this, this.sum, this.bank2);
      this.strips.set(id, s);
    }
    return s;
  }

  /* ---- keeping count ---- */

  track(v) {
    this.voices.add(v);
    this.started++;
    v.onDone = () => this.voices.delete(v);
    return v;
  }

  steal() {
    if (!this.limits || this.voices.size < MAX_VOICES) return;
    const now = this.ctx.currentTime;
    for (const v of this.voices) {
      if (v.t <= now && !v.dead) { v.kill(now); this.voices.delete(v); return; }
    }
  }

  // Forget clip sources that have finished. Runs once a step, not once a note.
  sweep(now) {
    const a = this.active;
    let n = 0;
    for (let i = 0; i < a.length; i++) {
      const src = a[i];
      if (src._end > now) a[n++] = src;
      else { try { src.disconnect(); } catch (e) { /* already gone */ } }
    }
    a.length = n;
  }

  // Too many clips at once: drop the finished ones, then the oldest still ringing (deep in its tail).
  thin() {
    const now = this.ctx.currentTime, a = this.active;
    this.sweep(now);
    while (a.length >= MAX_CLIPS) {
      let k = 0;
      for (let i = 1; i < a.length; i++) if (a[i]._t < a[k]._t) k = i;
      const src = a[k];
      try { src.stop(0); src.disconnect(); } catch (e) { /* fine */ }
      a.splice(k, 1);
    }
  }

  /** Cut every note that has been scheduled but has not sounded yet (used by stop). */
  killPending() {
    const now = this.ctx.currentTime;
    this.waiting.length = 0;
    for (const v of [...this.voices]) if (v.t > now) v.kill(now);
    const a = this.active;
    let n = 0;
    for (let i = 0; i < a.length; i++) {
      const src = a[i];
      if (src._t > now) { try { src.stop(0); src.disconnect(); } catch (e) { /* fine */ } } else a[n++] = src;
    }
    a.length = n;
  }

  /**
   * Housekeeping, a few times a minute: drop the volume nodes of instruments that no longer
   * exist and the live strips that have not been needed for a while. `insts`: project.instruments.
   */
  prune(insts) {
    const now = this.ctx.currentTime;
    this.pruned = now;
    for (const [id, s] of this.strips) {
      if (now - s.used < IDLE_SECONDS) continue;
      s.dispose();
      this.strips.delete(id);
    }
    if (!this.strips.size && this.bank2) { this.bank2.release(0); this.bank2.release(1); }
    for (const [id, b] of this.buses) {
      let alive = false, inst = null;
      if (Array.isArray(insts)) for (let i = 0; i < insts.length; i++) if (insts[i] && insts[i].id === b.instId) { alive = true; inst = insts[i]; break; }
      const lean = this.useClips && this.bank.lean;
      // an instrument whose echo or reverb was switched off (or that is baked again) lets go of the
      // shared ones; a note's own bus does when the project is baked again
      if (b.se || b.sr) {
        if (b.own) { if (!lean) this.tails.route(b, 0, 0); } else if (inst) {
          const fx = inst.fx || NOFX;
          const se = lean ? level(fx.echo) : 0, sr = lean ? level(fx.reverb) : 0;
          if (se !== b.se || sr !== b.sr) this.tails.route(b, se, sr);
        }
      }
      // a note's own bus is made again in no time when it is needed: it goes once unused for a while
      if ((alive && !b.own) || b.instId === PREVIEW_ID || now - b.used < IDLE_SECONDS) continue;
      this.tails.route(b, 0, 0);
      try { b.node.disconnect(); } catch (e) { /* fine */ }
      this.buses.delete(id);
    }
    for (const id of this.slides.keys()) {
      if (id !== PREVIEW_ID && !(Array.isArray(insts) && insts.some((x) => x && x.id === id))) this.slides.delete(id);
    }
    this.tails.prune(now);
  }

  /* ---- recordings ---- */

  /** Fetch + decode a recorded sound into the cache. Resolves to the AudioBuffer or null. */
  loadSample(key) {
    if (!key) return Promise.resolve(null);
    let e = this.samples.get(key);
    if (e) return e.promise;
    e = { state: 'loading', buffer: null, gain: 1, at: Date.now(), promise: null };
    e.promise = (async () => {
      try {
        const blob = await this.loadBlob(key);
        if (!blob) { e.state = 'missing'; return null; }
        const buf = await decode(this.ctx, await toArrayBuffer(blob));
        let peak = 0;
        for (let c = 0; c < buf.numberOfChannels; c++) {
          const d = buf.getChannelData(c);
          for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > peak) peak = a; }
        }
        e.buffer = buf;
        e.gain = peak > 0.001 ? Math.min(8, SAMPLE_PEAK / peak) : 1;
        e.state = 'ready';
        this.bank.dirty = true;                 // its effect clips can be rendered now
        return buf;
      } catch (err) {
        e.state = 'missing';
        return null;
      }
    })();
    this.samples.set(key, e);
    return e.promise;
  }

  invalidateSample(key) {
    this.samples.delete(key);
    this.sampleGen.set(key, (this.sampleGen.get(key) || 0) + 1);
    this.bank.forget(`s:${key}#`);
  }

  stats() {
    this.sweep(this.ctx.currentTime);
    return {
      makeup: +this.makeup.gain.value.toFixed(4), voices: this.voices.size + this.active.length, live: this.voices.size,
      started: this.started, strips: this.strips.size, buses: this.buses.size, samples: this.samples.size,
      strings: this.shared.strings.size, master: this.master.active(), tails: this.tails.active(), waiting: this.waiting.length,
      clips: this.bank.report(),
    };
  }
}
