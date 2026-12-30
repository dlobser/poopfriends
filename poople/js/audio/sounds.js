// Every effect in the game, as samples. Each function takes (r, step, take) and returns channels (one, or two) at dsp.js's SR; the dice are thrown
// inside, so another call is another take. SOUNDS[name] = [function, takes, steps]. The tools at the top, flush, stroke and the voices are copies from
// Round the Bend (poodrain/js/audio/sounds.js), and the farts in it are the owner's recordings (recordings.js) with synthesis round them.
import { SR, Svf, TAU, bubble, buf, clamp, drop, each, finish, glide, lerp, mix, noise, puff, rand, ring, smooth, soften, sweep, wander } from './dsp.js';
import { VOICES, WHO } from './voice.js';
import { clip } from './recordings.js';

const flecks = (o, r, n, t0, spread, lo, hi, amp) => { for (let i = 0; i < n; i++) { const k = r() * r(); bubble(o, t0 + k * spread, glide(lo, hi, r()), amp * rand(r, .3, 1) * (1 - k * .7), rand(r, .3, 1.2), rand(r, .9, 1.6)); } };
/** wet, through a throat that changes size */
function squelch(r, dur, f0, f1, f2, q = 4, wob = 45) {
  const x = noise(dur, r), w = wander(r, wob, dur), mid = rand(r, .35, .6), f = (t) => { const k = t / dur; return k < mid ? glide(f0, f1, k / mid) : glide(f1, f2, (k - mid) / (1 - mid)); };
  each(x, (i, t) => x[i] * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t / dur, 0, 1), .6)), 1.2) * (.55 + .45 * w(t)));
  const a = sweep(x.slice(), 'bp', f, q), b = sweep(x, 'bp', (t) => f(t) * 2.4, q * .8); return mix(a, b, .35);
}
function whoosh(r, dur, lo, top, end, q = 1.4, at = .45) {
  const x = noise(dur, r), f = (t) => { const k = t / dur; return k < at ? glide(lo, top, k / at) : glide(top, end, (k - at) / (1 - at)); };
  sweep(x, 'bp', f, q); return each(x, (i, t) => x[i] * Math.pow(Math.sin(Math.PI * Math.pow(clamp(t / dur, 0, 1), .8)), 1.5));
}
const chime = (o, t, f, a = 1, d = .3) => ring(o, t, [[f, d, 1], [f * 2, d * .6, .25], [f * 3.93, d * .22, .16]], a, 1, .003);      // a wooden bar with a bell in it
const mallet = (o, t, f, a = 1) => { ring(o, t, [[f, .13, 1], [f * 3.95, .035, .3]], a, 1, .002); drop(o, t, f * .5, f * .5, 1, .06, a * .3, .003); };


// ---------------------------------------------------------------- small knocks the rest is made of
const KNOCK = {
  clay(o, r, t, k, a) { drop(o, t, 250 * k, 118 * k, .04, .03, a); puff(o, r, t, a * 1.1, .003, .02, 700 * k, 260, .7, 'lp'); },
  wood(o, r, t, k, a) { ring(o, t, [[415, .045, 1], [688, .036, .75], [1120, .022, .5], [1730, .012, .22]], a, k); drop(o, t, 230, 170, .03, .03, a * .5); puff(o, r, t, a * .5, .0015, .005, 1500, 900, 1); },
  tile(o, r, t, k, a) { ring(o, t, [[905, .07, .9], [1395, .1, .8], [2120, .05, .4]], a, k); drop(o, t, 330, 260, .02, .03, a * .7); puff(o, r, t, a * .4, .0015, .004, 1900, 1300, 1); },
  dirt(o, r, t, k, a) { drop(o, t, 190 * k, 88, .05, .038, a); puff(o, r, t, a * 1.3, .004, .03, 620 * k, 220, .7, 'lp'); },
};

// ---------------------------------------------------------------- what is sent: a fart. step 0 a squeak .. 4 a ripper
/** which recordings a fart of that strength is made of, and how fast they are played: [name, slowest, fastest] */
export const STROKE = { 1: [['deep-wet-3', 1.2, 1.4], ['fart-4b', 1.1, 1.3]], 4: [['thunder-4', .82, .95], ['splatter', .84, .96]], 2: [['fart-4b', .92, 1.12], ['thunder-2', .98, 1.2], ['deep-wet-3', 1.1, 1.32]], 3: [['thunder-4', .9, 1.08], ['splatter', .88, 1.06], ['deep-wet-1', .95, 1.12]] };
/** a recording, played at a speed that slides from `a` to `b` and wavers a little: never twice the same bend */
function bent(r, x, a, b, waver = .035) {
  const n = Math.ceil(x.length / Math.min(a, b) * 1.08) + 8, o = new Float32Array(n), w = wander(r, 7, n / SR + .1); let at = 0, i = 0;
  for (; i < n && at < x.length - 2; i++) { const k = at | 0, f = at - k; o[i] = x[k] + (x[k + 1] - x[k]) * f; at += lerp(a, b, at / x.length) * (1 + waver * w(i / SR)); }
  return o.subarray(0, i);
}
/** a made one: two cheeks (a pulse with round corners) that flap at `f(k)` through two resonances. For squeaks, for tails, and for when a recording is missing. */
function parp(r, dur, f, { lo = 620, hi = 1350, rough = .05, breath = .12 } = {}) {
  const x = buf(dur), A = new Svf(lo, 2), B = new Svf(hi, 3), w = wander(r, 22, dur + .1); let ph = r(), hit = 1;
  for (let i = 0; i < x.length; i++) { const t = i / SR, k = t / dur; ph += f(k) * (1 + rough * w(t)) / SR; if (ph >= 1) { ph -= 1; hit = 1 + rough * 5 * (r() - .5); } const p = ph, y = (p < .36 ? Math.sin(Math.PI * p / .36) : -.5625 * Math.sin(Math.PI * (p - .36) / .64)) * hit + (r() * 2 - 1) * breath; A.run(y); B.run(y); x[i] = (y * .4 + A.bp + B.bp * .6) * smooth(k / .06) * (1 - smooth((k - .7) / .3)); }
  return x;
}
function stroke(r, s, take = 0) {
  const list = STROKE[s] || STROKE[2], [name, lo, hi] = list[take % list.length], x = clip(name), v = rand(r, lo, hi), up = rand(r, .9, 1.12), o = buf([.55, .75, 1.15, 1.75, 2.2][s]), base = [215, 150, 118, 98, 80][s] * rand(r, .92, 1.1);
  if (x) { const y = bent(r, x, v, v * up); let e = 0; for (const q of y) e += q * q; mix(o, y, .16 / Math.sqrt(e / y.length + 1e-9), .004); }
  else mix(o, parp(r, [.18, .3, .5, .8, 1.15][s] * rand(r, .85, 1.15), (k) => base * lerp(1.1, .8 + .3 * r() * .2, k) * (1 + .25 * smooth((k - .75) / .25)), { rough: .05 + .03 * s }), .3, .004);
  const L = x ? Math.min(o.length / SR - .1, x.length / SR / v) : .5;
  if (s === 0) { const f = rand(r, 330, 560), b = rand(r, 1.15, 1.7); mix(o, parp(r, rand(r, .09, .17), (k) => f * lerp(1, b, smooth(k)), { lo: 900, hi: 2100, rough: .03, breath: .05 }), .2, rand(r, 0, .05)); }          // the squeak itself
  puff(o, r, 0, [.05, .12, .2, .3, .4][s], .004, .03 + .012 * s, 900, 300, .7, 'lp'); drop(o, .001, 165 - 14 * s, 62, .06, .04 + .015 * s, [.05, .12, .22, .34, .46][s], .004);         // the push behind it
  mix(o, squelch(r, .1 + .03 * s, 1300, 420, 820, 3.5, 30), [.1, .16, .22, .3, .34][s], .01);
  if (s > 1) mix(o, whoosh(r, .32 + .1 * s, 380, 900 + 260 * s, 340, 1.3, .3), [0, 0, .14, .22, .3][s], .03);                                             // and off it goes
  if (s > 0 && r() < .45) { const f = base * rand(r, 1.5, 2.3), d = rand(r, .07, .13), up2 = rand(r, 1.1, 1.6); mix(o, parp(r, d, (k) => f * lerp(1, up2, k), { lo: 760, hi: 1700, rough: .04 }), rand(r, .07, .13), clamp(L + rand(r, .03, .1), 0, o.length / SR - d - .03)); }     // an afterthought
  return finish(o.subarray(0, Math.min(o.length, Math.ceil((L + .36) * SR))).slice(), [.12, .14, .165, .19, .22][s], [.58, .62, .68, .74, .78][s], [.06, .08, .12, .16, .2][s]);
}

// ---------------------------------------------------------------- small tools
function splat(r, s) { const o = buf([.34, .5, .85][s]), k = [1.5, 1, .72][s] * rand(r, .92, 1.08); puff(o, r, 0, 1.3, .0025, [.014, .024, .045][s], 1900 * k, 420 * k, .8); drop(o, 0, 210 * k, 82 * k, .05, .035 / k, .8, .003); mix(o, squelch(r, [.1, .17, .32][s], 1300 * k, 420 * k, 760 * k, 3.6, 30), 1.5, .012); flecks(o, r, [3, 7, 14][s], .06, [.16, .28, .5][s], 480 * k, 1700 * k, .3); return finish(o, [.11, .15, .18][s], .68, .07)[0]; }
/** the same into both ears, the right one a hair later: [L, R] */
const both = (sec, fn) => { const L = buf(sec), R = buf(sec); fn(L, 0, 1); fn(R, .002, -1); return [L, R]; };

const PENTA = [0, 2, 4, 7, 9], up = (n, base = 261.63) => base * Math.pow(2, Math.floor(n / 5) + PENTA[n % 5] / 12), tada = (o, d, l, t0 = 0) => l.forEach(([t, f, a = .8]) => { mallet(o, t0 + t + d, f, a); chime(o, t0 + t + d, f * 2, a * .4, .35); });
export const SOUNDS = {
  // ---- the dice: clay on wood
  shake: [(r) => { const o = buf(.5); for (let i = 0; i < 7; i++) KNOCK.clay(o, r, .02 + i * .055 + rand(r, 0, .02), rand(r, 1.1, 1.7), rand(r, .3, .7)); return finish(o, .06, .4, .05); }, 4, 1],
  land: [(r) => { const o = buf(.26); KNOCK.wood(o, r, 0, rand(r, .7, 1), .8); KNOCK.clay(o, r, 0, rand(r, .8, 1.1), .9); KNOCK.clay(o, r, rand(r, .06, .09), 1.3, .3); return finish(o, .09, .54, .05); }, 6, 1],
  aside: [(r) => { const o = buf(.3); KNOCK.wood(o, r, 0, 1.2, .5); KNOCK.wood(o, r, .09, 1.35, .4); return finish(o, .05, .34, .05); }, 3, 1],
  // ---- the stack: every lump a plop, and the higher it is the higher it sounds
  lump: [(r, s) => { const o = buf(.24), f = up(s, 220); bubble(o, 0, f * rand(r, .98, 1.02), 1, 1.35, 2); drop(o, 0, f * .9, f * .5, .04, .03, .5, .003); mix(o, squelch(r, .06, 900 + 90 * s, 400, 700, 3, 30), .25); return finish(o, .06, .4, .05); }, 3, 12],
  bank: [(r, s) => { const o = buf(.24); mallet(o, 0, up(s, 392), .7); bubble(o, 0, up(s, 196), .5, 1.3, 1.8); return finish(o, .05, .34, .06); }, 1, 10],
  plop: [(r) => { const o = buf(.4); for (let i = 0; i < 4; i++) bubble(o, i * .07, rand(r, 200, 420), .8, 1.5, 2.2); return finish(o, .07, .42, .05); }, 3, 1],
  splat: [(r) => [splat(r, 1)], 5, 1],
  eat: [(r) => { const o = buf(.85); for (let i = 0; i < 5; i++) { mix(o, squelch(r, .1, 1600, 600, 1200, 4, 40), 1, i * .15); KNOCK.clay(o, r, i * .15, 1.5, .4); } return finish(o, .08, .46, .06); }, 2, 1],
  swat: [(r) => { const o = buf(1.5); for (const t of [.15, .55, .95, 1.25]) { mix(o, whoosh(r, .14, 500, 2200, 900, 1, .6), 1, t - .1); puff(o, r, t, 1.4, .0025, .02, 1500, 500, .8); KNOCK.tile(o, r, t, .8, .5); } return finish(o, .09, .56, .08); }, 2, 1],
  // ---- a gamble: a question; a drum roll that swells; and what came of it
  offer: [(r, s) => finish(both(1.1, (o, d) => tada(o, d, [[[0, 392], [.13, 466.16], [.26, 554.37], [.42, 659.26, .9]], [[0, 261.63], [.13, 329.63], [.26, 392], [.42, 466.16, .9]], [[0, 659.26], [.08, 622.25], [.16, 659.26], [.24, 622.25], [.4, 466.16, .9]], [[0, 392], [.1, 493.88], [.2, 587.33], [.3, 698.46], [.42, 830.61, .9]]][s])), .1, .56, .2), 1, 4],
  drum: [(r) => finish(both(1.7, (o, d) => { for (let t = 0, i = 0; t < 1.58; i++) { const k = t / 1.58, a = .12 + .7 * k * k; puff(o, r, t + d, a, .003, .022, 1500, 700, .7); drop(o, t + d, 190, 130, .03, .035, a * (i % 2 ? .8 : 1), .003); t += lerp(.075, .052, k); } }), .09, .6, .05), 2, 1],
  won: [(r, s) => finish(both(1.9, (o, d) => { tada(o, d, [[0, 523.25], [.1, 659.26], [.2, 783.99], [.32, 1046.5, 1]]); for (const f of [523.25, 659.26, 783.99]) mallet(o, .5 + d, f, .6); if (s) tada(o, d, [[.62, 1174.66], [.72, 1318.51], [.84, 1567.98, 1]]); drop(o, .32 + d, 196, 98, .08, .1, .8, .004); }), .14, .68, .3), 1, 2],
  set: [(r, s) => { const o = buf([.7, .9, 1.2][s]); tada(o, 0, [[0, 392], [.09, 523.25], [.18, 659.26], [.28, 783.99], [.38, 1046.5]].slice(0, 3 + s)); return finish(o, .1, .56, .15); }, 1, 3],
  clean: [(r) => finish(both(1.1, (o, d) => { mix(o, whoosh(r, .5, 500, 2600, 1200, 1, .6), .5, d); tada(o, d, [[.1, 783.99], [.2, 1046.5], [.3, 1318.51], [.42, 1567.98]]); }), .1, .56, .2), 1, 1],
  scoop: [(r) => { const o = buf(.55); mix(o, squelch(r, .4, 260, 900, 1600, 4, 24), 1.2); bubble(o, .38, 420, .9, 1.7, 2); return finish(o, .1, .52, .08); }, 2, 1],
  // ---- it is coming down. step: how much of it
  uhoh: [(r, s) => { const o = buf(.75), w = wander(r, 9, 1); let ph = 0; for (let i = 0; i < o.length; i++) { const k = i / o.length; ph += glide([420, 330][s], [330, 170][s], k) * (1 + .05 * w(i / SR)) / SR; o[i] = Math.sin(TAU * ph + .8 * Math.sin(TAU * ph)) * .5 * smooth(k / .05) * (1 - smooth((k - .6) / .4)); } return finish(o, .08, .46, .08); }, 2, 2],
  poople: [(r, s, take) => { const o = buf([1, 1.9, 2.7][s]); mix(o, stroke(r, [1, 3, 4][s], take)[0], 1, .02); if (s) { for (let i = 0; i < [0, 7, 15][s]; i++) mix(o, splat(r, i % 3 === 0 ? 2 : 1), rand(r, .3, .7), rand(r, .2, [0, .9, 1.7][s])); drop(o, .1, 130, 44, .07, .12, 1, .004); KNOCK.tile(o, r, .12, .55, .7); } return finish(o, [.12, .18, .2][s], [.6, .74, .78][s], .15); }, 3, 3],
  // ---- the game
  turn: [(r) => { const o = buf(.4); mallet(o, 0, 523.25, .6); mallet(o, .1, 392, .6); return finish(o, .05, .32, .08); }, 1, 1],
  keep: [(r) => { const o = buf(.8); tada(o, 0, [[0, 392], [.1, 587.33], [.22, 783.99]]); return finish(o, .08, .46, .15); }, 1, 1],
  last: [(r) => finish(both(1.6, (o, d) => { for (const t of [0, .42, .84]) { chime(o, t + d, 1046.5, .8, .5); chime(o, t + d, 1318.51, .4, .4); } }), .1, .5, .3), 1, 1],
  dry: [(r) => { const o = buf(.16); mix(o, parp(r, .07, (k) => 520 * lerp(1, 1.4, k), { lo: 1200, hi: 2400, breath: .5 }), .5); return finish(o, .03, .2, .03); }, 3, 1],
  // ---- voices: step = the friend
  ...Object.fromEntries(['cheer', 'groan', 'laugh'].map((v) => [v, [VOICES[v], 2, WHO.length]])),
  // ---- the menus
  click: [(r) => { const o = buf(.1); bubble(o, 0, 520, 1, .9, 1.3); return finish(o, .07, .4, .03); }, 1, 1],
};
/** sounds made with recordings: they wait for them */
export const RECORDED = new Set(['poople']);
export const ANIMALS = WHO, VOICED = ['cheer', 'groan', 'laugh'];
