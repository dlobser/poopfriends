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

export const SOUNDS = {
  // ---- what comes out
  /** one pellet of the stream: short and dry, many takes */
  pellet: [(r) => { const o = buf(.13), f = rand(r, 300, 430); mix(o, parp(r, .06, (k) => f * lerp(1, .7, k), { lo: 800, hi: 1800, rough: .05 }), .5); bubble(o, .01, rand(r, 260, 420), .6, 1.4, 1.8); return finish(o, .035, .26, .03); }, 8, 1],
  bomb: [(r, s, take) => stroke(r, 2, take), 3, 1],
  cannon: [(r, s, take) => { const o = buf(1.6); mix(o, stroke(r, 4, take)[0], 1); drop(o, 0, 170, 46, .08, .12, 1, .003); return finish(o, .2, .76, .2); }, 3, 1],
  floater: [(r) => { const o = buf(.7); mix(o, parp(r, .5, (k) => 120 * lerp(1, 2.1, smooth(k)), { lo: 520, hi: 1100, rough: .03 }), .8); bubble(o, .46, 420, .7, 1.6, 2); return finish(o, .11, .55, .08); }, 3, 1],
  /** the bomb goes off */
  burst: [(r, s, take) => { const o = buf(1.2); mix(o, stroke(r, 3, take)[0], .8); mix(o, splat(r, 2), 1); puff(o, r, 0, 1.4, .002, .07, 2200, 240, .7, 'lp'); drop(o, 0, 220, 52, .06, .1, 1, .003); return finish(o, .19, .76, .15); }, 3, 1],
  // ---- what it hits
  tap: [(r) => { const o = buf(.12); KNOCK.clay(o, r, 0, rand(r, 1.2, 1.6), .7); return finish(o, .04, .28, .03); }, 5, 1],
  whack: [(r) => { const o = buf(.4); KNOCK.wood(o, r, 0, .8, .8); KNOCK.clay(o, r, 0, .7, 1.2); mix(o, splat(r, 1), .5, .01); return finish(o, .14, .66, .06); }, 3, 1],
  clack: [(r) => { const o = buf(.2); KNOCK.wood(o, r, 0, rand(r, .9, 1.2), .7); return finish(o, .07, .42, .04); }, 4, 1],
  rim: [(r) => { const o = buf(.3); KNOCK.tile(o, r, 0, rand(r, .7, .85), .8); return finish(o, .07, .42, .06); }, 4, 1],
  /** on the floor. step 0 light, 1 heavy */
  land: [(r, s) => { const o = buf([.2, .5][s]); if (s) { KNOCK.tile(o, r, 0, .55, .8); drop(o, 0, 120, 46, .06, .09, 1.2, .003); } else KNOCK.dirt(o, r, 0, 1.1, 1); return finish(o, [.05, .13][s], [.32, .6][s], .06); }, 3, 2],
  squeak: [(r) => { const o = buf(.32), f = rand(r, 760, 900); mix(o, squeal(r, .1, f, f * 1.5), .5); mix(o, squeal(r, .12, f * 1.3, f * .9), .4, .12); return finish(o, .07, .42, .05); }, 3, 1],
  ring: [(r) => { const o = buf(.55); for (let i = 0; i < 9; i++) ring(o, i * .045, [[i % 2 ? 1319 : 1047, .05, 1], [i % 2 ? 2637 : 2093, .03, .3]], .4, 1, .003); return finish(o, .05, .32, .08); }, 1, 1],
  chatter: [(r) => { const o = buf(.4); for (let i = 0; i < 5; i++) KNOCK.wood(o, r, i * .055, 1.5, .5); return finish(o, .06, .38, .05); }, 2, 1],
  rip: [(r) => { const o = buf(.4); mix(o, whoosh(r, .3, 700, 3000, 1500, 1, .3), 1.2); flecks(o, r, 6, .1, .2, 500, 1500, .3); return finish(o, .09, .5, .06); }, 2, 1],
  boing: [(r) => { const o = buf(.4); drop(o, 0, 190, 420, .1, .1, 1, .004); bubble(o, .02, 260, .7, 1.7, 2.2); return finish(o, .1, .52, .08); }, 3, 1],
  pop: [(r) => { const o = buf(.6); bubble(o, 0, 520, 1, .5, 1); mix(o, splat(r, 1), 1, .02); return finish(o, .13, .62, .08); }, 2, 1],
  // ---- points. step: how good
  out: [(r, s) => { const o = buf(.45), f = 523.25 * Math.pow(2, [0, 4, 7, 12][s] / 12); mallet(o, 0, f, .6); chime(o, .005, f * 2, .2, .2); if (s) { mallet(o, .08, f * 1.5, .5); chime(o, .085, f * 3, .15, .2); } return finish(o, .065, .42, .1); }, 1, 4],
  plop: [(r, s) => { const o = buf([.2, .4][s]); bubble(o, 0, rand(r, 300, 420) * [1, .6][s], 1, 1.8, 2.4); bubble(o, .07, rand(r, 500, 700) * [1, .6][s], .4, 1.4, 1.8); return finish(o, [.05, .09][s], [.32, .5][s], .05); }, 4, 2],
  // ---- the clear signal. step: the slot, bomb, cannonball, floater: two notes up, each its own
  ready: [(r, s) => { const o = buf(.6), f = [523.25, 392, 659.26][s]; bubble(o, 0, f * .5, .5, 1.5, 1.8); mallet(o, .02, f, .8); chime(o, .02, f * 2, .3, .2); mallet(o, .13, f * 1.5, .9); chime(o, .13, f * 3, .4, .35); return finish(o, .1, .56, .12); }, 1, 3],
  dry: [(r) => { const o = buf(.16); mix(o, parp(r, .07, (k) => 520 * lerp(1, 1.4, k), { lo: 1200, hi: 2400, breath: .5 }), .5); return finish(o, .03, .2, .03); }, 3, 1],
  // ---- the toilets
  /** something went in: it goes in, and the pipe does not want it. step: how full it is now */
  clog: [(r, s) => { const o = buf(1.1); drop(o, 0, 260, 90, .06, .07, 1, .003); mix(o, splat(r, 2), .8, .02); [[.2, 330], [.36, 262], [.54, 196]].slice(0, 2 + (s > 0)).forEach(([t, f]) => bubble(o, t, f * [1, .84, .7][s], .9, .7, 3)); return finish(o, .15, .64, .15); }, 2, 3],
  broken: [(r) => { const o = buf(1.9), w = wander(r, 7, 2); let ph = 0; for (let i = 0; i < o.length; i++) { const k = i / o.length; ph += glide(130, 52, k) * (1 + .2 * w(i / SR)) / SR; o[i] = Math.sin(TAU * ph + 1.5 * Math.sin(TAU * ph)) * .5 * smooth(k / .02) * (1 - smooth((k - .3) / .7)); } for (let i = 0; i < 16; i++) bubble(o, rand(r, .05, 1.5), rand(r, 110, 420), rand(r, .4, .9), 1.3, 2.6); mix(o, splat(r, 2), 1, .05); return finish(o, .17, .68, .2); }, 2, 1],
  fixed: [(r) => flush(r, 1), 2, 1],
  flood: [(r) => finish(both(2.9, (o, d) => { mix(o, whoosh(r, 2.5, 200, 1200, 300, .8, .4), 1.6, d); mix(o, splat(r, 2), 1.2, d); mix(o, splat(r, 2), 1, .3 + d); for (let i = 0; i < 26; i++) bubble(o, rand(r, .1, 2.4), rand(r, 90, 420), rand(r, .4, 1), 1.2, 2.6); }), .17, .68, .5), 1, 1],
  // ---- each other
  splat: [(r) => [splat(r, 1)], 3, 1],
  bonk: [(r) => { const o = buf(.4); KNOCK.wood(o, r, 0, .8, .9); KNOCK.clay(o, r, 0, .8, 1); return finish(o, .12, .6, .06); }, 3, 1],
  // ---- the run
  go: [(r) => finish(both(.9, (o, d) => { for (const [f, a] of [[523.25, .5], [659.26, .5], [783.99, .55], [1046.5, .5]]) { mallet(o, d, f, a * .7); chime(o, d, f, a * .4, .3); } drop(o, d, 260, 620, .09, .06, .8, .004); }), .13, .64, .2), 1, 1],
  /** a flush is over. step 1: and nothing got in */
  clear: [(r, s) => { const o = buf(1.1); (s ? [[0, 523.25], [.1, 659.26], [.2, 783.99], [.32, 1046.5]] : [[0, 523.25], [.12, 659.26]]).forEach(([t, f]) => { mallet(o, t, f, .8); chime(o, t, f * 2, .3, .35); }); return finish(o, .1, .56, .25); }, 1, 2],
  // ---- voices: step = the friend
  ...Object.fromEntries(Object.entries({ cheer: 'cheer', groan: 'groan' }).map(([n, v]) => [n, [VOICES[v], 2, WHO.length]])),
  // ---- the menus
  click: [(r) => { const o = buf(.1); bubble(o, 0, 520, 1, .9, 1.3); return finish(o, .07, .4, .03); }, 1, 1],
};
/** sounds made with recordings: they wait for them */
export const RECORDED = new Set(['bomb', 'cannon', 'burst']);
export const ANIMALS = WHO, VOICED = ['cheer', 'groan'];
