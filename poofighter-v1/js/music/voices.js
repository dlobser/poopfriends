// Copied from Scraggle Band (music/b20261224/js/audio/voices.js), unchanged: the toy's synth voices.
// Each engine builds a small node graph for a single note, schedules everything up front and
// tears itself down when its sources end. Works on any BaseAudioContext (live or offline).

import { midiHz } from './presets.js';

const TC = 1 / 6.908;              // "time to fade 60 dB" -> exponential time constant
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const cents = (c) => Math.pow(2, c / 1200);
const IN_KEY = [1, 1.1225, 1.2599, 1.4983, 1.6818, 2, 2.2449];   // pentatonic ratios for random blips

/* ------------------------------------------------- repeatable random numbers */
// A pre-rendered clip must come out the same every time it is rendered (and the self-test
// compares the clip against the live voice), so everything random in a voice draws from a
// generator seeded by the clip's key. Live voices keep using Math.random.

/** 32-bit FNV-1a hash of a string. */
export function hashKey(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** mulberry32: a small seeded generator with the same shape as Math.random. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Voice {
  constructor(mixer, dest, t, rand) {
    this.mixer = mixer;
    this.ctx = mixer.ctx;
    this.rand = rand || Math.random;
    this.t = t;
    this.end = t;
    this.nyq = this.ctx.sampleRate * 0.45;
    this.out = this.ctx.createGain();
    this.out.connect(dest);
    this.srcs = [];
    this.dead = false;
    this.finished = false;
    this.onDone = null;
  }
  osc(type, freq) {
    const o = this.ctx.createOscillator();
    if (type === 'pulse') o.setPeriodicWave(this.mixer.wave('pulse'));
    else o.type = type;
    o.frequency.value = clamp(freq, 1, this.nyq);
    this.srcs.push(o);
    return o;
  }
  noise() {
    const s = this.ctx.createBufferSource();
    s.buffer = this.mixer.noise();
    s.loop = true;
    s._offset = this.rand() * 1.5;
    this.srcs.push(s);
    return s;
  }
  buffer(buf) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    this.srcs.push(s);
    return s;
  }
  gain(v) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    return g;
  }
  filter(type, hz, q) {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = clamp(hz, 20, this.nyq);
    if (q != null) f.Q.value = q;
    return f;
  }
  /** Start every source at the note time and stop them all at `end`. */
  finish(end) {
    this.end = end;
    for (const s of this.srcs) {
      if (s._offset != null) s.start(this.t, s._offset); else s.start(this.t);
      s.stop(end);
    }
    if (this.srcs.length) this.srcs[0].onended = () => this.done();
    else this.done();
  }
  done() {
    if (this.finished) return;
    this.finished = true;
    try { this.out.disconnect(); } catch (e) { /* already gone */ }
    if (this.onDone) this.onDone(this);
  }
  /** Silence the voice early: at once if it has not started yet, with a quick fade otherwise. */
  kill(now) {
    if (this.dead || this.finished) return;
    this.dead = true;
    if (this.t > now) {
      for (const s of this.srcs) { try { s.onended = null; s.stop(0); } catch (e) { /* old Safari */ } }
      this.done();
    } else {
      try { this.out.gain.cancelScheduledValues(now); } catch (e) { /* fine */ }
      this.out.gain.setTargetAtTime(0, now, 0.006);
      for (const s of this.srcs) { try { s.stop(now + 0.06); } catch (e) { /* old Safari */ } }
    }
  }
}

/* ---------------------------------------------------------------- envelopes */

// 0 -> peak over `a`, optional hold, then fade to nothing over `d`.
function perc(param, t, peak, a, d, hold = 0) {
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + a);
  if (hold) param.setValueAtTime(peak, t + a + hold);
  param.setTargetAtTime(0, t + a + hold, Math.max(0.001, d * TC));
  return t + a + hold + d;
}

// 0 -> peak over e.a, settle to peak * e.s, release at the end of the gate.
function held(param, t, peak, e, gate) {
  const s = e.s == null ? 1 : e.s;
  param.setValueAtTime(0, t);
  param.linearRampToValueAtTime(peak, t + e.a);
  if (s < 1) param.setTargetAtTime(peak * s, t + e.a, Math.max(0.005, (e.d || 0.1) / 3));
  const rel = t + Math.max(gate, e.a + 0.01);
  param.setTargetAtTime(0, rel, Math.max(0.002, e.r * TC));
  return rel + e.r;
}

// Walk a param through [[fractionOfDur, value], ...].
function walk(param, t, dur, pts, exp) {
  param.setValueAtTime(pts[0][1], t + pts[0][0] * dur);
  for (let i = 1; i < pts.length; i++) {
    const at = t + pts[i][0] * dur;
    if (exp) param.exponentialRampToValueAtTime(Math.max(1, pts[i][1]), at);
    else param.linearRampToValueAtTime(pts[i][1], at);
  }
}

function lfo(v, rate, depth, targets, delay = 0, fade = 0) {
  const o = v.osc('sine', rate);
  const g = v.gain(0);
  if (delay || fade) {
    g.gain.setValueAtTime(0, v.t + delay);
    g.gain.linearRampToValueAtTime(depth, v.t + delay + Math.max(0.005, fade));
  } else g.gain.value = depth;
  o.connect(g);
  for (const p of targets) g.connect(p);
  return o;
}

/* -------------------------------------------------------------------- tone */

function tone(v, f, p, env) {
  const { t } = v;
  const A = p.amp;
  const sustain = A.s > 0;
  const track = p.track ? Math.pow(midiHz(p.root) / f, p.track) : 1;
  const gate = sustain
    ? (A.gate != null ? A.gate : clamp((A.gateSteps == null ? 0.8 : A.gateSteps) * env.dur, A.gateMin || 0.1, A.gateMax || 0.6))
    : 0;

  const mix = v.gain(1);
  const pitchParams = [];
  const carriers = [];
  for (const [type, ratio = 1, gain = 1, det = 0, fade = 0] of p.oscs) {
    const hz = f * ratio * cents(det);
    if (hz > v.nyq * 0.9) continue;
    const o = v.osc(type, hz);
    const g = v.gain(gain);
    if (fade) { g.gain.setValueAtTime(gain, t); g.gain.setTargetAtTime(0, t, fade * track * TC); }
    o.connect(g); g.connect(mix);
    pitchParams.push(o.detune);
    carriers.push(o);
  }
  if (p.fm) {
    const m = v.osc('sine', f * p.fm.ratio);
    const mg = v.gain(0);
    const dev = p.fm.index * f * p.fm.ratio;
    mg.gain.setValueAtTime(dev, t);
    mg.gain.setTargetAtTime(dev * (p.fm.s || 0), t, p.fm.d * track * TC);
    m.connect(mg);
    for (const c of carriers) mg.connect(c.frequency);
    pitchParams.push(m.detune);
  }

  // pitch movement, shared by every oscillator through its detune param
  const g = p.glide;
  if (g) {
    // a sliding preset (theremin) starts from the last note its instrument played: the mixer
    // works that out and passes it as env.from, in cents
    const from = g.slide && env.from != null ? env.from : g.cents;
    const time = g.gate ? g.gate * (gate || 0.3) : g.time;
    if (Math.abs(from) > 1) {
      for (const dp of pitchParams) {
        dp.setValueAtTime(from, t);
        if (g.lin) dp.linearRampToValueAtTime(0, t + time);
        else dp.setTargetAtTime(0, t, time / 4);
      }
    }
  }
  if (p.seq) for (const dp of pitchParams) for (const [at, c] of p.seq) dp.setValueAtTime(c, t + at);
  if (p.vib) lfo(v, p.vib.rate, p.vib.cents, pitchParams, p.vib.delay || 0, p.vib.fade || 0);

  let node = mix;
  const F = p.filter;
  if (F) {
    const base = clamp(F.hz != null ? F.hz : f * F.mult, F.min || 80, Math.min(F.max || 6000, v.nyq));
    const fl = v.filter(F.type || 'lowpass', base, F.q || 0);
    if (F.env) {
      const top = Math.min(v.nyq, 9000);
      const peak = clamp(base * F.env, 40, top);
      const rest = clamp(base * (F.envS || 1), 40, top);
      const a = F.envA || 0;
      fl.frequency.setValueAtTime(a ? base : peak, t);
      if (a) fl.frequency.exponentialRampToValueAtTime(peak, t + a);
      fl.frequency.setTargetAtTime(rest, t + a, Math.max(0.005, F.envD / 3));
    }
    if (F.lfo) lfo(v, F.lfo.perCell ? F.lfo.perCell / Math.max(0.05, env.dur) : F.lfo.rate, F.lfo.cents, [fl.detune]);
    node.connect(fl);
    node = fl;
  }

  const amp = v.gain(0);
  let end = sustain ? held(amp.gain, t, 1, A, gate) : perc(amp.gain, t, 1, A.a, A.d * track);
  node.connect(amp);
  amp.connect(v.out);

  const N = p.noise;
  if (N) {
    const src = v.noise();
    const hz = clamp(N.hz != null ? N.hz : f * (N.mult || 1), 100, Math.min(N.max || 6000, v.nyq));
    const bp = v.filter(N.type || 'bandpass', hz, N.q == null ? 1 : N.q);
    const ng = v.gain(0);
    const nEnd = (sustain && N.s > 0) ? held(ng.gain, t, N.gain, N, gate) : perc(ng.gain, t, N.gain, N.a, N.d);
    src.connect(bp); bp.connect(ng); ng.connect(v.out);
    end = Math.max(end, nEnd);
  }
  return end;
}

/* ---------------------------------------------------------- plucked string */

const stringT60 = (f, p) => clamp(p.t60 * Math.pow(261.63 / f, p.track == null ? 0.35 : p.track), 0.12, 2.6);

/** How long renderString's buffer lasts, in seconds, without rendering it. */
export function stringSeconds(sr, f, p) {
  return Math.ceil(sr * (stringT60(f, p) + 0.03)) / sr;
}

/** Karplus-Strong string rendered to a Float32Array (fractional delay keeps it in tune). */
export function renderString(sr, f, p, rand = Math.random) {
  const t60 = stringT60(f, p);
  const len = Math.ceil(sr * (t60 + 0.03));
  const out = new Float32Array(len);
  const s = p.damp == null ? 0.5 : p.damp;       // loop filter: (1 - s) + s z^-1
  const D = sr / f - s;
  const N = Math.floor(D);
  const frac = D - N;
  if (N < 2) return out;

  let exc = new Float32Array(N);
  let lp = 0, mean = 0;
  for (let i = 0; i < N; i++) { lp += p.bright * (rand() * 2 - 1 - lp); exc[i] = lp; mean += lp; }
  mean /= N;
  for (let i = 0; i < N; i++) exc[i] -= mean;
  if (p.pick) {                                   // comb for pick position
    const k = Math.max(1, Math.round(N * p.pick));
    const e2 = new Float32Array(N);
    for (let i = 0; i < N; i++) e2[i] = exc[i] - 0.9 * exc[(i - k + N) % N];
    exc = e2;
  }
  let peak = 1e-9;
  for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(exc[i]));
  for (let i = 0; i < N; i++) out[i] = exc[i] / peak;

  const g = Math.exp(-6.908 / (f * t60));
  for (let n = N; n < len; n++) {
    const a = out[n - N];
    const b = n - N - 1 >= 0 ? out[n - N - 1] : 0;
    const c = n - N - 2 >= 0 ? out[n - N - 2] : 0;
    const x0 = a + frac * (b - a);
    const x1 = b + frac * (c - b);
    out[n] = g * ((1 - s) * x0 + s * x1);
  }
  // the excitation is random, so even out the loudness of each rendered string
  const head = Math.min(len, Math.floor(sr * 0.12));
  let sq = 0;
  for (let i = 0; i < head; i++) sq += out[i] * out[i];
  const norm = 0.2 / Math.sqrt(sq / head || 1);
  for (let i = 0; i < len; i++) out[i] *= norm;
  const fin = Math.min(len, Math.floor(sr * 0.0006));
  for (let i = 0; i < fin; i++) out[i] *= i / fin;
  const fout = Math.min(len, Math.floor(sr * 0.03));
  for (let i = 0; i < fout; i++) out[len - 1 - i] *= i / fout;
  return out;
}

function ks(v, f, p) {
  const buf = v.mixer.stringBuffer(p, f);
  const src = v.buffer(buf);
  let node = src;
  for (const [type, hz, q, gainDb] of p.body || []) {
    const b = v.filter(type, hz, q);
    if (gainDb != null) b.gain.value = gainDb;
    node.connect(b);
    node = b;
  }
  node.connect(v.out);
  return v.t + buf.duration;
}

/* ------------------------------------------------------------------- drums */

function drum(v, tune, p, env) {
  const { t } = v;
  let end = t;
  for (const L of p.layers) {
    const at = t + (L.at || 0) + (L.atCell ? L.atCell * env.dur : 0);
    const g = v.gain(0);
    let node;
    if (L.src === 'osc') {
      const sweep = Array.isArray(L.f);
      let k = tune;                               // keep pitched drums out of the squeaky range
      while ((sweep ? L.f[1] : L.f) * k > 3200) k /= 2;
      const o = v.osc(L.wave, (sweep ? L.f[1] : L.f) * k);
      if (sweep) {
        o.frequency.setValueAtTime(clamp(L.f[0] * k, 10, v.nyq), at);
        o.frequency.exponentialRampToValueAtTime(clamp(L.f[1] * k, 10, v.nyq), at + L.f[2]);
      }
      if (L.wob) lfo(v, L.wob.rate, L.wob.cents, [o.detune]);
      node = o;
    } else {
      node = v.noise();
      L.filters.forEach(([type, hz, q], i) => {
        const fl = v.filter(type, Math.min(hz * tune, 9000), q == null ? (type === 'bandpass' ? 1 : 0) : q);
        if (L.sweep && i === 0) {
          fl.frequency.setValueAtTime(clamp(hz * tune, 20, 9000), at);
          fl.frequency.exponentialRampToValueAtTime(clamp(L.sweep[0] * tune, 20, 9000), at + L.sweep[1]);
        }
        node.connect(fl);
        node = fl;
      });
    }
    if (L.am) {                                   // ratchet (guiro)
      const tg = v.gain(1 - L.am.depth / 2);
      const o = v.osc('sine', L.am.from);
      o.frequency.setValueAtTime(L.am.from, at);
      o.frequency.linearRampToValueAtTime(L.am.to, at + (L.hold || 0) + L.d);
      const og = v.gain(L.am.depth / 2);
      o.connect(og); og.connect(tg.gain);
      node.connect(tg);
      node = tg;
    }
    let lEnd;
    if (L.bursts) {                               // hand clap: a few quick slaps then the tail
      const last = L.bursts.length - 1;
      g.gain.setValueAtTime(0, at);
      L.bursts.forEach((b, i) => {
        g.gain.setValueAtTime(L.gain, at + b);
        g.gain.setTargetAtTime(i === last ? 0 : L.gain * 0.2, at + b, i === last ? L.d * TC : 0.004);
      });
      lEnd = at + L.bursts[last] + L.d;
    } else lEnd = perc(g.gain, at, L.gain, L.a, L.d, L.hold || 0);
    node.connect(g);
    g.connect(v.out);
    end = Math.max(end, lEnd);
  }
  return end;
}

/* ----------------------------------------------------------------- bubbles */

function bubble(v, f, p, env) {
  const { t } = v;
  let blips = p.blips || [];
  if (p.random) {
    const span = clamp(env.dur * 0.9, 0.12, 0.34);
    blips = [];
    const rand = v.rand;
    for (let i = 0; i < p.random; i++) {
      const m = IN_KEY[Math.floor(rand() * IN_KEY.length)];
      blips.push({
        at: i === 0 ? 0 : rand() * span,
        pts: [[0, m], [0.04 + rand() * 0.03, m * (1.6 + rand() * 0.6)]],
        a: 0.004, d: 0.06 + rand() * 0.05, gain: 0.45 + rand() * 0.55,
      });
    }
  }
  const bus = v.gain(1);
  let end = t;
  for (const b of blips) {
    const at = t + (b.at || 0);
    const o = v.osc(b.type || 'sine', f * b.pts[0][1]);
    o.frequency.setValueAtTime(clamp(f * b.pts[0][1], 20, v.nyq), at);
    for (let i = 1; i < b.pts.length; i++) {
      o.frequency.exponentialRampToValueAtTime(clamp(f * b.pts[i][1], 20, v.nyq), at + b.pts[i][0]);
    }
    const g = v.gain(0);
    end = Math.max(end, perc(g.gain, at, b.gain == null ? 1 : b.gain, b.a || 0.005, b.d));
    o.connect(g); g.connect(bus);
  }
  const S = p.slurp;
  if (S) {
    const src = v.noise();
    const bp = v.filter('bandpass', f * S.pts[0][1], S.q);
    bp.frequency.setValueAtTime(clamp(f * S.pts[0][1], 20, v.nyq), t);
    for (let i = 1; i < S.pts.length; i++) {
      bp.frequency.exponentialRampToValueAtTime(clamp(f * S.pts[i][1], 20, v.nyq), t + S.pts[i][0]);
    }
    const g = v.gain(0);
    end = Math.max(end, perc(g.gain, t, S.gain, S.a, S.d));
    src.connect(bp); bp.connect(g); g.connect(bus);
  }
  if (p.lp) {
    const fl = v.filter('lowpass', p.lp, 0);
    bus.connect(fl); fl.connect(v.out);
  } else bus.connect(v.out);
  return end;
}

/* ------------------------------------------------- vocal (meows and burps) */

function vocal(v, f, p) {
  const { t } = v;
  const dur = p.dur;
  const src = v.gain(1);
  const pitchParams = [];
  for (const [type, ratio = 1, gain = 1] of p.src) {
    const o = v.osc(type, f * ratio);
    const g = v.gain(gain);
    o.connect(g); g.connect(src);
    pitchParams.push(o.detune);
  }
  for (const dp of pitchParams) walk(dp, t, dur, p.pitch, false);
  if (p.vib) lfo(v, p.vib.rate, p.vib.cents, pitchParams, p.vib.delay || 0, 0.08);
  if (p.breath) {
    const n = v.noise();
    const ng = v.gain(p.breath);
    n.connect(ng); ng.connect(src);
  }
  const sum = v.gain(0);
  for (const fm of p.formants) {
    const bp = v.filter('bandpass', fm.pts[0][1], fm.q);
    walk(bp.frequency, t, dur, fm.pts, true);
    const g = v.gain(fm.gain);
    src.connect(bp); bp.connect(g); g.connect(sum);
  }
  walk(sum.gain, t, dur, p.amp, false);
  let node = sum;
  if (p.flutter) {
    const tg = v.gain(1 - p.flutter.depth / 2);
    lfo(v, p.flutter.rate, p.flutter.depth / 2, [tg.gain]);
    node.connect(tg);
    node = tg;
  }
  const lp = v.filter('lowpass', p.lp || 4500, 0);
  node.connect(lp);
  lp.connect(v.out);
  return t + dur;
}

const ENGINES = { tone, ks, drum, bubble, vocal };

/**
 * Start one synth note. `f` is the note frequency in Hz (for drums: a tuning multiplier).
 * env = { dur: seconds this cell lasts, from: slide start in cents (sliding presets) or null,
 *         rand: seeded generator or undefined for Math.random }
 */
export function trigger(mixer, dest, t, f, preset, env) {
  const v = new Voice(mixer, dest, t, env.rand);
  v.out.gain.value = preset.vol == null ? 0.5 : preset.vol;
  const end = ENGINES[preset.engine](v, f, preset, env);
  v.finish(end + 0.03);
  return v;
}

/**
 * The part of a cell's length that a preset's sound really depends on, or 0 when it does not
 * depend on it at all. Two notes with the same result here are the same sound, so the clip
 * cache keys on this instead of on the tempo.
 */
export function effDur(p, dur) {
  if (p.engine === 'tone') {
    const A = p.amp;
    if (p.filter && p.filter.lfo && p.filter.lfo.perCell) return Math.max(0.05, dur);
    if (A.s > 0 && A.gate == null) {
      const steps = A.gateSteps == null ? 0.8 : A.gateSteps;
      return clamp(steps * dur, A.gateMin || 0.1, A.gateMax || 0.6) / steps;
    }
    return 0;
  }
  if (p.engine === 'drum') return p.layers.some((L) => L.atCell) ? dur : 0;
  if (p.engine === 'bubble') return p.random ? clamp(dur * 0.9, 0.12, 0.34) / 0.9 : 0;
  return 0;
}

/* ------------------------------------------------ measuring without sounding */
// An OfflineAudioContext needs its length up front. Build the voice once against stand-in
// nodes that do nothing: the engines return the time their sound ends.

const NULL_PARAM = {
  value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
  setTargetAtTime() {}, cancelScheduledValues() {},
};
const nullNode = () => ({
  frequency: NULL_PARAM, detune: NULL_PARAM, gain: NULL_PARAM, Q: NULL_PARAM, playbackRate: NULL_PARAM,
  type: '', buffer: null, loop: false,
  connect() {}, disconnect() {}, start() {}, stop() {}, setPeriodicWave() {},
});

/** Seconds from the start of a note to the end of its sound (same arguments as trigger). */
export function measure(sr, f, preset, env) {
  const ctx = { sampleRate: sr, createGain: nullNode, createOscillator: nullNode, createBiquadFilter: nullNode, createBufferSource: nullNode };
  const rig = { ctx, wave: () => null, noise: () => null, stringBuffer: (p, hz) => ({ duration: stringSeconds(sr, hz, p) }) };
  const v = new Voice(rig, null, 0, env.rand);
  return ENGINES[preset.engine](v, f, preset, env) + 0.03;
}

/** One-shot sample playback (recorded voice). */
export function triggerSample(mixer, dest, t, buffer, rate, gain) {
  const v = new Voice(mixer, dest, t);
  const src = v.buffer(buffer);
  src.playbackRate.value = rate;
  const dur = sampleSeconds(buffer, rate);
  const g = v.out.gain;
  g.value = 0;
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(gain, t + 0.004);
  if (dur > 0.03) {
    g.setValueAtTime(gain, t + dur - 0.012);
    g.linearRampToValueAtTime(0, t + dur);
  }
  src.connect(v.out);
  v.finish(t + dur + 0.01);
  return v;
}

/** How long a recorded sound lasts at a playback rate (long takes are cut at six seconds). */
export function sampleSeconds(buffer, rate) {
  return Math.min(6, buffer.duration / rate);
}
