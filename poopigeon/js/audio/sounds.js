// Every effect in the game, as samples. Each function takes (r, step, take) and returns channels (one, or two) at dsp.js's SR; the dice are thrown
// inside, so another call is another take. SOUNDS[name] = [function, takes, steps]. The tools at the top, stroke and the voices are copies from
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

// ---------------------------------------------------------------- what is sent: a fart. step 0 a squeak .. 4 a ripper
/** which recordings a fart of that strength is made of, and how fast they are played: [name, slowest, fastest] */
export const STROKE = { 2: [['fart-4b', .92, 1.12], ['thunder-2', .98, 1.2], ['deep-wet-3', 1.1, 1.32]], 3: [['thunder-4', .9, 1.08], ['splatter', .88, 1.06], ['deep-wet-1', .95, 1.12]] };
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
function splat(r, s) { const o = buf([.34, .5, .85][s]), k = [1.5, 1, .72][s] * rand(r, .92, 1.08); puff(o, r, 0, 1.3, .0025, [.014, .024, .045][s], 1900 * k, 420 * k, .8); drop(o, 0, 210 * k, 82 * k, .05, .035 / k, .8, .003); mix(o, squelch(r, [.1, .17, .32][s], 1300 * k, 420 * k, 760 * k, 3.6, 30), 1.5, .012); flecks(o, r, [3, 7, 14][s], .06, [.16, .28, .5][s], 480 * k, 1700 * k, .3); return finish(o, [.11, .15, .18][s], .68, .07)[0]; }
/** the same into both ears, the right one a hair later: [L, R] */
const both = (sec, fn) => { const L = buf(sec), R = buf(sec); fn(L, 0, 1); fn(R, .002, -1); return [L, R]; };

export const SOUNDS = {
  // ---- the pigeon
  /** one beat of the wings: air, and a little cloth */
  flap: [(r) => { const o = buf(.2); mix(o, whoosh(r, .13, 260, 780, 300, 1.1, .35), 1); puff(o, r, .012, .5, .004, .02, 900, 300, .7, 'lp'); return finish(o, .035, .26, .05); }, 5, 1],
  takeoff: [(r) => { const o = buf(.5); for (let i = 0; i < 4; i++) { mix(o, whoosh(r, .12, 280, 900 + 60 * i, 340, 1.1, .35), .9 - .12 * i, i * .085); puff(o, r, i * .085, .4, .004, .018, 1000, 360, .7, 'lp'); } return finish(o, .06, .4, .08); }, 3, 1],
  /** down it goes: a whistle that falls, in a wind that rises */
  dive: [(r) => { const o = buf(.95), f0 = rand(r, 1250, 1400); let ph = 0; for (let i = 0; i < .8 * SR; i++) { const k = i / SR / .8; ph += TAU * glide(f0, 420, k * k * .5 + k * .5) / SR; o[i] += Math.sin(ph) * .16 * smooth(k / .1) * (1 - smooth((k - .6) / .4)); } mix(o, whoosh(r, .9, 300, 1500, 700, 1.1, .7), .8); return finish(o, .06, .4, .12); }, 2, 1],
  swoop: [(r) => { const o = buf(.62); mix(o, whoosh(r, .55, 520, 1300, 320, 1.2, .3), 1); return finish(o, .055, .36, .1); }, 3, 1],
  /** out it comes */
  drop: [(r) => { const o = buf(.34), f = rand(r, 300, 420); mix(o, parp(r, rand(r, .07, .11), (k) => f * lerp(1, 1.5, k), { lo: 800, hi: 1900, rough: .04, breath: .05 }), .4); bubble(o, .06, 520, .7, .7, 2.2); return finish(o, .07, .42, .06); }, 4, 1],
  empty: [(r) => { const o = buf(.3), f = rand(r, 380, 460); mix(o, parp(r, .16, (k) => f * lerp(1, .8, k), { lo: 900, hi: 2100, rough: .06, breath: .3 }), .3); return finish(o, .045, .3, .06); }, 2, 1],
  full: [(r) => { const o = buf(.6); [330, 392, 523].forEach((f, i) => { bubble(o, i * .1, f, .8, 1.2, 2); KNOCK.clay(o, r, i * .1, 1.5, .2); }); return finish(o, .08, .48, .1); }, 1, 1],
  bump: [(r) => { const o = buf(.4); KNOCK.dirt(o, r, 0, 1, .9); mix(o, whoosh(r, .24, 600, 1500, 500, .8, .2), .5, .01); flecks(o, r, 4, .03, .12, 500, 1100, .15); return finish(o, .08, .48, .08); }, 3, 1],
  // ---- where it lands. step 0 grass and stone, 1 somebody's coat, 2 somebody's head
  splat: [(r, s) => { const o = buf([.4, .55, .8][s]); if (s < 2) KNOCK[s ? 'dirt' : 'clay'](o, r, 0, 1, .4); else KNOCK.wood(o, r, 0, .8, .5); mix(o, splat(r, s), 1, .002); if (s) flecks(o, r, 5 * s, .04, .22, 500, 1600, .22); return finish(o, [.09, .12, .15][s], [.5, .6, .68][s], .1); }, 4, 3],
  /** the target: the wet part is one of the recordings */
  hit: [(r, s, take) => { const f = stroke(r, 2 + s, take)[0], o = buf(f.length / SR + .15); mix(o, splat(r, 2), .9); mix(o, f, .75, .03); return finish(o, [.15, .18][s], [.66, .72][s], .14); }, 3, 2],
  good: [(r) => finish(both(.9, (o, d) => { [[0, 587.33], [.09, 783.99], [.18, 1174.66]].forEach(([t, f]) => { mallet(o, d + t, f, .5); chime(o, d + t, f, .5, .3); }); }), .11, .56, .2), 1, 1],
  special: [(r) => finish(both(1.1, (o, d) => { [783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => chime(o, d + i * .06, f, .5, .34)); drop(o, d, 300, 700, .1, .06, .5, .004); }), .1, .54, .25), 1, 1],
  /** the wrong one, and too late: a horn with a sock in it, going down */
  wrong: [(r) => { const o = buf(1.1); [[0, 233], [.24, 220], [.48, 196]].forEach(([t, f], i) => mix(o, parp(r, i === 2 ? .5 : .2, (k) => f * (i === 2 ? 1 - .12 * k + .015 * Math.sin(k * 40) : 1), { lo: 520, hi: 1000, rough: .01, breath: .02 }), .4, t)); return finish(o, .1, .54, .14); }, 1, 1],
  /** a tuba with something in it */
  tuba: [(r) => { const o = buf(1.1); mix(o, parp(r, .8, (k) => 87 * (1 - .25 * smooth((k - .5) / .5)) * (1 + .05 * Math.sin(k * 60)), { lo: 260, hi: 560, rough: .05, breath: .05 }), .5); for (let i = 0; i < 5; i++) bubble(o, .1 + .12 * i, rand(r, 140, 240), .6, 1.3, 2.4); return finish(o, .13, .6, .15); }, 2, 1],
  // ---- the run
  card: [(r) => { const o = buf(.5); puff(o, r, 0, .6, .012, .05, 1800, 700, .7); chime(o, .06, 587.33, .5, .2); chime(o, .15, 880, .5, .24); return finish(o, .065, .42, .12); }, 1, 1],
  tick: [(r, s) => { const o = buf(.12); KNOCK.wood(o, r, 0, s ? 1.5 : 1.2, .7); return finish(o, .05, .36, .03); }, 2, 2],
  // ---- people: step = whose voice
  ...Object.fromEntries(Object.entries({ cheer: 'cheer', groan: 'groan' }).map(([n, v]) => [n, [VOICES[v], 2, WHO.length]])),
  click: [(r) => { const o = buf(.1); bubble(o, 0, 520, 1, .9, 1.3); return finish(o, .07, .4, .03); }, 1, 1],
};
/** sounds made with recordings: they wait for them */
export const RECORDED = new Set(['hit']);
export const ANIMALS = WHO, VOICED = ['cheer', 'groan'];
