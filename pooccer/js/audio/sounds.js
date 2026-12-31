// Every effect in the game, as samples. Each function takes (r, step, take) and returns channels (one, or two) at dsp.js's SR; the dice are thrown inside, so another
// call is another take. SOUNDS[name] = [function, takes, steps]. The instruments of the band (kit.js) are in the same larder. The tools at the top, flush and the
// voices are copies from Bowl Patrol and Round the Bend; whatever is made of the owner's recordings (recordings.js) says so in RECORDED.
// Everything with a pitch is in F, the key of the tune (score.js): index.js moves it along when the tune moves up.
import { SR, Svf, TAU, bubble, buf, clamp, drop, each, finish, glide, lerp, loop, mix, noise, puff, rand, ring, smooth, soften, sweep, wander } from './dsp.js';
import { VOICES, WHO, speak, line } from './voice.js';
import { clip } from './recordings.js';
import { KIT } from './kit.js';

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
const chime = (o, t, f, a = 1, d = .3) => ring(o, t, [[f, d, 1], [f * 2, d * .6, .25], [f * 3.93, d * .22, .16]], a, 1, .003);
const mallet = (o, t, f, a = 1) => { ring(o, t, [[f, .13, 1], [f * 3.95, .035, .3]], a, 1, .002); drop(o, t, f * .5, f * .5, 1, .06, a * .3, .003); };
const note = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clay = (o, r, t, k, a) => { drop(o, t, 250 * k, 118 * k, .04, .03, a); puff(o, r, t, a * 1.1, .003, .02, 700 * k, 260, .7, 'lp'); };
const wood = (o, r, t, k, a) => { ring(o, t, [[415, .045, 1], [688, .036, .75], [1120, .022, .5], [1730, .012, .22]], a, k); drop(o, t, 230, 170, .03, .03, a * .5); puff(o, r, t, a * .5, .0015, .005, 1500, 900, 1); };
const tile = (o, r, t, k, a) => { ring(o, t, [[905, .07, .9], [1395, .1, .8], [2120, .05, .4]], a, k); drop(o, t, 330, 260, .02, .03, a * .7); puff(o, r, t, a * .4, .0015, .004, 1900, 1300, 1); };

/** 0 a sip, 1 a proper one, 2 the lot: the plug comes out, a rush goes round faster and faster, it is swallowed in glugs that come down the chord of F */
function flush(r, step) {
  const dur = [1.25, 1.75, 2.3][step], L = buf(dur), R = buf(dur), wob = wander(r, 10, dur), end = [.62, .92, 1.25][step], u = end / 1.5, turn = (t) => (.9 * t + 1.35 * t * t / u) * (1.1 - .1 * u);
  for (const o of [L, R]) { drop(o, 0, 300, 640, .05, .035, .9, .003); bubble(o, .035, 240, .8, 1.6, 2.6); }
  const body = (t) => smooth((t - .03) / (.26 * u)) * (1 - smooth((t - end * .82) / (.5 * u + .08))) * (.7 + .4 * smooth((t - .3 * u) / u)), mid = (t) => t < .5 * u ? glide(420, 1350, t / (.5 * u)) : glide(1350, 260, (t - .5 * u) / (end * .9));
  for (const [c, side] of [[L, 1], [R, -1]]) {
    const wide = new Svf(800, .7), whirl = new Svf(900, 5), low = new Svf(200, 1), hiss = new Svf(3400, .8), n1 = Math.min(c.length, (end + .8) * SR);
    for (let i = 0; i < n1; i++) {
      const t = i / SR, ph = TAU * turn(Math.min(t, end * 1.5)), round = Math.sin(ph) * side; if ((i & 15) === 0) { const f = mid(t); wide.set(f, .75); whirl.set(f * 1.45 * (1 + .24 * Math.sin(ph + 1)), 5.5); hiss.set(2000 + f * 1.2, .8); }
      const n = r() * 2 - 1, b = body(t) * (.88 + .16 * wob(t)); wide.run(n); whirl.run(n); low.run(n); hiss.run(n);
      c[i] += b * (wide.bp * .75 + whirl.bp * 1.25 * (.7 + .45 * round) + low.lp * .8 + hiss.bp * .12) * (1 + .3 * round);
    }
  }
  const G = [[[0, 349, .7], [.13, 262, .85], [.29, 220, 1.2]], [[0, 349, .55], [.13, 262, .7], [.28, 220, .9], [.47, 175, 1.3]], [[0, 349, .5], [.14, 262, .62], [.3, 220, .8], [.48, 175, 1], [.7, 131, 1.4]]][step], t0 = end - .12;
  G.forEach(([t, f, a], i) => { for (const [c, s] of [[L, i % 2 ? .75 : 1], [R, i % 2 ? 1 : .75]]) { drop(c, t0 + t, f * 1.6, f * .8, .05, .04, a * s * .55); bubble(c, t0 + t + .04, f * .72, a * s * 1.1, 1.4, i === G.length - 1 ? 3.4 : 2.6); bubble(c, t0 + t + .1, f * 2.2, a * s * .22, 1, 1.8); } });
  return finish([L, R], [.1, .12, .14][step], .62, .12);
}

/** a recording, played at a speed that slides from `a` to `b` and wavers a little: never twice the same bend */
function bent(r, x, a, b, waver = .035) {
  const n = Math.ceil(x.length / Math.min(a, b) * 1.08) + 8, o = new Float32Array(n), w = wander(r, 7, n / SR + .1); let at = 0, i = 0;
  for (; i < n && at < x.length - 2; i++) { const k = at | 0, f = at - k; o[i] = x[k] + (x[k + 1] - x[k]) * f; at += lerp(a, b, at / x.length) * (1 + waver * w(i / SR)); }
  return o.subarray(0, i);
}
/** a made one: two cheeks (a pulse with round corners) that flap at `f(k)` through two resonances */
function parp(r, dur, f, { lo = 620, hi = 1350, rough = .05, breath = .12, open = false } = {}) {
  const x = buf(dur), A = new Svf(lo, 2), B = new Svf(hi, 3), w = wander(r, 22, dur + .1); let ph = r(), hit = 1;
  for (let i = 0; i < x.length; i++) { const t = i / SR, k = t / dur; ph += f(k) * (1 + rough * w(t)) / SR; if (ph >= 1) { ph -= 1; hit = 1 + rough * 5 * (r() - .5); } const p = ph, y = (p < .36 ? Math.sin(Math.PI * p / .36) : -.5625 * Math.sin(Math.PI * (p - .36) / .64)) * hit + (r() * 2 - 1) * breath; A.run(y); B.run(y); x[i] = (y * .4 + A.bp + B.bp * .6) * (open ? 1 : smooth(k / .06) * (1 - smooth((k - .7) / .3))); }
  return x;
}
function splat(r, s) { const o = buf([.34, .5, .85][s]), k = [1.5, 1, .72][s] * rand(r, .92, 1.08); puff(o, r, 0, 1.3, .0025, [.014, .024, .045][s], 1900 * k, 420 * k, .8); drop(o, 0, 210 * k, 82 * k, .05, .035 / k, .8, .003); mix(o, squelch(r, [.1, .17, .32][s], 1300 * k, 420 * k, 760 * k, 3.6, 30), 1.5, .012); flecks(o, r, [3, 6, 11][s], .06, [.16, .28, .5][s], 480 * k, 1700 * k, .3); return finish(o, [.11, .15, .18][s], .68, .07)[0]; }

/** THE HIT. step = how hard (0..3) * 3 + how big the ball is (0..2): a thump with a squelch in it. Harder: louder, longer, a sharper front. Bigger: lower, longer, wetter. */
export const HIT = { hard: 4, big: 3 };
function hit(r, step) {
  const p = (step / HIT.big) | 0, s = step % HIT.big, k = [1.4, .92, .6][s] * rand(r, .97, 1.04), o = buf(.24 + .09 * p + .1 * s);
  drop(o, 0, (190 + 45 * p) * k, 66 * k, .035 + .012 * s, .034 + .018 * p + .022 * s, 1.1, .002); puff(o, r, 0, .8 + .2 * p, .002, .012 + .006 * p + .006 * s, (900 + 350 * p) * k, 220 * k, .7, 'lp');
  puff(o, r, 0, .18 + .16 * p, .0016, .006 + .003 * p, 1500 + 500 * p, 700, .9); mix(o, squelch(r, .08 + .035 * p + .045 * s, 1500 * k, 430 * k, 950 * k, 3.6, 30), .7 + .3 * p + .2 * s, .007);
  flecks(o, r, 1 + 2 * p + s, .05, .1 + .06 * p, 420 * k, 1500 * k, .2 + .05 * p); return finish(o, [.045, .085, .135, .185][p], [.34, .5, .66, .78][p], .06);
}
/** a wet shoe on a wet floor: it climbs, wobbles and gives up */
function squeal(r, dur, lo, hi) { const x = buf(dur), w = wander(r, 26, dur + .1), A = new Svf(1500, 1.6); let ph = 0; for (let i = 0; i < x.length; i++) { const k = i / x.length, f = glide(lo, hi, smooth(Math.min(1, k * 1.5))) * (1 + .05 * w(i / SR)) * (1 - .25 * smooth((k - .75) / .25)); ph += f / SR; A.run(Math.sin(TAU * ph + 1.4 * Math.sin(TAU * ph)) + .18 * (r() * 2 - 1)); x[i] = (A.bp * .8 + A.lp * .4) * smooth(k / .12) * (1 - smooth((k - .7) / .3)) * (.7 + .3 * w(i / SR + .03)); } return x; }
/** the referee: a clay whistle with a pea in it. list: [start, length] */
function pea(r, dur, list) { const o = buf(dur), w = wander(r, 18, dur + .1); for (const [t0, len] of list) { let a = 0, b = 0; const i0 = Math.round(t0 * SR), n = Math.round(len * SR); for (let i = 0; i < n && i + i0 < o.length; i++) { const t = i / SR, f = 1760 * (1 + .012 * w(t0 + t)) * (.94 + .06 * smooth(t / .03)), flap = .5 + .5 * Math.sin(TAU * 34 * t); a += f / SR; b += f * 1.043 / SR; o[i0 + i] += (Math.sin(TAU * a) * (.55 + .45 * flap) + Math.sin(TAU * b) * .4 * (1 - flap) + (r() * 2 - 1) * .05) * smooth(t / .012) * smooth((len - t) / .04); } } return o; }
const THROATS = [[350, 1.28], [205, 1.02], [300, 1.18], [320, 1.12], [150, .84], [128, .78], [410, 1.3], [240, 1]].map(([f0, k]) => ({ f0, k, rasp: .1 }));
/** a few friends in the stalls. n of them; dur; f, a, say as speak() has them; when each begins */
function crowd(r, sec, n, dur, f, say, late, breath = .14) { const L = buf(sec), R = buf(sec); for (let i = 0; i < n; i++) { const v = THROATS[(i * 3 + (r() * 3 | 0)) % 8], p = rand(r, .92, 1.1), d = dur * rand(r, .85, 1.1), x = speak(r, v, { dur: d, f: (k) => f(k) * p, a: (k) => smooth(k / .14) * (1 - smooth((k - .55) / .45)), say, breath, vib: .012 }), at = rand(r, 0, late), side = rand(r, .15, .85); mix(L, x, 1 - side, at); mix(R, x, side, at + .004); } return [L, R]; }

const LADDER = [65, 67, 69, 72, 74, 77, 79, 81, 84, 86];      // F G A C D and up: a pile, a step
export const SOUNDS = {
  ...KIT,
  hit: [hit, 3, HIT.hard * HIT.big],
  // ---- on the front of a rammed hit; behind a boosted one
  crack: [(r) => { const o = buf(.16); ring(o, 0, [[880, .03, .9], [1410, .02, .7], [2230, .012, .4]], .9, rand(r, .95, 1.06), .0015); puff(o, r, 0, 1, .0015, .006, 2600, 1100, .8); drop(o, 0, 430, 170, .02, .02, .8, .002); return finish(o, .12, .66, .04); }, 3, 1],
  rush: [(r) => { const o = buf(.55); mix(o, whoosh(r, .5, 320, 1900, 420, 1.1, .22), 1.2); mix(o, parp(r, .2, (k) => 175 * lerp(1.3, .8, k), { rough: .06 }), .25, .02); return finish(o, .1, .52, .12); }, 2, 1],
  nudge: [(r) => { const o = buf(.12); bubble(o, 0, rand(r, 210, 300), .8, .8, 2); clay(o, r, 0, .8, .35); return finish(o, .03, .22, .03); }, 5, 1],
  /** the ball off a wall. step: how big it is */
  wall: [(r, s) => { const k = [1.25, .92, .66][s] * rand(r, .95, 1.05), o = buf(.24 + .08 * s); drop(o, 0, 240 * k, 98 * k, .04, .04 + .015 * s, 1, .002); tile(o, r, 0, .5 * k, .16); mix(o, squelch(r, .08 + .04 * s, 900 * k, 380 * k, 700 * k, 3.4, 30), .8, .006); return finish(o, .1, .58, .05); }, 3, 3],
  /** two karts: a tub on a tub */
  bump: [(r, s) => { const o = buf(.3), k = rand(r, .9, 1.08) * [1.1, .8][s]; wood(o, r, 0, k, .7); ring(o, 0, [[262, .07, .8], [523, .05, .4]], .7, k); clay(o, r, .004, .8, .9); return finish(o, [.08, .125][s], [.46, .62][s], .06); }, 3, 2],
  kartWall: [(r) => { const o = buf(.2); clay(o, r, 0, rand(r, .62, .75), 1); wood(o, r, 0, .6, .25); return finish(o, .065, .42, .05); }, 3, 1],
  /** round and round: a slide whistle that goes round too */
  spin: [(r) => { const o = buf(1), w = rand(r, 5.2, 6); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, k = t; ph += 760 * (1 - .42 * k) * (1 + .16 * Math.sin(TAU * w * t * (1 - .3 * k))) / SR; o[i] = (Math.sin(TAU * ph) + .16 * Math.sin(TAU * 2 * ph)) * .5 * smooth(k / .03) * (1 - smooth((k - .55) / .45)); } mix(o, squeal(r, .4, 520, 760), .3, .01); return finish(o, .08, .44, .12); }, 2, 1],
  // ---- the ball grows. step: how many piles are in it now, a note higher each time
  grow: [(r, s) => { const o = buf(.42), f = note(LADDER[s]); bubble(o, 0, f * .5, 1, 1.5, 2.2); mix(o, squelch(r, .15, 520 + 40 * s, 900 + 90 * s, 1500 + 120 * s, 4.5, 30), .5, .03); mallet(o, .055, f, .75); return finish(o, .095, .52, .08); }, 2, 10],
  /** and is worth more. step: 2 points .. 6 */
  more: [(r, s) => { const o = buf(.7), f = note([77, 79, 81, 84, 89][s]); chime(o, 0, f * .75, .5, .16); chime(o, .085, f, .8, .3); if (s > 2) chime(o, .17, f * 1.25, .6, .32); return finish(o, .07, .42, .18); }, 1, 5],
  pile: [(r) => { const o = buf(.2); bubble(o, .008, rand(r, 170, 240), .8, 1, 2.4); clay(o, r, 0, .7, .7); return finish(o, .045, .32, .05); }, 4, 1],
  can: [(r) => { const o = buf(.4); ring(o, 0, [[1047, .12, .7], [1568, .09, .4]], .6, 1, .004); return finish(o, .035, .24, .1); }, 1, 1],
  /** beans: a lid, a gulp, two notes up */
  pickup: [(r) => { const o = buf(.6); wood(o, r, 0, 1.3, .25); bubble(o, .03, 260, .8, 1.6, 2.2); bubble(o, .1, 340, .8, 1.7, 2); mallet(o, .13, note(72), .7); mallet(o, .21, note(77), .85); chime(o, .21, note(89), .25, .22); return finish(o, .11, .56, .1); }, 2, 1],
  /** the end of a clean slide. step 1: with a good kick */
  clean: [(r, s) => { const o = buf(.45), f = note(s ? 84 : 81); chime(o, 0, f, .6, .14); chime(o, .05, f * 1.5, .7, .2); mix(o, whoosh(r, .25, 700, 2200, 900, 1.2, .3), .35); return finish(o, .07, .42, .1); }, 1, 2],
  /** the lunge, hit or miss: short breath and a very short one of the other kind */
  ram: [(r) => { const o = buf(.3); mix(o, whoosh(r, .22, 420, 1500, 380, 1.2, .2), 1.1); mix(o, parp(r, .11, (k) => 220 * lerp(1.35, .85, k), { rough: .05 }), .5, .004); drop(o, 0, 170, 70, .05, .04, .6, .003); return finish(o, .085, .5, .06); }, 4, 1],
  /** boost on: the first of it. The rest is `gas`, a loop */
  parp: [(r, s, take) => { const x = clip(['fart-4b', 'deep-wet-3'][take % 2]), o = buf(.4); if (x) { const y = bent(r, x, rand(r, 1.15, 1.35), rand(r, 1.2, 1.5)).slice(0, .3 * SR); let e = 0; for (const q of y) e += q * q; for (let i = 0; i < 3000 && i < y.length; i++) y[y.length - 1 - i] *= i / 3000; mix(o, y, .14 / Math.sqrt(e / y.length + 1e-9), .003); } else mix(o, parp(r, .26, () => 131), .3); mix(o, whoosh(r, .28, 300, 1100, 500, 1.2, .3), .25); return finish(o, .1, .54, .1); }, 4, 1],
  // ---- goals, shots, saves
  shot: [(r) => { const o = crowd(r, .95, 6, .72, line([0, .95], [.6, 1.4], [1, 1.5]), [[0, 'u'], [.6, 'o'], [1, 'u']], .07, .2); return finish(o, .05, .32, .15); }, 2, 1],
  save: [(r) => { const o = crowd(r, .75, 7, .34, line([0, 1.15], [.3, 1.6], [1, 1.25]), [[0, 'e'], [.6, 'e'], [1, 'i']], .035); for (const c of o) { mallet(c, .02, note(69), .5); mallet(c, .1, note(77), .7); } return finish(o, .1, .52, .15); }, 2, 1],
  /** into the water. step: how big */
  plunge: [(r, s) => { const o = buf([.8, 1, 1.3][s]), k = [1.2, .9, .66][s]; drop(o, 0, 260 * k, 58 * k, .1, .09 + .04 * s, 1.2, .003); mix(o, splat(r, 2), 1, .015); mix(o, whoosh(r, .35 + .12 * s, 500, 1900 * k, 360, .9, .25), .7, .01); for (const [t, f] of [[.16, 330], [.29, 262], [.42, 196]].slice(0, 2 + (s > 0))) bubble(o, t, f * k, .9, 1.2, 2.8); flecks(o, r, 5 + 3 * s, .12, .5, 350 * k, 1200 * k, .3); return finish(o, [.15, .17, .19][s], [.7, .74, .78][s], .2); }, 2, 3],
  flush: [flush, 1, 3],
  /** the friends in the stalls. step: how good a goal */
  cheers: [(r, s) => finish(crowd(r, [1.3, 1.7, 2.2][s], [5, 9, 14][s], [.8, 1.1, 1.5][s], line([0, 1.15], [.2, 1.85], [.6, 1.75], [1, 1.3]), [[0, 'e'], [.25, 'ae'], [.8, 'a'], [1, 'a']], [.1, .16, .25][s]), [.07, .095, .12][s], [.42, .54, .62][s], .3), 1, 3],
  /** the points counted out: each a note higher */
  tally: [(r, s) => { const o = buf(.5), f = note([72, 74, 77, 79, 81, 84][s]); mallet(o, 0, f, .9); chime(o, .003, f * 2, .35, .22); clay(o, r, 0, 1.3, .3); return finish(o, .1, .54, .12); }, 1, 6],
  // ---- the referee and the clock
  count: [(r, s) => { const o = buf(.3); mallet(o, 0, note(s ? 72 : 65), 1); clay(o, r, 0, 1, .5); return finish(o, .09, .5, .08); }, 1, 2],
  go: [(r) => finish(pea(r, .5, [[0, .36]]), .085, .4, .06), 2, 1],
  tick: [(r, s) => { const o = buf(.18); wood(o, r, 0, s ? 1.35 : 1, .8); if (s) mallet(o, 0, note(77), .5); return finish(o, .07, .42, .05); }, 1, 2],
  whistle: [(r) => finish(pea(r, 1.6, [[0, .2], [.28, .2], [.56, .85]]), .1, .46, .1), 1, 1],
  toll: [(r) => { const o = buf(1.6); for (const t of [0, .42]) { ring(o, t, [[349, .5, .8], [698, .4, .6], [1047, .25, .35], [1885, .1, .12]], .8, 1, .004); } return finish(o, .11, .54, .3); }, 1, 1],
  burp: [(r, s) => { const o = buf(.95), f = [96, 70][s], d = .55 + .15 * s; mix(o, speak(r, { f0: f, k: .8 - .1 * s, rasp: .5 }, { dur: d, f: line([0, 1], [.25, 1.35], [1, .75]), a: (k) => smooth(k / .08) * (1 - smooth((k - .6) / .4)), say: [[0, 'u'], [.3, 'a'], [1, 'o']], breath: .2, trill: 24, trillDepth: .45 }), 1); bubble(o, d + .05, 260, .5, 1.6, 2.2); return finish(o, .14, .62, .1); }, 2, 2],
  // ---- voices: step = the friend
  ...Object.fromEntries(['cheer', 'groan'].map((n) => [n, [VOICES[n], 2, WHO.length]])),
  // ---- the menus
  click: [(r) => { const o = buf(.1); bubble(o, 0, 520, 1, .9, 1.3); return finish(o, .07, .4, .03); }, 1, 1],
  start: [(r) => { const o = buf(.6); [65, 69, 72, 77].forEach((m, i) => mallet(o, i * .06, note(m), .8)); return finish(o, .1, .54, .12); }, 1, 1],
  // ---- loops: they go round without a seam and are turned up and down by index.js
  /** boosting. F2: index.js plays it up the chord as the kart gets faster */
  gas: [(r) => { const x = parp(r, 1.6, () => 87.31, { rough: .035, breath: .16, open: true }); const [o] = loop(x, 1.4, .13); soften(o, .1); return [o]; }, 1, 1],
  /** tyres that slip */
  tyres: [(r) => { const n = 1.7, x = buf(n), w = wander(r, 17, n + .1), v = wander(r, 9, n + .1), A = new Svf(1250, 2.2); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / SR; ph += 610 * (1 + .045 * w(t)) / SR; A.run(Math.sin(TAU * ph + .9 * Math.sin(TAU * ph)) + .3 * (r() * 2 - 1)); x[i] = (A.lp * .5 + A.bp * .5) * (.72 + .28 * v(t)); } return loop(x, 1.5, .11); }, 1, 1],
  /** the stalls between goals: friends mumbling far away */
  room: [(r) => { const sec = 5, over = .6, L = buf(sec + over), R = buf(sec + over); for (let i = 0; i < 16; i++) { const V = ['uh', 'o', 'm', 'er', 'a', 'u', 'e', 'ng'], say = Array.from({ length: 7 }, (_, j) => [j / 6, V[(r() * 8) | 0]]), x = speak(r, THROATS[i % 8], { dur: rand(r, .7, 1.5), f: line([0, rand(r, .85, 1.1)], [.5, rand(r, .9, 1.3)], [1, rand(r, .75, 1)]), a: (k) => smooth(k / .15) * (1 - smooth((k - .7) / .3)), say, breath: .2 }), at = rand(r, 0, sec - .9), s = r(); mix(L, x, 1 - s, at); mix(R, x, s, at); } for (const c of [L, R]) sweep(c, 'lp', 900, .7); return [loop(L, sec, .07)[0], loop(R, sec, .07)[0]]; }, 1, 1],
};
export const LOOPS = new Set(['gas', 'tyres', 'room']);
/** sounds made with recordings: they wait for them */
export const RECORDED = new Set(['parp']);
export const ANIMALS = WHO, VOICED = ['cheer', 'groan'];
