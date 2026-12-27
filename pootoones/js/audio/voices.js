// PooToones sound engine: one-shot synth voices.
// Each engine builds a small node graph for a single note, schedules everything up front and
// tears itself down when its sources end. Works on any BaseAudioContext (live or offline).

import { midiHz } from './presets.js';
import { RECORDINGS, RECORDING_RATE, recording } from './recordings.js';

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

/* ------------------------------------------------------------ bodily noises */
// Six engines that write their sound straight into a buffer instead of building nodes: fart, splat,
// plop, gurgle, tink (porcelain) and pellets. A fart is a train of flaps whose timing, strength and
// shape are all a little loose, which oscillators cannot do; and a buffer costs one node to play.
// Everything random comes from the voice's generator, so a clip and a live voice with the same seed
// are the same samples. Every sound is levelled the same way (level(), below): `vol` in the preset
// is all that decides how loud it is, and `crest` how spiky.
//
// `f` is the note in Hz. A preset with `hz` is a drum: `f` is a tuning multiplier, `hz` its own pitch.

const TAU = 2 * Math.PI;
const BODY_RMS = 0.2;              // the loudest tenth of a second of every body sound, before `vol`
const mixTo = (a, b, x) => a + (b - a) * x;
const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * clamp(x, 0, 1));

/** How long a held note lasts before it lets go: a share of its step, or a fixed time (amp.gate). */
const gateOf = (A, dur) => (A.gate != null ? A.gate
  : clamp((A.gateSteps == null ? 0.8 : A.gateSteps) * dur, A.gateMin || 0.1, A.gateMax || 0.6));

// A state-variable filter whose cutoff may move while it runs. After run(x): .bp (0 dB at its peak), .lp, .hp
class Svf {
  constructor(sr) { this.sr = sr; this.a = 0; this.b = 0; this.bp = 0; this.lp = 0; this.hp = 0; this.set(1000, 1); }
  set(hz, q) {
    this.g = Math.tan(Math.PI * clamp(hz, 20, this.sr * 0.42) / this.sr);
    this.k = 1 / Math.max(0.3, q);
    this.n = 1 / (1 + this.g * (this.g + this.k));
    return this;
  }
  run(x) {
    const v1 = this.n * (this.a + this.g * (x - this.b)), v2 = this.b + this.g * v1;
    this.a = 2 * v1 - this.a;
    this.b = 2 * v2 - this.b;
    this.bp = v1 * this.k; this.lp = v2; this.hp = x - this.k * v1 - v2;
  }
}

// Random but smooth: a new target `hz` times a second. centre: the average over `seconds` is zero.
function smoothNoise(rand, hz, seconds, centre) {
  const n = Math.max(2, Math.ceil(hz * seconds) + 2), k = new Float32Array(n + 1);
  let mean = 0;
  for (let i = 0; i <= n; i++) { k[i] = rand() * 2 - 1; mean += k[i] / (n + 1); }
  if (centre) for (let i = 0; i <= n; i++) k[i] -= mean;
  return (t) => {
    const x = clamp(t * hz, 0, n - 0.001), i = Math.floor(x);
    return mixTo(k[i], k[i + 1], ease(x - i));
  };
}

// One bubble or droplet: a sine that slides from f0 to f1 (Hz) in about `rise` seconds and fades over `d`.
function addDrop(out, sr, at, f0, f1, rise, d, gain, h2 = 0) {
  const start = Math.round(at * sr), n = Math.min(out.length - start, Math.ceil(d * sr)), top = sr * 0.42;
  let ph = 0;
  const kr = Math.exp(-5 / (Math.max(0.001, rise) * sr)), kd = Math.exp(-6.908 / (d * sr)), att = Math.max(1, sr * 0.003);
  let slide = 1, amp = gain;
  for (let i = 0; i < n; i++) {
    const a = amp * (i < att ? ease(i / att) : 1) * (i > n - 64 ? (n - i) / 64 : 1);
    out[start + i] += a * (Math.sin(ph) + (h2 ? h2 * Math.sin(2 * ph) : 0));
    ph += TAU * clamp(f1 + (f0 - f1) * slide, 20, top) / sr;
    slide *= kr;
    amp *= kd;
  }
}

// Droplets after a splash. D: { n, from, to (seconds), lo, hi (Hz), d, gain }
function addDrops(out, sr, D, k, rand) {
  for (let i = 0; i < D.n; i++) {
    const at = mixTo(D.from, D.to, (i + rand() * 0.8) / D.n), f = D.lo * Math.pow(D.hi / D.lo, rand()) * k;
    addDrop(out, sr, at, f * 0.6, f * 1.15, 0.02, D.d * (0.7 + 0.3 * rand()), D.gain * (0.45 + 0.55 * rand()) * (1 - 0.4 * i / D.n));
  }
}
const dropsEnd = (D) => (D ? D.to + D.d : 0);

// (`flat: true` in a preset: high notes are as loud as low ones, as on a plucked string; see clips.js.)
// A low thump under it. T: [startHz, endHz, slideSeconds, fadeSeconds, gain]
const addThud = (out, sr, T, k) => addDrop(out, sr, 0, T[0] * k, T[1] * k, T[2], T[3], T[4]);

// A puff or slap of noise. S: { at, a, d, hz, to (Hz it slides to), q, gain }
function addPuff(out, sr, S, k, rand) {
  const start = Math.round((S.at || 0) * sr), n = Math.min(out.length - start, Math.ceil((S.a + S.d) * sr)), fl = new Svf(sr);
  const kd = Math.exp(-6.908 / (S.d * sr));
  let amp = S.gain;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    if (!(i & 15)) fl.set(S.hz * Math.pow((S.to || S.hz) / S.hz, clamp(t / (S.a + S.d * 0.5), 0, 1)) * k, S.q || 1);
    fl.run(rand() * 2 - 1);
    out[start + i] += fl.bp * amp * ease(t / S.a);
    if (t > S.a) amp *= kd;
  }
}
const puffEnd = (S) => (S ? (S.at || 0) + S.a + S.d : 0);

// Same loudness for every take and every note: no rumble below hearing, the loudest 100 ms at BODY_RMS, spikes
// rounded off so that the peak is at most about `crest` times that, and silence at both ends.
function levelled(out, sr, crest = 4.5) {
  const n = out.length, win = Math.min(n, Math.round(sr * 0.1));
  let px = 0, py = 0;
  const hp = Math.exp(-TAU * 28 / sr);
  for (let i = 0; i < n; i++) { const x = out[i]; py = hp * (py + x - px); px = x; out[i] = py; }
  const cap = crest * BODY_RMS;
  for (let pass = 0; pass < 4; pass++) {
    let sum = 0, best = 1e-12;
    for (let i = 0; i < n; i++) {
      sum += out[i] * out[i];
      if (i >= win) sum -= out[i - win] * out[i - win];
      if (sum > best) best = sum;
    }
    const k = BODY_RMS / Math.sqrt(best / Math.round(sr * 0.1));
    if (pass === 3) { for (let i = 0; i < n; i++) out[i] *= k; break; }
    for (let i = 0; i < n; i++) out[i] = cap * Math.tanh(out[i] * k / cap);
  }
  const fin = Math.min(n, Math.round(sr * 0.0015)), fout = Math.min(n, Math.round(sr * 0.012));
  for (let i = 0; i < fin; i++) out[i] *= i / fin;
  for (let i = 0; i < fout; i++) out[n - 1 - i] *= i / fout;
  return out;
}

/* ---- fart ---- */
// amp     { a, r, s, d, gate | gateSteps, gateMin, gateMax }   as in the tone engine: held, then it lets go over r
// open    share of each turn the lips are open (0.15 tight and squeaky .. 0.7 loose and flabby); edge: how fast they snap shut
// jit     how unevenly the flaps are spaced (share of a turn); rough: how uneven they are in strength; sub: every other flap weaker
// wob     cents the pitch wanders while it is held, wobHz times a second (it wanders around the note, not away from it)
// glide   { cents, time | gate, lin, slide }   where the pitch comes from, as in the tone engine
// droop   cents it falls while letting go; flaps: how patchy the start and the end are (0..1)
// flut    [hz, hzAtTheEnd, depth]   a slower flutter on top: brrrrt
// form    [[hz, hzAtTheEnd, q, gain], ...]   the cavity: a few resonances that move. wah: { perCell | rate, oct }: they swing
// chest   how much of the bare flaps, low-passed; breath: noise let through while the lips are open; air: noise all the time
// buzz    loudness of the flaps themselves (0: only air, a pfft)
// wet     { rate, lo, hi, gain }   bubbles while it lasts; drops, thud, puff: see above
function fartSeconds(f, p, dur) {
  return Math.max(gateOf(p.amp, dur) + p.amp.r, dropsEnd(p.drops), puffEnd(p.puff), p.thud ? p.thud[3] : 0);
}

function fart(sr, f, p, env, rand, out) {
  const A = p.amp, gate = gateOf(A, env.dur), len = Math.min(out.length, Math.ceil((gate + A.r) * sr));
  const open = p.open || 0.4, edge = p.edge || 0.3, jit = p.jit || 0, rough = p.rough || 0, sub = p.sub || 0, flaps = p.flaps == null ? 0.4 : p.flaps;
  const buzz = p.buzz == null ? 1 : p.buzz, breath = p.breath || 0, air = p.air || 0, chest = p.chest || 0;
  const wander = smoothNoise(rand, p.wobHz || 7, gate, true), lump = smoothNoise(rand, 13, gate + A.r, false);
  const G = p.glide, from = G ? (G.slide && env.from != null ? env.from : G.cents) : 0;
  const glideTime = G ? (G.gate ? G.gate * gate : G.time) : 1;
  const forms = (p.form || []).map(([a, b, q, g]) => ({ a, b, q, g, f: new Svf(sr) }));
  const low = new Svf(sr).set(Math.min(f * 3, 1500), 0.7), high = new Svf(sr).set(p.airHz || 3500, 0.7);
  const wahHz = p.wah ? (p.wah.perCell ? p.wah.perCell / Math.max(0.05, env.dur) : p.wah.rate) : 0;
  const F = p.flut;
  let ph = 0, n = -1, at = 0, size = 1, wide = open, fph = rand() * 0.2, hz = f;
  let ahead = 0;                                     // where in its turn the next flap opens
  for (let i = 0; i < len; i++) {
    const t = i / sr, late = t > gate ? (t - gate) / A.r : 0;
    if (!(i & 7)) {
      let c = (p.wob || 0) * wander(t);
      if (G) c += G.lin ? from * Math.max(0, 1 - t / glideTime) : from * Math.exp(-4 * t / glideTime);
      if (p.vib) c += p.vib.cents * Math.sin(TAU * p.vib.rate * t) * clamp(t / 0.08, 0, 1);
      if (late) c += (p.droop || 0) * late;
      hz = f * cents(c);
      const x = clamp(t / gate, 0, 1), w = wahHz ? Math.pow(2, p.wah.oct * -Math.cos(TAU * wahHz * t)) : 1;
      for (const m of forms) m.f.set(m.a * Math.pow(m.b / m.a, x) * w, m.q);
    }
    ph += hz / sr;
    if (ph - ahead >= n + 1) {                       // a new flap
      n++;
      at = n + ahead;
      ahead = jit * (rand() - 0.5);
      size = (1 - rough * rand()) * (n % 2 ? 1 - sub : 1);
      wide = open * (1 + 0.35 * rough * (rand() - 0.5));
      // loose at both ends: some flaps hardly happen
      const loose = Math.max(t < 0.035 ? 0.6 * flaps : 0, late * flaps * 1.2);
      if (loose && rand() < loose) size *= 0.15 + 0.3 * rand();
    }
    const u = (ph - at) / wide;
    let g = 0;
    if (u >= 0 && u < 1) g = u < 1 - edge ? ease(u / (1 - edge)) : Math.cos(Math.PI / 2 * (u - 1 + edge) / edge);
    g *= size;
    const w = rand() * 2 - 1;
    let x = buzz * (g - size * wide * 0.5) + breath * w * g;
    let y = 0;
    for (const m of forms) { m.f.run(x); y += m.f.bp * m.g; }
    if (chest) { low.run(x); y += chest * low.lp; }
    if (air) { high.run(w); y += air * high.bp * (0.25 + 0.75 * (breath || buzz ? g * 1.6 : 1)); }
    // loudness
    let a = t < A.a ? ease(t / A.a) : 1;
    if (A.s != null && A.s < 1 && t > A.a) a *= A.s + (1 - A.s) * Math.exp(-3 * (t - A.a) / (A.d || 0.1));
    if (late) a *= Math.pow(1 - Math.min(1, late), 1.6);
    a *= 1 + 0.3 * rough * lump(t);
    if (F) {
      fph += mixTo(F[0], F[1], clamp(t / (gate + A.r), 0, 1)) * (1 + 0.5 * rough * lump(t * 0.7)) / sr;
      a *= 1 - F[2] * (0.5 + 0.5 * Math.tanh(2.2 * Math.cos(TAU * fph + Math.PI)));
    }
    out[i] = y * a;
  }
  const W = p.wet;
  if (W) {
    const total = Math.max(1, Math.round(W.rate * gate));
    for (let i = 0; i < total; i++) {
      const t = gate * (i + rand()) / total, b = W.lo * Math.pow(W.hi / W.lo, rand());
      addDrop(out, sr, t, b * 0.55, b * 1.3, 0.025, 0.05 + 0.04 * rand(), W.gain * (0.4 + 0.6 * rand()));
    }
  }
}

/* ---- splat ---- */
// a, hold, d   the slap of noise: rise, stay, fade.   sweep: [hz, hz at the end, q]   where it sits; wide: share left unfiltered
// lump    [hz, depth]   how chunky it is; bursts: [seconds, ...]   several slaps; slosh: [hz, depth]   its colour swings
// thud, drops, puff   see above.   lp: nothing above this
function splatSeconds(f, p) {
  const last = p.bursts ? p.bursts[p.bursts.length - 1] : 0;
  return Math.max(last + p.a + (p.hold || 0) + p.d, dropsEnd(p.drops), puffEnd(p.puff), p.thud ? p.thud[3] : 0);
}

function splat(sr, k, p, env, rand, out) {
  const B = p.bursts || [0], last = B.length - 1, total = p.a + (p.hold || 0) + p.d, [f0, f1, q] = p.sweep;
  B.forEach((at, b) => {
    const d = b === last ? p.d : Math.min(p.d, 0.02 + 0.5 * (B[b + 1] - at)), len = Math.ceil((p.a + (p.hold || 0) + d) * sr);
    const start = Math.round(at * sr), bp = new Svf(sr), low = new Svf(sr).set((p.lp || 7000) * k, 0.7);
    const L = p.lump ? smoothNoise(rand, p.lump[0], total, false) : null, S = p.slosh ? smoothNoise(rand, p.slosh[0], total, false) : null;
    const kd = Math.exp(-6.908 / (d * sr));
    let amp = b === last ? 1 : 0.75;
    for (let i = 0; i < len && start + i < out.length; i++) {
      const t = i / sr;
      if (!(i & 7)) bp.set(clamp(f0 * Math.pow(f1 / f0, clamp(t / (total * 0.6), 0, 1)) * k * (S ? Math.pow(2, p.slosh[1] * S(t)) : 1), 40, 12000), q);
      const w = rand() * 2 - 1;
      bp.run(w);
      low.run(bp.bp + (p.wide || 0) * w);
      let a = amp * ease(t / p.a);
      if (L) a *= Math.max(0, 1 - p.lump[1] * (0.5 + 0.5 * L(t)));
      out[start + i] += low.lp * a;
      if (t > p.a + (p.hold || 0)) amp *= kd;
    }
  });
}

/* ---- plop ---- */
// from    where the bubble starts, as a multiple of the note; rise: seconds until it is on the note; d: how long it rings
// h2      a little second harmonic; wob: [hz, cents] a wobble that dies away; after: [[at, ratio, gain], ...]   smaller plips, in key
const plopFade = (f, p) => p.d * Math.pow(261.63 / f, p.track == null ? 0.3 : p.track);
function plopSeconds(f, p) {
  let end = Math.max(plopFade(f, p), dropsEnd(p.drops), puffEnd(p.puff), p.thud ? p.thud[3] : 0);
  for (const [at] of p.after || []) end = Math.max(end, at + p.d * 0.6);
  return end;
}

function plop(sr, f, p, env, rand, out) {
  const d = plopFade(f, p), n = Math.min(out.length, Math.ceil(d * sr)), kr = Math.exp(-5 / (p.rise * sr)), kd = Math.exp(-6.908 / (d * sr));
  let ph = 0, slide = Math.log2(p.from), amp = 1;
  const att = sr * 0.003, h2 = p.h2 || 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, c = p.wob ? p.wob[1] / 1200 * Math.sin(TAU * p.wob[0] * t) * Math.exp(-5 * t / d) : 0;
    out[i] += amp * (i < att ? ease(i / att) : 1) * (Math.sin(ph) + h2 * Math.sin(2 * ph) + h2 * 0.4 * Math.sin(3 * ph));
    ph += TAU * Math.min(f * Math.pow(2, slide + c), sr * 0.42) / sr;
    slide *= kr;
    amp *= kd;
  }
  for (const [at, ratio, gain] of p.after || []) addDrop(out, sr, at * (0.9 + 0.2 * rand()), f * ratio * 0.6, f * ratio, 0.02, p.d * 0.6, gain);
}

/* ---- gurgle ---- */
// blips   [{ at, from, to, rise, d, gain }]   bubbles, as multiples of the note, and/or
// train   { n, at, span (seconds, or 0: most of the step), bunch, low, d, gain }   a run of them, each landing on a note of the scale;
//         bunch > 1: they come thick at first and then slow down, < 1: the other way round. The first is always the note itself.
// pipe    [turns, feedback, mix]   the drain it goes down: an echo of a few turns of the note
// slurp   { hz, to, q, a, d, gain }   sucking air (multiples of the note)
const spanOf = (T, dur) => T.span || clamp(dur * 0.9, 0.12, 0.34);
function gurgleSeconds(f, p, dur) {
  let end = Math.max(dropsEnd(p.drops), puffEnd(p.puff), p.slurp ? p.slurp.a + p.slurp.d : 0);
  for (const b of p.blips || []) end = Math.max(end, (b.at || 0) + b.d);
  if (p.train) end = Math.max(end, (p.train.at || 0) + spanOf(p.train, dur) + p.train.d);
  return end + (p.pipe ? 0.05 : 0);
}

function gurgle(sr, f, p, env, rand, out) {
  for (const b of p.blips || []) addDrop(out, sr, b.at || 0, f * b.from, f * b.to, b.rise, b.d, b.gain == null ? 1 : b.gain, b.h2 == null ? 0.12 : b.h2);
  const T = p.train;
  if (T) {
    const span = spanOf(T, env.dur);
    for (let i = 0; i < T.n; i++) {
      const at = i ? (T.at || 0) + span * Math.pow((i + 0.5 * (rand() - 0.5)) / T.n, T.bunch || 1) : 0;
      const m = i ? IN_KEY[Math.floor(rand() * IN_KEY.length)] * (T.low && rand() < T.low ? 0.5 : 1) : 1;
      const d = T.d * (i ? 0.6 + 0.4 * rand() : 1);
      addDrop(out, sr, at, f * m * (0.4 + 0.2 * rand()), f * m, i ? 0.03 + 0.03 * rand() : 0.025, d, (i ? 0.4 + 0.5 * rand() : 1) * (T.gain || 1), 0.15);
    }
  }
  const S = p.slurp;
  if (S) addPuff(out, sr, { ...S, hz: S.hz * f, to: S.to * f }, 1, rand);
  if (p.pipe) {
    const D = Math.max(8, Math.round(p.pipe[0] * sr / f)), line = new Float32Array(D);
    let lp = 0;
    for (let i = 0; i < out.length; i++) {
      const back = line[i % D];
      lp += 0.45 * (back - lp);
      line[i % D] = out[i] + p.pipe[1] * lp;
      out[i] += p.pipe[2] * back;
    }
  }
}

/* ---- porcelain ---- */
// part    [[ratio, gain, fade seconds, beat in cents], ...]   what rings; hits: [[at, gain], ...]   how it is struck
// rattle  { n, first, shrink }   a lid that settles: each bounce comes sooner and is softer
// click   { hz, d, gain }   the contact itself
function hitsOf(p) {
  if (!p.rattle) return p.hits || [[0, 1]];
  const R = p.rattle, list = [];
  for (let i = 0, t = 0, gap = R.first, g = 1; i < R.n; i++) { list.push([t, g]); t += gap; gap *= R.shrink; g *= R.soft || 0.8; }
  return list;
}
const tinkTrack = (f, p) => Math.pow(midiHz(p.root || 72) / f, p.track == null ? 0.4 : p.track);
function tinkSeconds(f, p) {
  const track = p.hz ? 1 : tinkTrack(f, p), hits = hitsOf(p);
  return hits[hits.length - 1][0] + Math.max(...p.part.map((x) => x[2])) * track;
}

function tink(sr, f, p, env, rand, out) {
  const track = p.hz ? 1 : tinkTrack(f, p), top = sr * 0.42, hits = hitsOf(p), att = sr * 0.0012;
  // the first strike, and one for all the bounces, which find the partials in another mixture
  const strike = (loose) => {
    const ring = new Float32Array(Math.ceil(Math.max(...p.part.map((x) => x[2])) * track * sr));
    for (const [ratio, gain, fade, beat = 0] of p.part) {
      const g = gain * (loose ? 0.6 + 0.8 * rand() : 1), n = Math.min(ring.length, Math.ceil(fade * track * sr)), kd = Math.exp(-6.908 / (fade * track * sr));
      for (const side of beat ? [-0.5, 0.5] : [0]) {
        const hz = f * ratio * cents(side * beat), w = TAU * hz / sr;
        if (hz > top) continue;
        let amp = g * (beat ? 0.5 : 1);
        for (let i = 0; i < n; i++) { ring[i] += amp * (i < att ? i / att : 1) * Math.sin(w * i); amp *= kd; }
      }
    }
    return ring;
  };
  const first = strike(false), rest = hits.length > 1 ? strike(true) : null;
  hits.forEach(([at, hit], h) => {
    const start = Math.round(at * sr), ring = h ? rest : first, g = hit * (h ? 0.85 + 0.3 * rand() : 1), n = Math.min(ring.length, out.length - start);
    for (let i = 0; i < n; i++) out[start + i] += g * ring[i];
    if (p.click) addPuff(out, sr, { at, a: 0.0008, d: p.click.d, hz: p.click.hz, q: 1.2, gain: p.click.gain * hit }, 1, rand);
  });
}

/* ---- pellets ---- */
// n       how many hit, within `span` seconds; bunch: where most of them are (0 at once .. 1 at the end)
// box     [[hz, q, gain], ...]   what they hit: the resonances of a tin, a bag, a bowl; tick: seconds of each contact
// again   [share of the step, gain]   the whole shake once more
const pelletsSeconds = (f, p, dur) => p.span + (p.again ? p.again[0] * dur : 0) + (p.ring || 0.05);

function pellets(sr, k, p, env, rand, out) {
  const push = new Float32Array(out.length);
  for (const [at, gain] of p.again ? [[0, 1], [p.again[0] * env.dur, p.again[1]]] : [[0, 1]]) {
    for (let i = 0; i < p.n; i++) {
      const x = i ? (i + rand()) / p.n : 0;                           // the first one is on the beat; the rest gather around `bunch`
      const t = at + (i ? 1 : 0) * p.span * (p.even ? Math.pow(x, p.even) : clamp(p.bunch + (x - 0.5) * (0.35 + 0.65 * Math.abs(2 * x - 1)), 0, 1));
      const start = Math.round(t * sr), m = Math.max(2, Math.round((p.tick || 0.0004) * (0.6 + 0.8 * rand()) * sr));
      const g = gain * (0.35 + 0.65 * rand()), sign = rand() < 0.5 ? -1 : 1;
      for (let j = 0; j < m && start + j < push.length; j++) push[start + j] += g * sign * Math.sin(Math.PI * (j + 0.5) / m) * (0.6 + 0.8 * rand());
    }
  }
  for (const [hz, q, gain] of p.box) {
    const fl = new Svf(sr).set(hz * k, q), g = gain * Math.sqrt(q);
    for (let i = 0; i < out.length; i++) { fl.run(push[i]); out[i] += g * fl.bp; }
  }
}

/* ---- recordings ---- */
// A preset's `rec` says which of its takes are recordings (recordings.js) and how each is played:
//   rec: [take, null, take, null]   the takes in turn; null is the synthesized one. A take is
//   { file, rate, len, hp, thud, gain }   a hit: played `rate` times as fast (a drum's tuning on top), at most `len` seconds; hp: thinned
//                                   out below this (Hz); thud: a low thump under it, as above
//   { of: [files], nth, near, len }   a note: of these recordings the one whose own pitch is nearest (nth 1: the next nearest), held
//                                   exactly on the note by following its pitch as it wanders. Never more than `near` semitones
//                                   from home (7): further off it stops sounding like itself, and the synthesized take plays.
//                                   Without `len` it lasts as long as the note is held (amp), going round its middle if it is too short.

/** The recordings a preset can use, by name. */
export function recordingsOf(p) {
  const names = [];
  for (const T of (p && p.rec) || []) for (const n of T ? (T.of || [T.file]) : []) if (!names.includes(n)) names.push(n);
  return names;
}

/** Take v of a preset at f: { file, ... } to play, or null for the synthesized one. */
export function takeAt(p, f, v) {
  const T = p.rec && p.rec[v % p.rec.length];
  if (!T) return null;
  if (!T.of) return T;
  const hz = p.hz != null ? p.hz * f : f, off = (n) => Math.abs(12 * Math.log2(hz / RECORDINGS[n].hz));
  const file = T.of.slice().sort((a, b) => off(a) - off(b))[Math.min(T.nth || 0, T.of.length - 1)];
  return off(file) <= (T.near == null ? 7 : T.near) ? { ...T, file, tuned: true } : null;
}

const RELEASE = 0.05;              // a hit that is cut short fades over this
function takeSeconds(f, p, take, dur) {
  const hz = p.hz != null ? p.hz * f : f, R = RECORDINGS[take.file];
  const whole = take.tuned ? turnsOf(R)[R.track.length] / hz : R.seconds / ((take.rate || 1) * (p.hz != null ? f : 1));
  const s = take.len ? Math.min(take.len, whole) : take.tuned && p.amp ? gateOf(p.amp, dur) + p.amp.r : whole;
  return Math.max(s, take.thud ? take.thud[3] : 0);
}

// How many turns of its pitch a recording has been through, every 10 ms.
const turns = new Map();
function turnsOf(R) {
  let t = turns.get(R);
  if (!t) {
    t = new Float64Array(R.track.length + 1);
    for (let i = 0; i < R.track.length; i++) t[i + 1] = t[i] + R.track[i] / 100;
    turns.set(R, t);
  }
  return t;
}

// Between the samples (Hermite).
function sampleAt(x, at) {
  const i = Math.floor(at), u = at - i;
  if (i < 0 || i >= x.length - 1) return 0;
  const a = x[i - 1] || 0, b = x[i], c = x[i + 1], d = x[i + 2] || 0;
  return (b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))) / 32768;
}

function drawTake(sr, f, p, take, env, out, len) {
  const x = recording(take.file), R = RECORDINGS[take.file], hz = p.hz != null ? p.hz * f : f, held = take.tuned && p.amp && !take.len;
  if (take.tuned) {
    const C = turnsOf(R), all = C[R.track.length], per = RECORDING_RATE / 100;
    // place in the recording where it has made `n` turns
    let k = 0;
    const place = (n) => {
      while (k > 0 && C[k] > n) k--;
      while (k < R.track.length - 1 && C[k + 1] <= n) k++;
      return (k + (n - C[k]) / (C[k + 1] - C[k])) * per;
    };
    // too short for the note: back from three quarters to a quarter of it, by whole turns, melting one into the other
    const B = all * 0.72, loop = Math.max(1, Math.floor(all * 0.45)), melt = Math.min(5, loop * 0.4), need = len / sr * hz;
    const round = held && need > all;
    for (let i = 0; i < len; i++) {
      let n = i / sr * hz;
      if (round) while (n > B) n -= loop;
      let y = sampleAt(x, place(n));
      if (round && i / sr * hz >= B - melt && n > B - melt) { const m = ease((n - B + melt) / melt); y = y * (1 - m) + sampleAt(x, place(n - loop)) * m; }
      out[i] = y;
    }
  } else {
    const rate = (take.rate || 1) * (p.hz != null ? f : 1) * RECORDING_RATE / sr;
    for (let i = 0; i < len; i++) out[i] = sampleAt(x, i * rate);
  }
  if (take.hp) { const a = new Svf(sr).set(take.hp, 0.7), b = new Svf(sr).set(take.hp, 0.7); for (let i = 0; i < len; i++) { a.run(out[i]); b.run(a.hp); out[i] = b.hp; } }
  // it lets go: over amp.r when it is held, quickly when it is cut
  const r = Math.min(len, Math.round(sr * (held ? p.amp.r : RELEASE)));
  for (let i = 0; i < r; i++) out[len - r + i] *= Math.pow(1 - i / r, held ? 1.6 : 1);
}

/** Render one recorded take, levelled like every other body sound. */
export function renderTake(sr, f, p, take, env) {
  const drum = p.hz != null, out = new Float32Array(Math.max(256, Math.ceil(takeSeconds(f, p, take, env.dur) * sr)));
  const len = Math.min(out.length, Math.ceil(takeSeconds(f, p, { ...take, thud: null }, env.dur) * sr));
  drawTake(sr, f, p, take, env, out, len);
  if (take.thud) { levelled(out, sr, 6); addThud(out, sr, take.thud, drum ? f : 1); }
  return levelled(out, sr, p.crest);
}

const BODY = {
  fart: [fartSeconds, fart], splat: [splatSeconds, splat], plop: [plopSeconds, plop],
  gurgle: [gurgleSeconds, gurgle], tink: [tinkSeconds, tink], pellets: [pelletsSeconds, pellets],
};

/** Drums take their note as a tuning multiplier: the drum engine, and any bodily sound with a pitch (`hz`) of its own. */
export const isDrum = (p) => p.engine === 'drum' || p.hz != null;

/** How long a bodily sound lasts, in seconds, without rendering it. */
export function bodySeconds(sr, f, p, env) {
  if (env.take) return Math.max(256 / sr, takeSeconds(f, p, env.take, env.dur));
  return Math.max(256 / sr, BODY[p.engine][0](p.hz != null ? p.hz * f : f, p, env.dur));
}

/** Is this preset one of the bodily engines (rendered into a buffer)? */
export const isBody = (p) => !!BODY[p.engine];

/** Render one bodily sound to a Float32Array (pure: same generator, same samples). */
export function renderBody(sr, f, p, env, rand = Math.random) {
  const [seconds, draw] = BODY[p.engine], drum = p.hz != null, hz = drum ? p.hz * f : f, k = drum ? f : 1;
  const out = new Float32Array(Math.max(256, Math.ceil(seconds(hz, p, env.dur) * sr)));
  // splats and pellets have no pitch of their own: a drum's tuning moves everything they are made of
  draw(sr, p.engine === 'splat' || p.engine === 'pellets' ? k : hz, p, env, rand, out);
  if (p.thud) addThud(out, sr, p.thud, k);
  if (p.puff) addPuff(out, sr, p.puff, k, rand);
  if (p.drops) addDrops(out, sr, p.drops, k, rand);
  return levelled(out, sr, p.crest);
}

function body(v, f, p, env) {
  const sr = v.ctx.sampleRate, data = env.take && recording(env.take.file) ? renderTake(sr, f, p, env.take, env) : renderBody(sr, f, p, env, v.rand);
  const buf = v.ctx.createBuffer(1, data.length, sr);
  buf.getChannelData(0).set(data);
  v.t = Math.round(v.t * sr) / sr;                   // on a sample, so that it is copied and not interpolated
  v.buffer(buf).connect(v.out);
  return v.t + data.length / sr;
}

const ENGINES = { tone, ks, drum, bubble, vocal, fart: body, splat: body, plop: body, gurgle: body, tink: body, pellets: body };

/**
 * Start one synth note. `f` is the note frequency in Hz (for drums, isDrum(): a tuning multiplier).
 * env = { dur: seconds this cell lasts, from: slide start in cents (sliding presets) or null,
 *         rand: seeded generator or undefined for Math.random,
 *         take: the recording to play instead of synthesizing (takeAt), or null }
 */
export function trigger(mixer, dest, t, f, preset, env) {
  const v = new Voice(mixer, dest, t, env.rand);
  v.take = env.take || null;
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
  if (isBody(p)) {
    if (p.again || (p.wah && p.wah.perCell)) return Math.max(0.05, dur);
    if (p.train && !p.train.span) return spanOf(p.train, dur) / 0.9;
    if (!p.amp || p.amp.gate != null) return 0;
    return gateOf(p.amp, dur) / (p.amp.gateSteps == null ? 0.8 : p.amp.gateSteps);
  }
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
  if (isBody(preset)) return bodySeconds(sr, f, preset, env) + 0.03;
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
