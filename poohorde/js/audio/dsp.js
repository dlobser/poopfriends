// Building blocks for the synthesis: plain arithmetic on Float32Arrays, no Web Audio, so the same code runs in the worker,
// on the page and under node. `r` is always a function returning 0..1.
// Started as a copy of poofighter/js/audio/dsp.js (Svf, wander, glide, bubble, loudest, finish, fold). Changed for this game:
// 48 kHz, no attack shorter than 1.5 ms anywhere, and every sound leaves through soften(), which holds the largest step from
// one sample to the next under STEP. A click is a step; so there are none.
export const SR = 48000, TAU = Math.PI * 2;
/** the largest sample-to-sample step a finished sound may have (the rule is 0.15; this leaves room for playing it faster) */
export const STEP = 0.105;
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const rand = (r, lo, hi) => lo + (hi - lo) * r();
export const glide = (a, b, t) => a * Math.pow(b / a, clamp(t, 0, 1));
export const buf = (sec) => new Float32Array(Math.max(1, Math.round(sec * SR)));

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

/** State-variable filter (trapezoidal): stays calm when the cutoff is swept fast. */
export class Svf {
  constructor(f = 1000, q = 1) { this.a = 0; this.b = 0; this.lp = 0; this.bp = 0; this.hp = 0; this.set(f, q); }
  set(f, q) {
    const g = Math.tan(Math.PI * clamp(f, 10, SR * 0.45) / SR), k = 1 / q;
    this.k = k; this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  run(x) {
    const v3 = x - this.b, v1 = this.a1 * this.a + this.a2 * v3, v2 = this.b + this.a2 * this.a + this.a3 * v3;
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b;
    this.lp = v2; this.bp = v1 * this.k; this.hp = x - this.k * v1 - v2;
    return this.bp;
  }
}

/** Smooth random curve in -1..1, sampled at t seconds; wrap makes it repeat after `seconds` */
export function wander(r, rate, seconds, wrap = false) {
  const n = Math.max(2, Math.ceil(seconds * rate) + (wrap ? 0 : 2)), p = new Float32Array(n);
  for (let i = 0; i < n; i++) p[i] = r() * 2 - 1;
  const k = wrap ? n / seconds : rate;
  return (t) => { const u = t * k, i = Math.floor(u); return lerp(p[((i % n) + n) % n], p[(((i + 1) % n) + n) % n], smooth(u - i)); };
}

export function each(out, fn) { for (let i = 0; i < out.length; i++) out[i] = fn(i, i / SR); return out; }
export function mix(out, src, gain = 1, at = 0) {
  const o = Math.round(at * SR);
  for (let i = 0; i < src.length && i + o < out.length; i++) out[i + o] += src[i] * gain;
  return out;
}

/** a tone sliding f0 -> f1 in `slide` seconds while it dies away. The start is a raised cosine of `att` seconds. */
export function drop(out, t, f0, f1, slide, decay, amp, att = 0.002) {
  const i0 = Math.round(t * SR), n = Math.min(out.length - i0, Math.round((att + decay * 7) * SR));
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const s = i / SR;
    ph += TAU * glide(f0, f1, s / slide) / SR;
    out[i0 + i] += amp * Math.sin(ph) * Math.exp(-s / decay) * smooth(s / att);
  }
}
/** a struck thing: partials [Hz, seconds to 1/e, loudness] */
export function ring(out, t, partials, amp = 1, k = 1, att = 0.0015) { for (const [f, d, a] of partials) drop(out, t, f * k, f * k, 1, d, a * amp, att); }

/** An air bubble in liquid (van den Doel): a decaying sine whose pitch rises as it nears the surface. */
export function bubble(out, t, f, amp, rise = 0.6, decay = 1) {
  const d = (0.13 * f + 0.0072 * Math.pow(f, 1.5)) * 0.55 / decay, i0 = Math.round(t * SR), n = Math.min(out.length - i0, Math.round(Math.min(0.6, 7 / d) * SR));
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const s = i / SR, e = Math.exp(-d * s) * smooth((n - i) / (n * 0.5));       // (big bubbles ring longer than there is room for: they must still end at nothing)
    ph += TAU * Math.min(f * (1 + rise * 1.5 * (1 - e)), 9000) / SR;
    out[i0 + i] += amp * Math.sin(ph) * e * smooth(s / 0.002);
  }
}

/** A puff of filtered noise. f0 -> f1 over its life, attack a raised cosine, then an exponential fall. */
export function puff(out, r, t, amp, att, decay, f0, f1 = f0, q = 0.8, type = 'bp') {
  const i0 = Math.round(t * SR), n = Math.min(out.length - i0, Math.round((att + decay * 6) * SR)), flt = new Svf(f0, q), life = att + decay * 3;
  att = Math.max(att, 0.0015);
  for (let i = -48; i < n; i++) {
    const s = Math.max(0, i / SR);
    if ((i & 15) === 0) flt.set(glide(f0, f1, s / life), q);
    flt.run(r() * 2 - 1);
    if (i >= 0) out[i0 + i] += amp * flt[type] * smooth(s / att) * Math.exp(-Math.max(0, s - att) / decay);
  }
}

export function noise(sec, r) { const o = buf(sec); for (let i = 0; i < o.length; i++) o[i] = r() * 2 - 1; return o; }
/** Filter in place with a moving cutoff: 'lp' | 'bp' | 'hp'; f may be a number or f(t) */
export function sweep(out, type, f, q) {
  const flt = new Svf(typeof f === 'number' ? f : f(0), q);
  for (let i = 0; i < out.length; i++) {
    if (typeof f !== 'number' && (i & 15) === 0) flt.set(f(i / SR), q);
    flt.run(out[i]); out[i] = flt[type];
  }
  return out;
}
export function drive(out, k) { const g = 1 / Math.tanh(k); for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i] * k) * g; return out; }

/** Loudest 40 ms as RMS, with the bass (under 250 Hz) counting for little: near enough how loud a short sound seems. */
export function loudest(ch, sr = SR) {
  const w = Math.round(0.04 * sr), v = new Float32Array(ch.length), k = 1 - Math.exp(-TAU * 250 / sr);
  let e = 0, m = 0, lp = 0;
  for (let i = 0; i < ch.length; i++) { lp += (ch[i] - lp) * k; v[i] = ch[i] - lp; e += v[i] * v[i]; if (i >= w) e -= v[i - w] * v[i - w]; if (e > m) m = e; }
  return Math.sqrt(m / Math.min(w, ch.length));
}

/** Hold every step from sample to sample under `max`: where the top of a sound is too steep, its treble is turned down there, with a gain
 *  that moves smoothly and starts before the steep place. */
export function soften(c, max = STEP) {
  const n = c.length, w = 96;       // 2 ms either side
  for (let pass = 0; pass < 8; pass++) {
    const g = new Float32Array(n).fill(1); let any = false;
    for (let i = 1; i < n; i++) { const d = Math.abs(c[i] - c[i - 1]); if (d > max) { any = true; g[i] = Math.pow(max / d, 1.25) * 0.98; } }
    if (!any) return c;
    // the smallest gain nearby (van Herk would be quicker; the windows are short), then a running mean
    const lo = new Float32Array(n), dq = new Int32Array(n); let h = 0, t = 0;
    for (let i = 0; i < n + w; i++) { if (i < n) { while (t > h && g[dq[t - 1]] >= g[i]) t--; dq[t++] = i; } const j = i - w; if (j >= 0) { while (dq[h] < j - w) h++; lo[j] = g[dq[h]]; } }
    let s = 0; const at = (i) => lo[clamp(i, 0, n - 1)], m = w >> 1;
    for (let i = -m; i <= m; i++) s += at(i);
    const whole = pass > 5, k = 1 - Math.exp(-TAU * 700 / SR); let low = 0;
    for (let i = 0; i < n; i++) { const e = s / (2 * m + 1); low += (c[i] - low) * k; c[i] = whole ? c[i] * e : low + (c[i] - low) * e; s += at(i + m + 1) - at(i - m); }
  }
  let worst = 0; for (let i = 1; i < n; i++) worst = Math.max(worst, Math.abs(c[i] - c[i - 1]));
  if (worst > max) for (let i = 0; i < n; i++) c[i] *= max / worst;
  return c;
}

/** Bring to a loudness, round off peaks, take out DC, fade both ends, no steep steps. */
export function finish(chs, rms = 0.16, peak = 0.7, fadeOut = 0.03) {
  if (!Array.isArray(chs)) chs = [chs];
  for (const c of chs) { let x1 = 0, y = 0; for (let i = 0; i < c.length; i++) { const x = c[i]; y = x - x1 + 0.9977 * y; x1 = x; c[i] = y; } }
  const m = Math.max(1e-6, ...chs.map((c) => loudest(c))), g = rms / m, knee = peak * 0.55, room = peak - knee;
  for (const c of chs) {
    const n = c.length, nf = Math.min(n, Math.round(fadeOut * SR)), ni = Math.min(n, 72);
    for (let i = 0; i < n; i++) {
      let v = c[i] * g; const a = Math.abs(v);
      if (a > knee) v = Math.sign(v) * (knee + room * Math.tanh((a - knee) / room));
      if (i < ni) v *= smooth(i / ni);
      if (i >= n - nf) v *= smooth((n - 1 - i) / nf);
      c[i] = v;
    }
    soften(c); c[0] = c[n - 1] = 0;
  }
  return chs;
}

/** `sec + over` seconds of steady sound -> a seamless loop of `sec` seconds, at a loudness */
export function loop(x, sec, rms = 0.12) {
  const n = Math.round(sec * SR), o = x.length - n, out = x.slice(0, n);
  for (let i = 0; i < o; i++) { const k = i / o * Math.PI / 2; out[i] = x[i] * Math.sin(k) + x[n + i] * Math.cos(k); }
  let e = 0; for (const v of out) e += v * v; const g = rms / Math.max(1e-6, Math.sqrt(e / n));
  for (let i = 0; i < n; i++) out[i] = 0.7 * Math.tanh(out[i] * g / 0.7);
  return [out];
}

/** The click check. steps: how many sample-to-sample steps over `limit`; worst: the biggest of them; ends: how far from silence it begins and ends;
 *  lone: the sharpest corner compared with the 6 ms round it (a real click in the middle of a quiet passage scores 30 and more). */
export function clicks(chs, limit = 0.15, sr = SR) {
  let steps = 0, worst = 0, lone = 0, peak = 0, ends = 0; const w = Math.round(0.003 * sr);
  for (const c of chs) {
    const n = c.length, d2 = new Float32Array(n); ends = Math.max(ends, Math.abs(c[0]), Math.abs(c[n - 1]));
    for (let i = 1; i < n; i++) { const d = Math.abs(c[i] - c[i - 1]); if (d > limit) steps++; if (d > worst) worst = d; const a = Math.abs(c[i]); if (a > peak) peak = a; if (i > 1) d2[i] = Math.abs(c[i] - 2 * c[i - 1] + c[i - 2]); }
    let s = 0; for (let i = 0; i < Math.min(n, 2 * w); i++) s += d2[i] * d2[i];
    for (let i = w; i < n - w; i++) { if (d2[i] > 0.01) lone = Math.max(lone, d2[i] / Math.sqrt(Math.max(0, s - d2[i] * d2[i]) / (2 * w) + 1e-7)); if (i + w < n) s += d2[i + w] * d2[i + w] - d2[i - w] * d2[i - w]; }
  }
  return { steps, worst, lone, peak, ends };
}
