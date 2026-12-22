// Scraggle Band sound engine: the mixing desk.
// One Mixer per audio context (the live one, or an OfflineAudioContext in the self-test):
//
//   voices -> instrument Strip (crunch -> underwater -> wobble -> volume, echo + reverb sends)
//          -> sum -> master Strip (same effects, from project.masterFx)
//          -> compressor -> makeup -> soft-clip ceiling -> analyser -> out
//
// Effect modules are created the first time an instrument needs them and then kept at a neutral
// setting when switched off, so changing a level is always a short ramp and never a click.

import { PRESETS, presetFor, ladderSemis, midiHz, fxRatio } from './presets.js';
import { trigger, triggerSample, renderString } from './voices.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const level = (v) => clamp(Math.round(Number(v) || 0), 0, 2);

const MAX_VOICES = 40;
const MASTER_LEVEL = 1.0;        // after the ceiling, so it must stay at or below 1
const BAND_GAIN = 1.25;          // level of the whole band going into the master effects
const NOTE_CEILING = 2800;        // Hz; the highest fundamental a melodic voice may play
const NOTE_FLOOR = 30;
const LOUDNESS_TILT = 0.35;       // gain follows (root / note) ^ tilt, about 2 dB per octave
const SAMPLE_PEAK = 0.42;          // recorded sounds are evened out to about this peak
// Roughly how loud (peak) each kind of sound arrives at its strip; the crunch effect uses it.
const NOMINAL = {
  kick: 0.47, snare: 0.38, hat: 0.15, shaker: 0.3, bass: 0.37, pluck: 0.35, flute: 0.12, keytar: 0.2,
  bubble: 0.28, theremin: 0.11, bell: 0.2, organ: 0.17, meow: 0.18, sample: SAMPLE_PEAK, master: 0.9,
};
const COMP = { threshold: -12, knee: 10, ratio: 6, attack: 0.004, release: 0.2 };
const COMP_MAKEUP_GUESS = 0.64;    // undoes the compressor's built-in makeup gain until measured
export const COMP_LOOKAHEAD = 0.006;

/* --------------------------------------------------- shared, context-free */

let crunchCurve = null, clipCurve = null;
function getCrunchCurve() {
  if (!crunchCurve) {
    const n = 2049, k = 2.5, norm = Math.tanh(k);
    crunchCurve = new Float32Array(n);
    for (let i = 0; i < n; i++) crunchCurve[i] = Math.tanh(k * (i / (n - 1) * 2 - 1)) / norm;
  }
  return crunchCurve;
}
// Transparent below 0.6, then bends into a hard ceiling just under 0.9.
function getClipCurve() {
  if (!clipCurve) {
    const n = 4097, knee = 0.6, ceil = 0.95;
    clipCurve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = i / (n - 1) * 2 - 1, ax = Math.abs(x);
      const y = ax <= knee ? ax : knee + (ceil - knee) * Math.tanh((ax - knee) / (ceil - knee));
      clipCurve[i] = Math.sign(x) * y;
    }
  }
  return clipCurve;
}

function applyComp(node) {
  node.threshold.value = COMP.threshold;
  node.knee.value = COMP.knee;
  node.ratio.value = COMP.ratio;
  node.attack.value = COMP.attack;
  node.release.value = COMP.release;
}

// Browsers add their own makeup gain to DynamicsCompressorNode. Measure it once with a quiet
// sine through an offline context so the level below the threshold comes out at unity.
let compCal = null;
function calibrateComp() {
  if (!compCal) {
    compCal = (async () => {
      try {
        const OAC = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
        const sr = 44100, amp = 0.02;
        const c = new OAC(1, sr / 2, sr);
        const o = c.createOscillator(), g = c.createGain(), comp = c.createDynamicsCompressor();
        o.frequency.value = 440; g.gain.value = amp; applyComp(comp);
        o.connect(g); g.connect(comp); comp.connect(c.destination);
        o.start(0);
        const buf = await new Promise((res, rej) => {
          c.oncomplete = (e) => res(e.renderedBuffer);
          const p = c.startRendering();
          if (p && p.then) p.then(res, rej);
        });
        const d = buf.getChannelData(0);
        let peak = 0;
        for (let i = Math.floor(d.length * 0.6); i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
        const gain = amp / peak;
        return Number.isFinite(gain) && gain > 0.2 && gain <= 1.2 ? gain : COMP_MAKEUP_GUESS;
      } catch (e) {
        return COMP_MAKEUP_GUESS;
      }
    })();
  }
  return compCal;
}

function makeImpulse(ctx, big) {
  const sr = ctx.sampleRate;
  const t60 = big ? 2.8 : 0.9, pre = big ? 0.028 : 0.008, build = big ? 0.015 : 0.004;
  const k0 = big ? 0.4 : 0.55, k1 = big ? 0.08 : 0.2;        // one-pole low-pass, darker with time
  const n = Math.floor(sr * (t60 + pre)), p0 = Math.floor(sr * pre);
  const buf = ctx.createBuffer(2, n, sr);
  const decay = Math.exp(-6.908 / (t60 * sr)), rise = Math.exp(-1 / (build * sr)), span = n - p0;
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0, energy = 0, env = 1, hush = 1;
    for (let i = p0; i < n; i++) {
      const k = k0 + (k1 - k0) * ((i - p0) / span);
      lp += k * (Math.random() * 2 - 1 - lp);
      d[i] = lp * env * (1 - hush);
      env *= decay; hush *= rise;
      energy += d[i] * d[i];
    }
    const scale = 1 / Math.sqrt(energy || 1);                // unit energy: wet level = send level
    for (let i = p0; i < n; i++) d[i] *= scale;
  }
  return buf;
}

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

/* ---------------------------------------------------------- effect modules */
// Each returns { in, out, set(level), stop() }. `ramp(param, value)` glides, or jumps when the
// mixer is in instant mode (offline rendering).

function makeCrunch(ctx, ramp) {
  const inp = ctx.createGain(), out = ctx.createGain(), dry = ctx.createGain(), pre = ctx.createGain();
  const sh = ctx.createWaveShaper(), lp = ctx.createBiquadFilter(), wet = ctx.createGain();
  sh.curve = getCrunchCurve();
  lp.type = 'lowpass'; lp.frequency.value = 5000; lp.Q.value = 0;
  wet.gain.value = 0;
  inp.connect(dry); dry.connect(out);
  inp.connect(pre); pre.connect(sh); sh.connect(lp); lp.connect(wet); wet.connect(out);
  // Drive and output are set relative to how loud this instrument normally is (`nominal`, its
  // usual peak), so a soft flute and a big drum get the same amount of fuzz and neither jumps
  // in volume.          dry  drive  out   tone
  const T = [[1, 0.3, 0, 5000], [0, 0.45, 0.9, 4800], [0, 1.6, 0.6, 3000]];
  return {
    in: inp, out,
    set(l, nominal, trim = 1) {
      const s = T[l];
      ramp(dry.gain, s[0]); ramp(pre.gain, s[1] / nominal); ramp(wet.gain, s[2] * nominal * trim); ramp(lp.frequency, s[3]);
    },
    stop() {},
  };
}

function makeUnderwater(ctx, ramp) {
  const open = Math.min(18000, ctx.sampleRate * 0.45);
  const f = ctx.createBiquadFilter(), trim = ctx.createGain();
  const lfo = ctx.createOscillator(), lg = ctx.createGain();
  f.type = 'lowpass'; f.frequency.value = open; f.Q.value = 0;
  lfo.frequency.value = 0.8; lg.gain.value = 0;
  lfo.connect(lg); lg.connect(f.detune); f.connect(trim);
  lfo.start();
  //          cutoff  res dB  wobble cents  wobble Hz  trim
  const T = [[open, 0, 0, 0.8, 1], [1300, 3, 450, 0.8, 0.95], [650, 5, 700, 1.5, 0.9]];
  return {
    in: f, out: trim,
    set(l) { const s = T[l]; ramp(f.frequency, s[0], 0.06); ramp(f.Q, s[1]); ramp(lg.gain, s[2]); ramp(lfo.frequency, s[3]); ramp(trim.gain, s[4]); },
    stop() { try { lfo.stop(); } catch (e) { /* fine */ } },
  };
}

function makeWobble(ctx, ramp) {
  const delay = ctx.createDelay(0.05), trem = ctx.createGain();
  const lfo = ctx.createOscillator(), vib = ctx.createGain(), am = ctx.createGain();
  delay.delayTime.value = 0.004;
  lfo.frequency.value = 5.5; vib.gain.value = 0; am.gain.value = 0;
  lfo.connect(vib); vib.connect(delay.delayTime);
  lfo.connect(am); am.connect(trem.gain);
  delay.connect(trem);
  lfo.start();
  //         volume  tremolo  vibrato s  Hz
  const T = [[1, 0, 0, 5.5], [0.95, 0.22, 0.00035, 5.5], [0.9, 0.5, 0.0007, 7.5]];
  return {
    in: delay, out: trem,
    set(l) { const s = T[l]; ramp(trem.gain, s[0]); ramp(am.gain, s[1]); ramp(vib.gain, s[2]); ramp(lfo.frequency, s[3]); },
    stop() { try { lfo.stop(); } catch (e) { /* fine */ } },
  };
}

function makeEcho(ctx, ramp, dest) {
  const send = ctx.createGain(), lp = ctx.createBiquadFilter(), hp = ctx.createBiquadFilter();
  const delay = ctx.createDelay(1.6), fb = ctx.createGain();
  send.gain.value = 0; fb.gain.value = 0;
  lp.type = 'lowpass'; lp.frequency.value = 2600; lp.Q.value = 0;
  hp.type = 'highpass'; hp.frequency.value = 220; hp.Q.value = 0;
  send.connect(lp); lp.connect(hp); hp.connect(delay); delay.connect(dest);
  delay.connect(fb); fb.connect(lp);
  let live = false;
  const SEND = [0, 0.3, 0.5], FB = [0, 0.25, 0.5];
  return {
    in: send,
    set(l, stepDur) {
      const time = clamp(1.5 * stepDur, 0.06, 1.5);          // a step and a half: lands between steps
      if (live) ramp(delay.delayTime, time, 0.08); else delay.delayTime.value = time;
      if (l) live = true;
      ramp(send.gain, SEND[l]); ramp(fb.gain, FB[l]);
    },
    stop() { try { delay.disconnect(); fb.disconnect(); } catch (e) { /* fine */ } },
  };
}

class ReverbBank {
  constructor(ctx, dest) { this.ctx = ctx; this.dest = dest; this.convs = [null, null]; }
  input(i) {
    if (!this.convs[i]) {
      const c = this.ctx.createConvolver();
      c.normalize = false;
      c.buffer = makeImpulse(this.ctx, i === 1);
      c.connect(this.dest);
      this.convs[i] = c;
    }
    return this.convs[i];
  }
}

const REVERB_SEND = [[0, 0], [0.45, 0], [0, 0.55]];           // level -> [room, cave]
const MODULES = { crunch: makeCrunch, underwater: makeUnderwater, wobble: makeWobble };
const ORDER = ['crunch', 'underwater', 'wobble'];

class Strip {
  constructor(mixer, dest, bank) {
    const ctx = mixer.ctx;
    this.mixer = mixer;
    this.dest = dest;
    this.bank = bank;
    this.in = ctx.createGain();
    this.vol = ctx.createGain();
    this.vol.connect(dest);
    this.mods = {};
    this.echo = null;
    this.sends = [null, null];
    this.key = '';
    this.last = null;            // { freq, time } of the latest note, for theremin slides
    this.used = 0;
    this.crunchTrim = 1;
    this.wire();
  }
  wire() {
    const chain = ORDER.map((k) => this.mods[k]).filter(Boolean);
    this.in.disconnect();
    for (const m of chain) m.out.disconnect();
    let prev = this.in;
    for (const m of chain) { prev.connect(m.in); prev = m.out; }
    prev.connect(this.vol);
  }
  update(fx, gain, nominal = 0.3) {
    fx = fx || {};
    const m = this.mixer, ctx = m.ctx;
    const g = clamp(Number.isFinite(gain) ? gain : 1, 0, 2);
    const lv = { echo: level(fx.echo), reverb: level(fx.reverb), crunch: level(fx.crunch), underwater: level(fx.underwater), wobble: level(fx.wobble) };
    const key = `${lv.echo}${lv.reverb}${lv.crunch}${lv.underwater}${lv.wobble}|${g}|${Math.round(m.stepDur * 1000)}|${nominal}`;
    if (key === this.key) return;
    this.key = key;
    const ramp = m.ramp;

    let rewire = false;
    for (const name of ORDER) {
      if (lv[name] && !this.mods[name]) { this.mods[name] = MODULES[name](ctx, ramp); rewire = true; }
    }
    if (rewire) this.wire();
    for (const name of ORDER) if (this.mods[name]) this.mods[name].set(lv[name], nominal, this.crunchTrim);

    ramp(this.vol.gain, g);

    if (lv.echo && !this.echo) { this.echo = makeEcho(ctx, ramp, this.dest); this.vol.connect(this.echo.in); }
    if (this.echo) this.echo.set(lv.echo, m.stepDur);

    const want = REVERB_SEND[lv.reverb];
    for (let i = 0; i < 2; i++) {
      if (want[i] && !this.sends[i]) {
        const s = ctx.createGain();
        s.gain.value = 0;
        this.vol.connect(s);
        s.connect(this.bank.input(i));
        this.sends[i] = s;
      }
      if (this.sends[i]) ramp(this.sends[i].gain, want[i]);
    }
  }
  dispose() {
    try { this.in.disconnect(); this.vol.disconnect(); } catch (e) { /* fine */ }
    for (const name of ORDER) if (this.mods[name]) { this.mods[name].stop(); try { this.mods[name].out.disconnect(); } catch (e) { /* fine */ } }
    if (this.echo) this.echo.stop();
    for (const s of this.sends) if (s) { try { s.disconnect(); } catch (e) { /* fine */ } }
  }
}

/* ------------------------------------------------------------------- mixer */

export class Mixer {
  constructor(ctx, { loadBlob, instant = false } = {}) {
    this.ctx = ctx;
    this.loadBlob = loadBlob || (async () => null);
    this.instant = instant;
    this.stepDur = 0.3;
    this.masterPitch = 0;

    this.ramp = (param, value, tc = 0.03) => {
      if (this.instant) param.value = value;
      else param.setTargetAtTime(value, ctx.currentTime, tc);
    };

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

    this.bank = new ReverbBank(ctx, this.sum);
    this.master = new Strip(this, this.pre, new ReverbBank(ctx, this.pre));
    this.master.crunchTrim = 0.6;          // a whole band through the fuzz fills in and gets loud
    this.sum.connect(this.master.in);

    this.strips = new Map();
    this.voices = new Set();
    this.samples = new Map();
    this.strings = new Map();
    this.waves = {};
    this.noiseBuf = null;
    this.started = 0;            // lifetime voice count, for the test page

    this.ready = calibrateComp().then((g) => { this.makeup.gain.value = g; });
  }

  noise() {
    if (!this.noiseBuf) {
      const n = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    }
    return this.noiseBuf;
  }

  wave(name) {
    if (!this.waves[name]) {
      // 'pulse': a narrow (25%) pulse, band-limited to 24 harmonics so it stays soft
      const n = 25, duty = 0.25, real = new Float32Array(n), imag = new Float32Array(n);
      for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
      this.waves[name] = this.ctx.createPeriodicWave(real, imag);
    }
    return this.waves[name];
  }

  stringBuffer(preset, f) {
    const key = `${preset.id}|${Math.round(f * 4)}`;
    let buf = this.strings.get(key);
    if (buf) { this.strings.delete(key); this.strings.set(key, buf); return buf; }
    const data = renderString(this.ctx.sampleRate, f, preset);
    buf = this.ctx.createBuffer(1, data.length, this.ctx.sampleRate);
    buf.getChannelData(0).set(data);
    this.strings.set(key, buf);
    if (this.strings.size > 96) this.strings.delete(this.strings.keys().next().value);
    return buf;
  }

  strip(id) {
    let s = this.strips.get(id);
    if (!s) { s = new Strip(this, this.sum, this.bank); this.strips.set(id, s); }
    return s;
  }

  /** Call once per step before its notes: tempo (for echo), master effects and master pitch. */
  setMaster(fx, stepDur) {
    if (stepDur > 0) this.stepDur = stepDur;
    this.masterPitch = (fx && fx.pitch) || 0;
    this.master.update(fx, 1, NOMINAL.master);
  }

  track(v) {
    this.voices.add(v);
    this.started++;
    v.onDone = () => this.voices.delete(v);
    return v;
  }

  steal() {
    if (this.voices.size < MAX_VOICES) return;
    const now = this.ctx.currentTime;
    for (const v of this.voices) {
      if (v.t <= now && !v.dead) { v.kill(now); this.voices.delete(v); return; }
    }
  }

  ratioFor(inst) {
    return clamp(fxRatio(inst && inst.fx && inst.fx.pitch) * fxRatio(this.masterPitch), 0.25, 4);
  }

  /** Play one note of an instrument object ({ id, kind, preset, sample, fx, gain, character }). */
  playNote(inst, pitch, t, cellDur) {
    if (!inst) return null;
    const strip = this.strip(inst.id);
    const sample = inst.kind === 'sample';
    const preset = sample ? null : presetFor(inst);
    strip.update(inst.fx, inst.gain, sample ? NOMINAL.sample : NOMINAL[preset.family] || 0.3);
    strip.used = this.ctx.currentTime;
    const ratio = this.ratioFor(inst);
    if (sample) return this.playSample(strip, inst.sample, pitch, t, ratio);
    return this.playSynth(strip, preset, pitch, t, cellDur, ratio);
  }

  /** Play a bare preset through a clean strip (the library audition). */
  playPreset(presetId, pitch, t, cellDur) {
    const p = PRESETS[presetId];
    if (!p) return null;
    const strip = this.strip('\u0000preview');
    strip.update(null, 1);
    strip.used = this.ctx.currentTime;
    return this.playSynth(strip, p, pitch, t, cellDur, clamp(fxRatio(this.masterPitch), 0.25, 4));
  }

  playSynth(strip, p, pitch, t, cellDur, ratio) {
    this.steal();
    let f, tilt = 1;
    if (p.engine === 'drum') {
      // drums only lean a little with pitch, unless they are tuned (toms, tings)
      f = (p.tuned ? Math.pow(2, ladderSemis(pitch, p.root) / 12) : Math.pow(2, clamp(Number(pitch) || 0, -12, 12) / 24)) * ratio;
    } else {
      const root = midiHz(p.root);
      f = midiHz(p.root + ladderSemis(pitch, p.root)) * ratio;
      while (f > NOTE_CEILING) f /= 2;            // never squeal: fold very high notes down an octave
      while (f < NOTE_FLOOR) f *= 2;
      // high notes a little softer (plucked strings and voices thin out up there by themselves)
      if (p.engine === 'tone' || p.engine === 'bubble') tilt = clamp(Math.pow(root / f, LOUDNESS_TILT), 0.5, 1.2);
    }
    const v = trigger(this, strip.in, t, f, p, { dur: cellDur > 0 ? cellDur : this.stepDur, prev: strip.last });
    if (tilt !== 1) v.out.gain.value *= tilt;
    strip.last = { freq: f, time: t };
    return this.track(v);
  }

  playSample(strip, key, pitch, t, ratio) {
    if (!key) return null;
    const e = this.samples.get(key);
    if (!e) { this.loadSample(key); return null; }
    if (e.state !== 'ready') {
      if (e.state === 'missing' && Date.now() - e.at > 2000) { this.samples.delete(key); this.loadSample(key); }
      return null;
    }
    this.steal();
    const rate = clamp(Math.pow(2, ladderSemis(pitch, 60) / 12) * ratio, 0.2, 5);
    return this.track(triggerSample(this, strip.in, t, e.buffer, rate, e.gain));
  }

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
        return buf;
      } catch (err) {
        e.state = 'missing';
        return null;
      }
    })();
    this.samples.set(key, e);
    return e.promise;
  }

  invalidateSample(key) { this.samples.delete(key); }

  /** Cut every note that has been scheduled but has not sounded yet (used by stop). */
  killPending() {
    const now = this.ctx.currentTime;
    for (const v of [...this.voices]) if (v.t > now) v.kill(now);
  }

  /** Drop the strips of instruments that no longer exist. */
  prune(validIds) {
    const now = this.ctx.currentTime;
    for (const [id, s] of this.strips) {
      if (id === '\u0000preview' || validIds.has(id) || now - s.used < 6) continue;
      s.dispose();
      this.strips.delete(id);
    }
  }

  stats() {
    return { makeup: +this.makeup.gain.value.toFixed(4), voices: this.voices.size, started: this.started, strips: this.strips.size, samples: this.samples.size, strings: this.strings.size };
  }
}
