// Copied from poopainter/js/audio/dsp.js, with a few parts added at the end (ring, puff, room, vox).
// Building blocks for the offline synthesis: plain arithmetic on Float32Arrays, no Web Audio, so the
// same code runs in the worker, on the page and under node. `r` is always a function returning 0..1.
//
// Writers (pulse, burst, bubble, ...) ADD into `out`. With wrap = true they run round the end back to
// the start, which is how loop buffers are made without a seam.

/** Sample rate of everything that is pre-rendered. Nothing here needs content above 14 kHz. */
export const SR = 32000;

export const TAU = Math.PI * 2;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const rand = (r, lo, hi) => lo + (hi - lo) * r();
export const gauss = (r) => (r() + r() + r() + r() - 2) * 1.732;
/** exponential glide a -> b */
export const glide = (a, b, t) => a * Math.pow(b / a, clamp(t, 0, 1));
export const buf = (sec) => new Float32Array(Math.max(1, Math.round(sec * SR)));

/** Seeded generator for renders, so a sound can be reproduced from its seed when tuning. */
export function rngFrom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** State-variable filter (trapezoidal). Unlike a biquad it stays calm when the cutoff is swept fast. */
export class Svf {
  constructor(f = 1000, q = 1) { this.a = 0; this.b = 0; this.lp = 0; this.bp = 0; this.hp = 0; this.set(f, q); }
  set(f, q) {
    const g = Math.tan(Math.PI * clamp(f, 10, SR * 0.45) / SR), k = 1 / q;
    this.g = g; this.k = k;
    this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  /** run one sample; read .lp .bp .hp after. bp has unity gain at the centre. */
  run(x) {
    const v3 = x - this.b;
    const v1 = this.a1 * this.a + this.a2 * v3;
    const v2 = this.b + this.a2 * this.a + this.a3 * v3;
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b;
    this.lp = v2; this.bp = v1 * this.k; this.hp = x - this.k * v1 - v2;
    return this.bp;
  }
}

/** Smooth random curve in -1..1 sampled at t seconds. period > 0 makes it repeat (for loops). */
export function wander(r, rate, seconds, wrap = false) {
  const n = Math.max(2, Math.ceil(seconds * rate) + (wrap ? 0 : 2));
  const p = new Float32Array(n);
  for (let i = 0; i < n; i++) p[i] = r() * 2 - 1;
  const k = wrap ? n / seconds : rate;
  return (t) => {
    const u = t * k, i = Math.floor(u), f = smooth(u - i);
    return lerp(p[((i % n) + n) % n], p[(((i + 1) % n) + n) % n], f);
  };
}

function put(out, i, v, wrap) {
  if (i < out.length) { if (i >= 0) out[i] += v; } else if (wrap) out[i % out.length] += v;
}

/** One slap of the lips: a sharp two-sided click about `width` seconds long. */
export function pulse(out, t, amp, width, wrap = false) {
  const i0 = Math.round(t * SR), n = Math.max(4, Math.round(width * SR));
  for (let i = 0; i < n; i++) {
    const x = i / n;
    put(out, i0 + i, amp * Math.sin(TAU * x) * (1 - x) * (1 - x) * 1.7, wrap);
  }
}

/** A puff of noise: linear attack, exponential decay. */
export function burst(out, t, amp, attack, decay, r, wrap = false) {
  const i0 = Math.round(t * SR), na = Math.max(1, Math.round(attack * SR)), n = na + Math.round(decay * SR * 5);
  const kd = Math.exp(-1 / (decay * SR));
  let e = 1, prev = 0;
  for (let i = 0; i < n; i++) {
    if (i >= na) e *= kd;
    // a little lowpass takes the fizz off
    prev += ((r() * 2 - 1) - prev) * 0.6;
    put(out, i0 + i, amp * prev * (i < na ? i / na : e), wrap);
  }
}

/** An air bubble in liquid (van den Doel): a decaying sine whose pitch rises as it nears the surface.
 *  Small bubbles ring higher and die sooner. This one little sound is most of what "wet" means. */
export function bubble(out, t, f, amp, rise = 0.6, decay = 1, wrap = false) {
  const d = (0.13 * f + 0.0072 * Math.pow(f, 1.5)) * 0.55 / decay;
  const i0 = Math.round(t * SR), n = Math.round(Math.min(0.5, 6 / d) * SR);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const s = i / SR;
    const e = Math.exp(-d * s);
    ph += TAU * Math.min(f * (1 + rise * 1.5 * (1 - e)), 9000) / SR; // the rise eases off: a hard stop rings like a beep
    put(out, i0 + i, amp * Math.sin(ph) * e * Math.min(1, i / 12), wrap);
  }
}

/** Sine that slides f0 -> f1 while it dies away. */
export function drop(out, t, f0, f1, slide, decay, amp, wrap = false) {
  const i0 = Math.round(t * SR), n = Math.round(decay * 6 * SR);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const s = i / SR;
    ph += TAU * glide(f0, f1, s / slide) / SR;
    put(out, i0 + i, amp * Math.sin(ph) * Math.exp(-s / decay) * Math.min(1, i / 24), wrap);
  }
}

/** Run fn(i, t) over the buffer, replacing its content. */
export function each(out, fn) { for (let i = 0; i < out.length; i++) out[i] = fn(i, i / SR); return out; }
export function mix(out, src, gain = 1, at = 0) {
  const o = Math.round(at * SR);
  for (let i = 0; i < src.length && i + o < out.length; i++) out[i + o] += src[i] * gain;
  return out;
}

/** Filter in place with a moving cutoff. type 'lp' | 'bp' | 'hp'; f(t) may be a number. */
export function sweep(out, type, f, q) {
  const flt = new Svf(typeof f === 'number' ? f : f(0), q);
  for (let i = 0; i < out.length; i++) {
    if (typeof f !== 'number' && (i & 15) === 0) flt.set(f(i / SR), q);
    flt.run(out[i]);
    out[i] = flt[type];
  }
  return out;
}

export function noise(sec, r) { const o = buf(sec); for (let i = 0; i < o.length; i++) o[i] = r() * 2 - 1; return o; }

export function drive(out, k) {
  const g = 1 / Math.tanh(k);
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * k) * g;
  return out;
}

/** Loudest 40 ms, as RMS: closer to how loud a short sound seems than its peak is. Bass counts for
 *  little (one-pole highpass at 250 Hz), because ears and phone speakers agree that it does. */
export function loudest(ch) {
  const w = Math.round(0.04 * SR);
  const v = new Float32Array(ch.length);
  let e = 0, m = 0, lp = 0;
  for (let i = 0; i < ch.length; i++) {
    lp += (ch[i] - lp) * 0.048;
    v[i] = ch[i] - lp;
    e += v[i] * v[i];
    if (i >= w) e -= v[i - w] * v[i - w];
    if (e > m) m = e;
  }
  return Math.sqrt(m / Math.min(w, ch.length));
}

/** Bring to a common loudness, round off the spikes under `peak`, take out DC, fade both ends. */
export function finish(chs, rms = 0.2, peak = 0.9, fadeOut = 0.012) {
  if (!Array.isArray(chs)) chs = [chs];
  for (const c of chs) { // DC blocker, ~18 Hz
    let x1 = 0, y = 0;
    for (let i = 0; i < c.length; i++) { const x = c[i]; y = x - x1 + 0.9965 * y; x1 = x; c[i] = y; }
  }
  const m = Math.max(1e-6, ...chs.map(loudest)), g = rms / m, knee = peak * 0.6, room = peak - knee;
  for (const c of chs) {
    const n = c.length, nf = Math.min(n, Math.round(fadeOut * SR)), ni = Math.min(n, 16);
    for (let i = 0; i < n; i++) {
      let v = c[i] * g;
      const a = Math.abs(v);
      if (a > knee) v = Math.sign(v) * (knee + room * Math.tanh((a - knee) / room));
      if (i < ni) v *= i / ni;
      if (i > n - nf) v *= (n - i) / nf;
      c[i] = v;
    }
    c[n - 1] = 0;
  }
  return chs;
}

/** Turn `sec + over` seconds of steady sound into a seamless `sec` second loop (equal-power fold). */
export function fold(x, sec) {
  const n = Math.round(sec * SR), o = x.length - n, out = x.slice(0, n);
  for (let i = 0; i < o; i++) {
    const k = i / o * Math.PI / 2;
    out[i] = x[i] * Math.sin(k) + x[n + i] * Math.cos(k);
  }
  return out;
}

/** Scale a loop to an overall RMS, peaks rounded. No fades: it has to join up. */
export function level(x, rms, peak = 0.95) {
  let e = 0;
  for (let i = 0; i < x.length; i++) e += x[i] * x[i];
  const g = rms / Math.max(1e-6, Math.sqrt(e / x.length)), knee = peak * 0.6, room = peak - knee;
  for (let i = 0; i < x.length; i++) {
    const v = x[i] * g, a = Math.abs(v);
    x[i] = a > knee ? Math.sign(v) * (knee + room * Math.tanh((a - knee) / room)) : v;
  }
  return x;
}

/* ---------- added for the Card Shop ---------- */
/** struck bars and bells: partials = [[ratio, decay s, level], ...] */
export function ring(out, t, f, partials, amp = 1) { for (const [k, d, a] of partials) drop(out, t, f * k, f * k, 1, d, a * amp); }
/** a puff of noise through a filter that slides f0 -> f1 */
export function puff(out, r, t, amp, att, decay, f0, f1 = f0, q = 0.8, type = 'bp') {
  const n = Math.round((att + decay * 6) * SR), i0 = Math.round(t * SR), flt = new Svf(f0, q);
  for (let i = 0; i < n && i0 + i < out.length; i++) { const s = i / SR; if ((i & 15) === 0) flt.set(glide(f0, f1, s / (att + decay * 3)), q); flt.run(r() * 2 - 1); out[i0 + i] += flt[type] * amp * (s < att ? s / att : Math.exp(-(s - att) / decay)); }
}
/** a voice: a buzz at f(t) through three throats. say(t) -> [f1, f2, f3], a(t) level, breath 0..1 */
export function vox(r, dur, f, say, a, breath = 0.08) {
  const o = buf(dur), A = new Svf(700, 7), B = new Svf(1100, 8), C = new Svf(2600, 8), w = wander(r, 6, dur); let ph = r(), lp = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR; if ((i & 31) === 0) { const s = say(t); A.set(s[0], 7); B.set(s[1], 8); C.set(s[2], 8); }
    ph += f(t) * (1 + 0.006 * w(t)) / SR; ph -= Math.floor(ph); lp += ((ph * 2 - 1) - lp) * 0.35; const x = lp + (r() * 2 - 1) * breath;
    o[i] = (A.run(x) + 0.55 * B.run(x) + 0.22 * C.run(x) + 0.12 * lp) * a(t);
  }
  return o;
}
/** a small warm room round a dry sound: mono in, two channels out, `tail` seconds longer */
export function room(x, wet = 0.2, tail = 0.4) {
  const n = x.length + Math.round(tail * SR);
  return [0, 0.0009].map((off) => {
    const out = new Float32Array(n); for (let i = 0; i < x.length; i++) out[i] = x[i];
    const sum = new Float32Array(n);
    for (const d of [0.0297, 0.0371, 0.0411, 0.0437]) { const L = Math.round((d + off) * SR), b = new Float32Array(L); let p = 0, lp = 0; for (let i = 0; i < n; i++) { const y = b[p]; lp += (y - lp) * 0.45; b[p] = (i < x.length ? x[i] : 0) + lp * 0.74; p = p + 1 === L ? 0 : p + 1; sum[i] += y; } }
    for (const d of [0.005, 0.0017]) { const L = Math.round((d + off) * SR), b = new Float32Array(L); let p = 0; for (let i = 0; i < n; i++) { const y = b[p], v = sum[i] + y * 0.6; b[p] = v; sum[i] = y - v * 0.6; p = p + 1 === L ? 0 : p + 1; } }
    for (let i = 0; i < n; i++) out[i] += sum[i] * wet * 0.4; return out;
  });
}
