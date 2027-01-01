// The small things sounds are put together from: a squelch, a whoosh, a boing, a chime, a mallet, a brass note, a knock on each kind of stuff. Used by sounds.js and toysounds.js.
import { SR, Svf, TAU, bubble, clamp, drop, each, glide, mix, noise, puff, rand, ring, smooth, sweep, wander } from './dsp.js';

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
  soap(o, r, t, k, a) { drop(o, t, 330 * k, 190 * k, .03, .024, a); drop(o, t + .008, 640 * k, 1150 * k, .05, .02, a * .5, .008); puff(o, r, t, a * .8, .003, .014, 700 * k, 450, .8, 'lp'); },
  card(o, r, t, k, a) { ring(o, t, [[152, .05, .8], [236, .045, 1], [347, .03, .6], [540, .016, .35]], a, k, .002); puff(o, r, t, a * 1.5, .002, .022, 520 * k, 330, .9); },
  wood(o, r, t, k, a) { ring(o, t, [[415, .045, 1], [688, .036, .75], [1120, .022, .5], [1730, .012, .22]], a, k); drop(o, t, 230, 170, .03, .03, a * .5); puff(o, r, t, a * .5, .0015, .005, 1500, 900, 1); },
  glass(o, r, t, k, a) { ring(o, t, [[1870, .16, .6], [2790, .2, .5], [4080, .09, .28], [1210, .05, .3]], a, k); drop(o, t, 520, 430, .02, .012, a * .3); },
  tile(o, r, t, k, a) { ring(o, t, [[905, .07, .9], [1395, .1, .8], [2120, .05, .4]], a, k); drop(o, t, 330, 260, .02, .03, a * .7); puff(o, r, t, a * .4, .0015, .004, 1900, 1300, 1); },
  iron(o, r, t, k, a) { for (const d of [1, 1.006]) ring(o, t, [[247, .3, .5], [412, .42, .7], [655, .3, .5], [981, .2, .36], [1433, .12, .22]], a * .6, k * d); drop(o, t, 180, 110, .03, .035, a * .8); puff(o, r, t, a * .5, .0015, .006, 1300, 800, 1); },
  rubber(o, r, t, k, a) { boing(o, t, 165 * k, { up: .7, wob: 12, depth: .28, decay: .13, amp: a }); puff(o, r, t, a * .4, .003, .01, 600, 300, .8, 'lp'); },
  dirt(o, r, t, k, a) { drop(o, t, 190 * k, 88, .05, .038, a); puff(o, r, t, a * 1.3, .004, .03, 620 * k, 220, .7, 'lp'); },
  poo(o, r, t, k, a) { drop(o, t, 260 * k, 120, .04, .03, a); mix(o, squelch(r, .09, 900, 380, 620), a * 1.6, t); },
};
export const clack = (o, r, t, k, a) => { ring(o, t, [[980, .016, 1], [1490, .012, .7], [2330, .007, .35]], a, k, .0018); drop(o, t, 420 * k, 300 * k, .02, .014, a * .55); };
