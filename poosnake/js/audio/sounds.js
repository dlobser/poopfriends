// Every effect in the game, as samples. Each function takes (r, step, take) and returns channels (one, or two) at dsp.js's SR; the dice are thrown
// inside, so another call is another take. SOUNDS[name] = [function, takes, steps]. The tools at the top, flush, stroke and the voices are copies from
// Round the Bend (poodrain/js/audio/sounds.js), and the farts in it are the owner's recordings (recordings.js) with synthesis round them.
import { SR, Svf, TAU, bubble, buf, clamp, drop, each, finish, glide, lerp, mix, noise, puff, rand, ring, smooth, soften, sweep, wander } from './dsp.js';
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
/** a wet shoe on a wet floor: a squeal that climbs, wobbles and gives up */
function squeal(r, dur, lo, hi) { const x = buf(dur), w = wander(r, 26, dur + .1), A = new Svf(1500, 1.6); let ph = 0; for (let i = 0; i < x.length; i++) { const k = i / x.length, f = glide(lo, hi, smooth(Math.min(1, k * 1.5))) * (1 + .05 * w(i / SR)) * (1 - .25 * smooth((k - .75) / .25)); ph += f / SR; A.run(Math.sin(TAU * ph + 1.4 * Math.sin(TAU * ph)) + .18 * (r() * 2 - 1)); x[i] = (A.bp * .8 + A.lp * .4) * smooth(k / .12) * (1 - smooth((k - .7) / .3)) * (.7 + .3 * w(i / SR + .03)); } return x; }
function splat(r, s) { const o = buf([.34, .5, .85][s]), k = [1.5, 1, .72][s] * rand(r, .92, 1.08); puff(o, r, 0, 1.3, .0025, [.014, .024, .045][s], 1900 * k, 420 * k, .8); drop(o, 0, 210 * k, 82 * k, .05, .035 / k, .8, .003); mix(o, squelch(r, [.1, .17, .32][s], 1300 * k, 420 * k, 760 * k, 3.6, 30), 1.5, .012); flecks(o, r, [3, 7, 14][s], .06, [.16, .28, .5][s], 480 * k, 1700 * k, .3); return finish(o, [.11, .15, .18][s], .68, .07)[0]; }
/** the same into both ears, the right one a hair later: [L, R] */
const both = (sec, fn) => { const L = buf(sec), R = buf(sec); fn(L, 0, 1); fn(R, .002, -1); return [L, R]; };

/** the thing itself coming out for as long as you like: low bubbles that never quite repeat. step 0 the trail, 1 the runs */
const strain = (r) => { const d = 2.5, o = buf(d), w = wander(r, 9, d + .1), A = new Svf(420, 3); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, k = t / d; ph += glide(70, 190, k * k) * (1 + .12 * w(t)) / SR; const p = ph % 1; A.run((p < .3 ? 1 - p / .15 : -.3) + (r() * 2 - 1) * .25); o[i] = A.bp * smooth(t / .15) * (.25 + .75 * k) * (1 - smooth((k - .97) / .03)); } return o; };

export const SOUNDS = {
  // ---- what comes out
  /** a small wet blob now and then while the trail grows. step 0 the usual, 1 the runs */
  plop: [(r, s) => { const o = buf([.16, .24][s]); bubble(o, 0, rand(r, 130, 260) * [1, 1.7][s], .8, 1.3, 2.2); mix(o, squelch(r, [.07, .16][s], 900, 300, 620, 4, 34), [.5, 1.1][s], .01); return finish(o, [.03, .045][s], [.2, .28][s], .04); }, 6, 2],
  /** holding it in: it climbs for as long as you can */
  strain: [(r) => finish(strain(r), .06, .36, .05), 2, 1],
  /** letting go. step 0 a squeak .. 2 the lot */
  letgo: [(r, s, take) => stroke(r, [1, 2, 3][s], take), 4, 3],
  lump: [(r, s) => { const o = buf([.4, .7][s]); mix(o, splat(r, 1 + s), 1); drop(o, 0, 150, 48, .07, [.07, .12][s], 1, .003); return finish(o, [.1, .15][s], [.52, .66][s], .08); }, 3, 2],
  burst: [(r, s, take) => { const o = buf(1.5); mix(o, stroke(r, 4, take)[0], 1); mix(o, splat(r, 2), .8, .05); return finish(o, .19, .76, .15); }, 3, 1],
  // ---- what goes wrong
  slip: [(r) => { const o = buf(.8); mix(o, squeal(r, .32, 420, 880), .55); mix(o, splat(r, 1), 1, .05); mix(o, squelch(r, .4, 1200, 380, 700, 4, 26), .8, .1); return finish(o, .14, .62, .1); }, 3, 1],
  bonk: [(r) => { const o = buf(.4); KNOCK.wood(o, r, 0, .8, .9); KNOCK.clay(o, r, 0, .8, 1); return finish(o, .12, .6, .06); }, 3, 1],
  down: [(r) => { const o = buf(1.3); mix(o, splat(r, 2), 1.2); drop(o, 0, 120, 42, .1, .14, 1, .003); [[.3, 262], [.46, 208], [.64, 156], [.86, 110]].forEach(([t, f]) => bubble(o, t, f, .8, 1.5, 2.6)); return finish(o, .16, .66, .15); }, 2, 1],
  // ---- food. eat: step = how many in a row
  eat: [(r, s) => { const o = buf(.34), f = 392 * Math.pow(2, [0, 2, 4, 7, 9, 12][s] / 12); bubble(o, 0, 300, .6, 1.4, 2); puff(o, r, .01, .4, .002, .02, 1500, 700, 1); mallet(o, .05, f, .6); chime(o, .05, f * 2, .25, .2); return finish(o, .08, .48, .07); }, 2, 6],
  chili: [(r) => { const o = buf(1.1); mix(o, whoosh(r, .9, 300, 2400, 700, 1, .25), 1.3); flecks(o, r, 26, .1, .8, 900, 2600, .25); return finish(o, .11, .55, .15); }, 2, 1],
  cheese: [(r) => { const o = buf(.6); drop(o, 0, 140, 70, .06, .07, 1, .004); mix(o, squeal(r, .3, 300, 190), .5, .12); return finish(o, .1, .52, .08); }, 2, 1],
  prunes: [(r) => { const o = buf(1); mix(o, squelch(r, .8, 260, 900, 340, 3, 16), 1); for (let i = 0; i < 9; i++) bubble(o, i * .08 + rand(r, 0, .04), rand(r, 180, 520), rand(r, .3, .7), 1.2, 2.4); return finish(o, .12, .58, .12); }, 2, 1],
  /** the rumble before the beans */
  beans: [(r) => { const o = buf(2); const w = wander(r, 7, 2.1); let ph = 0; for (let i = 0; i < o.length; i++) { const k = i / o.length; ph += glide(44, 96, k) * (1 + .2 * w(i / SR)) / SR; o[i] = Math.sin(TAU * ph + 1.5 * Math.sin(TAU * ph)) * (.2 + .8 * k * k) * (1 - smooth((k - .97) / .03)) * (.6 + .4 * w(i / SR + .02)); } for (let i = 0; i < 12; i++) bubble(o, rand(r, .1, 1.8), rand(r, 90, 180), .5, 1.4, 2.6); return finish(o, .1, .55, .05); }, 2, 1],
  blast: [(r, s, take) => { const o = buf(2); mix(o, stroke(r, 4, take)[0], 1.1); drop(o, 0, 130, 34, .16, .2, 1, .003); puff(o, r, 0, 1, .003, .12, 1200, 160, .7, 'lp'); return finish(o, .21, .8, .25); }, 3, 1],
  roll: [(r) => { const o = buf(.6); for (let i = 0; i < 9; i++) puff(o, r, i * .045, .5, .004, .016, 2600, 1500, 1); return finish(o, .05, .34, .1); }, 2, 1],
  kick: [(r) => { const o = buf(.7); mix(o, squeal(r, .4, 700, 1500), .4); mix(o, whoosh(r, .5, 500, 1800, 900, 1.3, .3), .8); bubble(o, 0, 700, .8, 1.4, 1.8); return finish(o, .1, .52, .1); }, 2, 1],
  ping: [(r) => { const o = buf(.24); KNOCK.tile(o, r, 0, 1.1, .7); bubble(o, .02, 620, .6, 1.3, 1.6); return finish(o, .07, .44, .06); }, 3, 1],
  boulder: [(r) => { const o = buf(.9); mix(o, parp(r, .3, (k) => 150 * lerp(.7, 1.6, k), { lo: 500, hi: 1200 }), .7); drop(o, .3, 150, 44, .09, .13, 1.2, .003); mix(o, splat(r, 2), .9, .31); return finish(o, .16, .68, .1); }, 2, 1],
  /** back through your own door */
  squeeze: [(r) => { const o = buf(.4); drop(o, 0, 420, 900, .09, .06, .6, .004); chime(o, .08, 1046.5, .4, .2); return finish(o, .06, .42, .08); }, 2, 1],
  // ---- who else is there
  beetle: [(r) => { const o = buf(.6); for (let i = 0; i < 7; i++) KNOCK.wood(o, r, i * .06, 1.7, .3); return finish(o, .045, .3, .08); }, 2, 1],
  munch: [(r) => { const o = buf(.5); for (let i = 0; i < 4; i++) mix(o, squelch(r, .09, 1100, 500, 900, 4, 30), .8, i * .1); return finish(o, .06, .38, .06); }, 2, 1],
  robot: [(r) => { const o = buf(.6); for (const [t, f] of [[0, 659.26], [.1, 880], [.2, 783.99]]) ring(o, t, [[f, .09, 1], [f * 2, .04, .4]], .5, 1, .004); return finish(o, .055, .36, .08); }, 1, 1],
  dirty: [(r) => { const o = buf(.8); for (const t of [0, .16, .32]) ring(o, t, [[311, .1, 1], [329, .1, .8]], .6, 1, .004); mix(o, squelch(r, .4, 400, 1100, 500, 4, 40), .8, .05); return finish(o, .09, .5, .1); }, 2, 1],
  // ---- the mop
  bell: [(r) => { const o = buf(1.5); for (const t of [0, .28, .56]) ring(o, t, [[784, .4, 1], [1568 * 1.01, .25, .5], [2360, .12, .35]], .6, 1, .002); return finish(o, .1, .56, .3); }, 1, 1],
  wave: [(r) => finish(both(2.6, (o, d, side) => { mix(o, whoosh(r, 2.3, 260, 1700, 420, .8, .5), 2, .0); mix(o, squelch(r, 1.9, 300, 800, 260, 2, 14), 1.2, .15 + d); for (let i = 0; i < 16; i++) bubble(o, rand(r, .2, 2), rand(r, 140, 460), rand(r, .3, .7), 1.2, 2.4); void side; }), .16, .66, .4), 2, 1],
  banked: [(r) => { const o = buf(1.2); mix(o, splat(r, 2), 1); mix(o, splat(r, 2), .9, .09); drop(o, 0, 110, 40, .1, .16, 1, .004); mix(o, squelch(r, .7, 900, 260, 500, 3, 20), .8, .15); return finish(o, .16, .68, .15); }, 2, 1],
  bump: [(r) => { const o = buf(.3); KNOCK.clay(o, r, 0, 1, 1); bubble(o, .01, 240, .7, 1.4, 2); return finish(o, .08, .46, .05); }, 3, 1],
  // ---- the run
  count: [(r) => { const o = buf(.55); bubble(o, 0, 523.25, 1, .6, 1.4); mallet(o, .004, 523.25, .5); chime(o, .004, 1046.5, .16, .2); return finish(o, .1, .55, .12); }, 1, 1],
  go: [(r) => finish(both(.9, (o, d) => { for (const [f, a] of [[523.25, .5], [659.26, .5], [783.99, .55], [1046.5, .5]]) { mallet(o, d, f, a * .7); chime(o, d, f, a * .4, .3); } drop(o, d, 260, 620, .09, .06, .8, .004); }), .13, .64, .2), 1, 1],
  serve: [(r) => { const o = buf(.2); bubble(o, 0, 340, .6, 1.2, 1.7); return finish(o, .03, .24, .05); }, 3, 1],
  // ---- voices: step = the friend
  ...Object.fromEntries(Object.entries({ cheer: 'cheer', groan: 'groan' }).map(([n, v]) => [n, [VOICES[v], 2, WHO.length]])),
  // ---- the menus
  click: [(r) => { const o = buf(.1); bubble(o, 0, 520, 1, .9, 1.3); return finish(o, .07, .4, .03); }, 1, 1],
};
/** sounds made with recordings: they wait for them */
export const RECORDED = new Set(['letgo', 'burst', 'blast']);
export const ANIMALS = WHO, VOICED = ['cheer', 'groan'];
