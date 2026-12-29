// Every effect in the game, as samples. Each function takes (r, step, take) and returns channels (one, or two) at dsp.js's SR; the dice are thrown
// inside, so another call is another take. SOUNDS[name] = [function, takes, steps]. Wet is made of bubbles and of noise that opens and closes smoothly;
// the chili and what follows a poop out of the pipe are made of the owner's recordings (recordings.js) with synthesis round them. The tools at the top
// (squelch, whoosh, stroke, flush, tube, squeal, splat) are copies from The Runs (poorace/js/audio/sounds.js).
import { SR, Svf, TAU, bubble, buf, clamp, drop, each, finish, glide, lerp, loop, mix, noise, puff, rand, ring, smooth, soften, sweep, wander } from './dsp.js';
import { VOICES, WHO, speak, line } from './voice.js';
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

// ---------------------------------------------------------------- the best sound in the game
/** 0 a sip, 1 a proper one, 2 the lot. The plug comes out ("thoonk"), a rush goes round faster and faster, it is swallowed in glugs that
 *  come down a C chord, and the big ones end with a pipe that says "aah". */
function flush(r, step) {
  const dur = [1.25, 1.95, 3.1][step], L = buf(dur), R = buf(dur), wob = wander(r, 10, dur), end = [.62, .98, 1.5][step], u = end / 1.5, turn = (t) => (.9 * t + 1.35 * t * t / u) * (1.1 - .1 * u);
  for (const o of [L, R]) { drop(o, 0, 300, 640, .05, .035, .9, .003); bubble(o, .035, 240, .8, 1.6, 2.6); }
  const body = (t) => smooth((t - .03) / (.26 * u)) * (1 - smooth((t - end * .82) / (.5 * u + .08))) * (.7 + .4 * smooth((t - .3 * u) / u)), mid = (t) => t < .5 * u ? glide(420, 1350, t / (.5 * u)) : glide(1350, 260, (t - .5 * u) / (end * .9));
  for (const [c, side] of [[L, 1], [R, -1]]) {
    const wide = new Svf(800, .7), whirl = new Svf(900, 5), low = new Svf(200, 1), hiss = new Svf(3400, .8), n1 = Math.min(c.length, (end + .8) * SR);
    for (let i = 0; i < n1; i++) {
      const t = i / SR, ph = TAU * turn(Math.min(t, end * 1.5)), round = Math.sin(ph) * side; if ((i & 15) === 0) { const f = mid(t); wide.set(f, .75); whirl.set(f * 1.45 * (1 + .24 * Math.sin(ph + 1)), 5.5); hiss.set(2000 + f * 1.2, .8); }
      const n = r() * 2 - 1, b = body(t) * (.88 + .16 * wob(t)); wide.run(n); whirl.run(n); low.run(n); hiss.run(n);
      c[i] += b * (wide.bp * .75 + whirl.bp * 1.25 * (.7 + .45 * round) + low.lp * .8 + hiss.bp * .16) * (1 + .3 * round);
    }
  }
  const G = [[[0, 392, .7], [.13, 330, .85], [.29, 262, 1.2]], [[0, 392, .55], [.13, 330, .7], [.28, 262, .9], [.47, 196, 1.3]], [[0, 392, .5], [.14, 330, .62], [.3, 294, .72], [.48, 262, .85], [.7, 196, 1], [.97, 131, 1.4]]][step], t0 = end - .12;
  G.forEach(([t, f, a], i) => { for (const [c, s] of [[L, i % 2 ? .75 : 1], [R, i % 2 ? 1 : .75]]) { drop(c, t0 + t, f * 1.6, f * .8, .05, .04, a * s * .55); bubble(c, t0 + t + .04, f * .72, a * s * 1.1, 1.4, i === G.length - 1 ? 3.4 : 2.6); bubble(c, t0 + t + .1, f * 2.2, a * s * .22, 1, 1.8); } });
  if (step === 2) {
    const s1 = squelch(r, .4, 300, 560, 1500, 5, 26); mix(L, s1, .75, t0 + .72); mix(R, s1, .65, t0 + .723);
    const ah = speak(r, { f0: 131, k: .8, rasp: .05 }, { dur: .56, f: line([0, 1.12], [.25, 1.26], [1, 1]), a: (k) => smooth(k / .2) * (1 - smooth((k - .45) / .55)), say: [[0, 'o'], [.3, 'a'], [1, 'o']], breath: .3 }); sweep(ah, 'lp', 900, .8); mix(L, ah, .4, t0 + 1.18); mix(R, ah, .4, t0 + 1.19);
  }
  const last = dur - .22; for (const c of [L, R]) { bubble(c, last, 523, .4, .7, 2.2); bubble(c, last + .03, 1046, .12, .5, 1.6); }
  return finish([L, R], [.14, .16, .17][step], .7, .1);
}

// ---------------------------------------------------------------- what is sent: a fart. step 0 a squeak .. 4 a ripper
/** which recordings a fart of that strength is made of, and how fast they are played: [name, slowest, fastest] */
export const STROKE = [
  [['tiny-1', 1.45, 1.8], ['tiny-2', 1.5, 1.9], ['fart-2', 1.35, 1.7], ['petite', 1.3, 1.6]],
  [['fart-1', 1.0, 1.25], ['thunder-1', 1.15, 1.4], ['fart-4a', 1.15, 1.4]],
  [['fart-4b', .92, 1.12], ['thunder-2', .98, 1.2], ['deep-wet-3', 1.1, 1.32]],
  [['thunder-4', .9, 1.08], ['splatter', .88, 1.06], ['deep-wet-1', .95, 1.12]],
  [['thunder-3', .82, .97], ['explosive-1', .7, .86], ['explosive-2', .8, .95]],
];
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
  const list = STROKE[s], [name, lo, hi] = list[take % list.length], x = clip(name), v = rand(r, lo, hi), up = rand(r, .9, 1.12), o = buf([.55, .75, 1.15, 1.75, 2.2][s]), base = [215, 150, 118, 98, 80][s] * rand(r, .92, 1.1);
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
/** a cardboard tube knocked: hollow, short, two or three notes at once */
const tube = (o, r, t, f, a) => { ring(o, t, [[f, .05, 1], [f * 2.02, .03, .45], [f * 2.76, .018, .3]], a, 1, .002); puff(o, r, t, a * .7, .002, .009, 1100, 600, .8); drop(o, t, f * .6, f * .45, .03, .025, a * .5, .003); };
/** a wet shoe on a wet floor: a squeal that climbs, wobbles and gives up */
function squeal(r, dur, lo, hi) { const x = buf(dur), w = wander(r, 26, dur + .1), A = new Svf(1500, 1.6); let ph = 0; for (let i = 0; i < x.length; i++) { const k = i / x.length, f = glide(lo, hi, smooth(Math.min(1, k * 1.5))) * (1 + .05 * w(i / SR)) * (1 - .25 * smooth((k - .75) / .25)); ph += f / SR; A.run(Math.sin(TAU * ph + 1.4 * Math.sin(TAU * ph)) + .18 * (r() * 2 - 1)); x[i] = (A.bp * .8 + A.lp * .4) * smooth(k / .12) * (1 - smooth((k - .7) / .3)) * (.7 + .3 * w(i / SR + .03)); } return x; }
function splat(r, s) { const o = buf([.34, .5, .85][s]), k = [1.5, 1, .72][s] * rand(r, .92, 1.08); puff(o, r, 0, 1.3, .0025, [.014, .024, .045][s], 1900 * k, 420 * k, .8); drop(o, 0, 210 * k, 82 * k, .05, .035 / k, .8, .003); mix(o, squelch(r, [.1, .17, .32][s], 1300 * k, 420 * k, 760 * k, 3.6, 30), 1.5, .012); flecks(o, r, [3, 7, 14][s], .06, [.16, .28, .5][s], 480 * k, 1700 * k, .3); return finish(o, [.11, .15, .18][s], .68, .07)[0]; }
/** 0 in a hurry, 1 on the beat: a ripper, and the rush of air it leaves behind, going up as they go away */
function boost(r, s, take = 0) {
  const T = [1.5, 2.1][s], L = buf(T), R = buf(T), a = stroke(r, 3 + s, take)[0]; mix(L, a, 1); mix(R, a, .96, .0015);
  const air = whoosh(r, T * .8, 260, [1300, 1900][s], 520, 1.2, .4), f = 95 + 25 * s, tail = parp(r, T * .55, (k) => f * lerp(1, 2.5, k * k), { lo: 520, hi: 1250, rough: .04, breath: .2 });
  each(tail, (i, t) => tail[i] * (1 - smooth(t / (T * .55)))); for (const [o, g, d] of [[L, .7, .02], [R, 1, .035]]) { mix(o, air, .34 * g, d); mix(o, tail, .13 * g, T * .22 + d); }
  return finish([L, R], [.2, .225][s], [.74, .8][s], .22);
}
/** the same into both ears, the right one a hair later: [L, R] */
const both = (sec, fn) => { const L = buf(sec), R = buf(sec); fn(L, 0, 1); fn(R, .002, -1); return [L, R]; };

export const SOUNDS = {
  // ---- hands: hundreds of these in a race, so hardly there. step 0 left (lower), 1 right (higher)
  lean: [(r, s) => { const o = buf(.12), f = (s ? 330 : 262) * rand(r, .97, 1.03); bubble(o, 0, f, .8, .5, 2.2); puff(o, r, 0, .16, .004, .014, 900, 500, .8); return finish(o, .034, .24, .04); }, 5, 2],
  // ---- what goes wrong
  /** a wet smack. step 0 the wall, 1 something soft, 2 something hard */
  smack: [(r, s) => finish(both(.62, (o, d) => { mix(o, splat(r, s === 1 ? 2 : 1), 1, d); drop(o, d, 150, 58, .06, .06, .9, .003); if (s === 0) KNOCK.clay(o, r, d, .75, .8); if (s === 2) { KNOCK.wood(o, r, d, .8, 1); KNOCK.tile(o, r, d + .012, .7, .45); } }), .15, .68, .1), 4, 3],
  /** a rubber duck, sat on */
  duck: [(r) => { const o = buf(.42), k = rand(r, .95, 1.08); mix(o, squeal(r, .13, 900 * k, 1300 * k), .7, 0); mix(o, squeal(r, .2, 1150 * k, 760 * k), .6, .15); return finish(o, .08, .48, .06); }, 3, 1],
  /** stuck for good: the pipe swallows, thinks about it, and swallows again, lower and lower */
  stuck: [(r) => { const L = buf(2.7), R = buf(2.7); for (const [o, d] of [[L, 0], [R, .003]]) {
    let t = .02 + d; for (let i = 0; i < 9; i++) { const k = i / 8, f = glide(330, 78, k) * rand(r, .95, 1.05); bubble(o, t, f, .9 - .25 * k, 1.5 - k, 2.2 + 1.6 * k); drop(o, t, f * 1.5, f * .7, .08, .05 + .03 * k, .4, .006); t += .13 + .17 * k * k; }
    mix(o, squelch(r, 1.7, 420, 210, 120, 3, 12), 1, .05 + d); mix(o, parp(r, .7, (k) => 92 * lerp(1.1, .55, k), { lo: 300, hi: 620, rough: .09, breath: .2 }), .22, 1.75 + d); } return finish([L, R], .14, .66, .2); }, 3, 1],
  up: [(r) => { const o = buf(.3); bubble(o, 0, 262, .8, 1.6, 2); bubble(o, .07, 392, .6, 1.3, 2); return finish(o, .06, .4, .06); }, 2, 1],
  /** skimmed a wall: wet rubber on a pipe */
  squeak: [(r) => { const o = buf(.2); mix(o, squeal(r, .15, 700, 980), .5); return finish(o, .04, .28, .05); }, 4, 1],
  slime: [(r) => { const o = buf(.7); mix(o, squelch(r, .6, 260, 520, 180, 3, 18), 1); for (let i = 0; i < 6; i++) bubble(o, .04 + i * .08 + rand(r, 0, .03), rand(r, 130, 260), rand(r, .3, .6), 1.2, 2.6); return finish(o, .1, .55, .12); }, 3, 1],
  jet: [(r) => { const o = buf(.75), x = whoosh(r, .7, 500, 1700, 620, .9, .3); mix(o, x, 1); flecks(o, r, 12, .05, .5, 500, 1500, .2); return finish(o, .085, .5, .15); }, 3, 1],
  // ---- pickups: each its own small sound
  /** a toilet roll: paper off the roll, and one more */
  roll: [(r) => { const o = buf(.8); for (let i = 0; i < 6; i++) tube(o, r, i * .035, rand(r, 380, 460), .5 * (1 - i / 9)); [[.2, 659.26], [.3, 830.61], [.4, 987.77]].forEach(([t, f]) => chime(o, t, f, .4, .22)); return finish(o, .1, .54, .15); }, 2, 1],
  bubble: [(r) => { const o = buf(.65); [[0, 330], [.08, 415], [.16, 494], [.25, 659]].forEach(([t, f]) => bubble(o, t, f, .7, 1.4, 1.8)); mix(o, whoosh(r, .4, 900, 2200, 2600, 1.2, .6), .12, .05); return finish(o, .09, .5, .1); }, 2, 1],
  pop: [(r) => { const o = buf(.4); puff(o, r, 0, 1, .002, .012, 2400, 900, .8); drop(o, 0, 900, 320, .04, .03, .7, .002); flecks(o, r, 6, .03, .16, 700, 1900, .3); return finish(o, .12, .6, .08); }, 3, 1],
  boost: [boost, 5, 2],
  prune: [(r) => { const o = buf(.6), f = rand(r, 520, 600); mix(o, parp(r, .16, (k) => f * lerp(.6, 1.2, k), { lo: 900, hi: 2100, rough: .03, breath: .06 }), .5); drop(o, .16, 880, 1500, .16, .07, .5, .006); bubble(o, .3, 700, .4, 1.2, 1.6); return finish(o, .085, .48, .1); }, 3, 1],
  flush: [flush, 2, 3],
  /** a hairball on its way: a rude noise and a whoosh */
  throw: [(r, _, take) => { const o = buf(1); mix(o, stroke(r, 1, take)[0], 1); mix(o, whoosh(r, .45, 500, 1500, 340, 1.3, .3), .5, .1); return finish(o, .12, .58, .12); }, 3, 1],
  /** and landing in somebody's pipe */
  hairball: [(r) => finish(both(.7, (o, d) => { KNOCK.dirt(o, r, d, .8, 1); mix(o, splat(r, 2), .7, .01 + d); mix(o, squelch(r, .3, 900, 300, 500, 2.4, 60), .5, .08 + d); }), .13, .62, .12), 3, 1],
  // ---- the race
  /** a drip for each number */
  count: [(r) => { const o = buf(.55); bubble(o, 0, 587.33, 1, .6, 1.4); mallet(o, .004, 587.33, .5); chime(o, .004, 1174.66, .16, .2); return finish(o, .1, .55, .12); }, 1, 1],
  go: [(r) => finish(both(1.05, (o, d) => { for (const [f, a] of [[587.33, .5], [739.99, .5], [880, .55], [1174.66, .5]]) { mallet(o, d, f, a * .7); chime(o, d, f, a * .4, .3); } drop(o, d, 260, 620, .09, .06, .8, .004); bubble(o, .1 + d, 196, .9, 1.7, 2.8); bubble(o, .22 + d, 147, .8, 1.4, 3); }), .13, .64, .2), 1, 1],
  /** out of the bowl into the drain */
  plunge: [(r) => finish(both(1, (o, d, side) => { drop(o, d, 420, 110, .16, .09, .9, .005); bubble(o, .12 + d, 165, 1, 1.8, 3); bubble(o, .27 + d + .01 * side, 131, .8, 1.5, 3); mix(o, whoosh(r, .8, 300, 1300, 420, 1.1, .35), .7, .03); flecks(o, r, 9, .1, .5, 300, 1100, .25); }), .13, .64, .2), 2, 1],
  /** a new kind of pipe: it rings, each zone in its own way. step: the zone */
  zone: [(r, s) => { const f = [784, 659.26, 293.66, 392, 146.83][s], d = [.2, .4, .5, .25, .7][s], o = buf(1.3), P = [[[f, d, 1], [f * 2.4, d * .4, .3]], [[f, d, 1], [f * 1.51, d * .8, .6], [f * 2.7, d * .5, .3]], [[f, d, 1], [f * 1.48, d * .7, .7], [f * 2.31, d * .4, .4]], [[f, d, 1], [f * 1.98, d * .4, .3]], [[f, d, 1], [f * 1.5, d * .7, .5], [f * 2.02, d * .4, .3]]][s]; ring(o, 0, P, .8, 1, .004); ring(o, .16, P, .55, 1.335, .004); drop(o, 0, 120, 70, .05, .05, .6, .004); return finish(o, .075, .44, .3); }, 1, 5],
  lead: [(r) => { const o = buf(.5); chime(o, 0, 880, .6, .14); chime(o, .09, 1108.73, .6, .2); return finish(o, .05, .36, .12); }, 1, 1],
  /** the outfall: down it comes. step 0 the one that lost, 1 the winner */
  splash: [(r, s) => { const T = [1.3, 2.3][s], L = buf(T), R = buf(T); for (const [o, d] of [[L, 0], [R, .006]]) { drop(o, d, 170, 50, .09, .1, 1, .004); mix(o, splat(r, 2), .8, d); mix(o, whoosh(r, T * .7, 420, 1900, 500, .7, .18), 1.1, .03 + d); flecks(o, r, 14 + 18 * s, .12, T * .6, 340, 1700, .3); for (let i = 0; i < 4 + 4 * s; i++) bubble(o, .25 + i * .12 + rand(r, 0, .06), rand(r, 120, 320), .4, 1.4, 2.6); } return finish([L, R], [.13, .17][s], [.62, .72][s], .35); }, 2, 2],
  /** out of the end of the pipe, like a cork */
  cork: [(r, _, take) => { const o = buf(1.3); drop(o, 0, 240, 620, .06, .05, 1, .003); mix(o, stroke(r, 2, take)[0], .8, .05); return finish(o, .15, .66, .12); }, 3, 1],
  gull: [(r) => { const o = buf(1.5); let t = .02; for (let i = 0; i < 4; i++) { const d = rand(r, .2, .28), f = rand(r, 820, 940), x = buf(d), q = new Svf(1900, 2.2); let ph = 0; for (let j = 0; j < x.length; j++) { const k = j / x.length; ph += f * (1 + .55 * Math.sin(Math.PI * Math.pow(k, .6))) / SR; const v = Math.sin(TAU * ph + 1.8 * Math.sin(TAU * ph)) + .1 * (r() * 2 - 1); q.run(v); x[j] = (q.bp + .3 * q.lp) * smooth(k / .18) * (1 - smooth((k - .55) / .45)); } mix(o, x, 1 - .15 * i, t); t += d + rand(r, .04, .1); } return finish(o, .05, .36, .1); }, 3, 1],
  whoosh: [(r) => { const o = buf(.6); mix(o, whoosh(r, .55, 260, 1100, 300, 1, .45), 1); return finish(o, .06, .42, .12); }, 3, 1],
  // ---- voices: step = the friend
  ...Object.fromEntries(Object.entries({ cheer: 'cheer', groan: 'groan' }).map(([n, v]) => [n, [VOICES[v], 2, WHO.length]])),
  // ---- the menus
  click: [(r) => { const o = buf(.1); bubble(o, 0, 520, 1, .9, 1.3); return finish(o, .07, .4, .03); }, 1, 1],
  left: [(r) => { const o = buf(.12); bubble(o, 0, 392, 1, .7, 1.4); return finish(o, .06, .36, .03); }, 1, 1],
  right: [(r) => { const o = buf(.12); bubble(o, 0, 494, 1, .7, 1.4); return finish(o, .06, .36, .03); }, 1, 1],
};

// ---------------------------------------------------------------- held sounds: loops without a seam. (r) -> [samples]
/** water rushing through a pipe. body: where it roars; ping: what the pipe itself answers with; hiss; blobs: big slow bubbles */
function rush(r, { body, q = 1, wide = .4, low = 0, ping = [], hiss = 0, blobs = 0, blob = [150, 400] }) {
  const d = 2.6, over = .35, n = noise(d + over, r), w = wander(r, 9, d + over), v = wander(r, 3.5, d + over), a = sweep(n.slice(), 'bp', (t) => body * Math.pow(2, wide * w(t)), q), o = each(a, (i, t) => a[i] * (.78 + .22 * v(t)));
  if (low) mix(o, sweep(n.slice(), 'lp', (t) => 170 * Math.pow(2, .3 * v(t)), .8), low); for (const [f, g] of ping) mix(o, sweep(n.slice(), 'bp', (t) => f * (1 + .02 * w(t + .02)), 14), g); if (hiss) mix(o, sweep(n.slice(), 'bp', (t) => 2700 * Math.pow(2, .3 * v(t + .03)), .8), hiss);
  for (let i = 0; i < blobs; i++) bubble(o, .03 + i / blobs * (d - .1) + rand(r, 0, .06), rand(r, ...blob), rand(r, .06, .2), 1.3, 2.4); const out = loop(sweep(o, 'lp', () => 2600, .7), d, .11); soften(out[0]); return out;
}
export const LOOPS = {
  /** the count: water going round and round the bowl */
  swirl(r) { const d = 2.4, n = noise(d + .3, r), q = new Svf(700, 2.4), o = each(n, (i, t) => { const ph = TAU * t * 2.5 / d * 2; if ((i & 15) === 0) q.set(620 * (1 + .45 * Math.sin(ph)), 2.4); q.run(n[i]); return (q.bp + .35 * q.lp) * (.75 + .25 * Math.sin(ph + 1)); }); for (let i = 0; i < 14; i++) bubble(o, .05 + i * .16, rand(r, 220, 520), rand(r, .06, .16), 1.2, 2); return loop(o, d, .11); },
  bowl: (r) => rush(r, { body: 950, q: .8, hiss: .25, blobs: 22, blob: [320, 800] }),
  wall: (r) => rush(r, { body: 1350, q: 1.6, ping: [[622, 1.2], [1180, .8]], hiss: .2, blobs: 10, blob: [400, 900] }),
  cellar: (r) => rush(r, { body: 620, q: 1.3, low: .5, ping: [[294, 1.3], [437, .8]], hiss: .08, blobs: 12, blob: [180, 420] }),
  street: (r) => rush(r, { body: 780, q: 1.8, low: .3, ping: [[392, .9]], hiss: .1, blobs: 14, blob: [220, 520] }),
  sewer: (r) => rush(r, { body: 430, q: .7, wide: .6, low: 1.2, hiss: .22, blobs: 16, blob: [90, 260] }),
};
/** sounds made with recordings: they wait for them */
export const RECORDED = new Set(['boost', 'throw', 'cork']);
export const ANIMALS = WHO, VOICED = ['cheer', 'groan'];
