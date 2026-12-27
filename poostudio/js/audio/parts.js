// The parts every effect is put together from: wet, air, springs, struck bars, brass, knocks, and the owner's recordings bent a little.
// All of it plain arithmetic on samples (dsp.js). Copied from the site's puzzle game (poopuzzle/js/audio/sounds.js).
import { SR, Svf, TAU, bubble, buf, clamp, drop, each, glide, lerp, mix, noise, puff, rand, ring, smooth, sweep, wander } from './dsp.js';
import { clip } from './recordings.js';

export const flecks = (o, r, n, t0, spread, lo, hi, amp) => { for (let i = 0; i < n; i++) { const k = r() * r(); bubble(o, t0 + k * spread, glide(lo, hi, r()), amp * rand(r, .3, 1) * (1 - k * .7), rand(r, .3, 1.2), rand(r, .9, 1.6)); } };
/** wet, through a throat that changes size */
export function squelch(r, dur, f0, f1, f2, q = 4, wob = 45) {
  const x = noise(dur, r), w = wander(r, wob, dur), mid = rand(r, .35, .6), f = (t) => { const k = t / dur; return k < mid ? glide(f0, f1, k / mid) : glide(f1, f2, (k - mid) / (1 - mid)); };
  each(x, (i, t) => x[i] * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t / dur, 0, 1), .6)), 1.2) * (.55 + .45 * w(t)));
  const a = sweep(x.slice(), 'bp', f, q), b = sweep(x, 'bp', (t) => f(t) * 2.4, q * .8); return mix(a, b, .35);
}
export function whoosh(r, dur, lo, top, end, q = 1.4, at = .45) {
  const x = noise(dur, r), f = (t) => { const k = t / dur; return k < at ? glide(lo, top, k / at) : glide(top, end, (k - at) / (1 - at)); };
  sweep(x, 'bp', f, q); return each(x, (i, t) => x[i] * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t / dur, 0, 1), .8)), 1.5));
}
/** stretched rubber or a spring let go: a tone that wobbles in pitch as it dies */
export function boing(o, t0, f, { up = .5, wob = 13, depth = .3, decay = .18, amp = 1, speed = 4 } = {}) {
  const i0 = Math.round(t0 * SR), n = Math.min(o.length - i0, Math.round(decay * 7 * SR)); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, w = Math.sin(TAU * (wob * t + speed * t * t)); ph += TAU * f * (1 + up * Math.exp(-t / .045) + depth * w * Math.exp(-t / (decay * 1.8))) / SR; o[i0 + i] += amp * (Math.sin(ph) + .42 * Math.sin(2 * ph + w) + .2 * Math.sin(3 * ph + 1.5 * w)) * Math.exp(-t / decay) * smooth(t / .003); }
}
export const chime = (o, t, f, a = 1, d = .3) => ring(o, t, [[f, d, 1], [f * 2, d * .6, .25], [f * 3.93, d * .22, .16]], a, 1, .003);      // a wooden bar with a bell in it
export const mallet = (o, t, f, a = 1) => { ring(o, t, [[f, .13, 1], [f * 3.95, .035, .3]], a, 1, .002); drop(o, t, f * .5, f * .5, 1, .06, a * .3, .003); };
export const brassy = (o, r, t, f, d, a = 1) => { let ph = 0, p2 = 0; const i0 = Math.round(t * SR), q = new Svf(900, .9); for (let i = 0; i < d * SR && i0 + i < o.length; i++) { const s = i / SR, h = f * (1 - .03 * Math.exp(-s / .03)); ph += h / SR; p2 += h * 1.004 / SR; let y = 0; for (let k = 1; k < 9; k++) y += (Math.sin(TAU * k * ph) + .6 * Math.sin(TAU * k * p2)) / k * .4; if ((i & 15) === 0) q.set(500 + 2400 * smooth(s / .05) * (.5 + .5 * Math.exp(-s / .2)), .9); q.run(y); o[i0 + i] += a * q.lp * smooth(s / .015) * (1 - smooth((s - d + .07) / .07)); } };

export const KNOCK = {
  clay(o, r, t, k, a) { drop(o, t, 250 * k, 118 * k, .04, .03, a); puff(o, r, t, a * 1.1, .003, .02, 700 * k, 260, .7, 'lp'); },
  wood(o, r, t, k, a) { ring(o, t, [[415, .045, 1], [688, .036, .75], [1120, .022, .5], [1730, .012, .22]], a, k); drop(o, t, 230, 170, .03, .03, a * .5); puff(o, r, t, a * .5, .0015, .005, 1500, 900, 1); },
  tile(o, r, t, k, a) { ring(o, t, [[905, .07, .9], [1395, .1, .8], [2120, .05, .4]], a, k); drop(o, t, 330, 260, .02, .03, a * .7); puff(o, r, t, a * .4, .0015, .004, 1900, 1300, 1); },
  dirt(o, r, t, k, a) { drop(o, t, 190 * k, 88, .05, .038, a); puff(o, r, t, a * 1.3, .004, .03, 620 * k, 220, .7, 'lp'); },
};
/** a recording, played at a speed that slides from `a` to `b` and wavers a little: never twice the same bend */
export function bent(r, x, a, b, waver = .035) {
  const n = Math.ceil(x.length / Math.min(a, b) * 1.08) + 8, o = new Float32Array(n), w = wander(r, 7, n / SR + .1); let at = 0, i = 0;
  for (; i < n && at < x.length - 2; i++) { const k = at | 0, f = at - k; o[i] = x[k] + (x[k + 1] - x[k]) * f; at += lerp(a, b, at / x.length) * (1 + waver * w(i / SR)); }
  return o.subarray(0, i);
}
/** a made one: two cheeks (a pulse with round corners) that flap at `f(k)` through two resonances. For squeaks, for tails, and for when a recording is missing. */
export function parp(r, dur, f, { lo = 620, hi = 1350, rough = .05, breath = .12 } = {}) {
  const x = buf(dur), A = new Svf(lo, 2), B = new Svf(hi, 3), w = wander(r, 22, dur + .1); let ph = r(), hit = 1;
  for (let i = 0; i < x.length; i++) { const t = i / SR, k = t / dur; ph += f(k) * (1 + rough * w(t)) / SR; if (ph >= 1) { ph -= 1; hit = 1 + rough * 5 * (r() - .5); } const p = ph, y = (p < .36 ? Math.sin(Math.PI * p / .36) : -.5625 * Math.sin(Math.PI * (p - .36) / .64)) * hit + (r() * 2 - 1) * breath; A.run(y); B.run(y); x[i] = (y * .4 + A.bp + B.bp * .6) * smooth(k / .06) * (1 - smooth((k - .7) / .3)); }
  return x;
}
/** a trombone with its hat over it: "wah", sagging */
export function wah(o, r, t, f, d) { const x = buf(d + .05); brassy(x, r, 0, f, d, 1); let k = 0; sweep(x, 'lp', (s) => 380 + 1500 * Math.pow(Math.sin(Math.PI * clamp(s / d, 0, 1)), 1.5), 1.6); const y = bent(r, x, 1, .93, 0); for (const v of y) k = Math.max(k, Math.abs(v)); mix(o, y, .8 / Math.max(.05, k), t); }

/** put a recording into `o` at time t, at a loudness g (RMS), played at speed v sliding to v * slide. False if it is not here. */
export function put(o, r, name, v, g, t = .004, slide = 1) {
  const x = clip(name); if (!x) return false; const y = bent(r, x, v, v * slide); let e = 0; for (const q of y) e += q * q; mix(o, y, g / Math.sqrt(e / y.length + 1e-9), t); return true;
}
