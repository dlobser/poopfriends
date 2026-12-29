// Every effect in Poop Quest, as samples. Each function takes (r, step, take) and returns channels (one, or two) at dsp.js's SR; the dice
// are thrown inside, so another call is another take. SOUNDS[name] = [function, takes, steps]. The little ones are short and quiet by design.
// Started from Skid Marks' (poohorde/js/audio/sounds.js); new here: cluck, moo, honk, ding, munch, tap, snip, splash, friend.
import { SR, TAU, bubble, buf, clamp, drop, each, finish, glide, lerp, mix, noise, puff, rand, ring, smooth, sweep, wander } from './dsp.js';
import { VOICES, WHO, line, speak } from './voice.js';
import { clip } from './recordings.js';
import { KNOCK, bent, brassy, chime, mallet, parp, put, squelch, flecks, whoosh } from './parts.js';
import { POOP_IDS } from '../core/catalog.js';

const secs = (name, v, or = .5) => { const x = clip(name); return x ? x.length / SR / v : or; };       // how long a recording takes at speed v
/** rough low air: a big thing on its way */
function rumble(r, dur, lo, hi, trill = 14) { const x = noise(dur, r), w = wander(r, 8, dur), k = rand(r, .9, 1.1); sweep(x, 'lp', (t) => lo + (hi - lo) * (.5 + .5 * w(t)), .9); return each(x, (i, t) => x[i] * smooth(t / .12) * (1 - smooth((t - dur + .35) / .35)) * (.6 + .4 * Math.sin(TAU * trill * k * t + 2 * w(t)))); }
const bubbles = (o, r, n, t, d, lo, hi, a) => { for (let i = 0; i < n; i++) bubble(o, t + r() * d, glide(lo, hi, r()), rand(r, .3, 1) * a, rand(r, .7, 1.6), rand(r, 1.4, 2.5)); };
/** a plain round tone whose pitch is a function of time */
const pipe = (o, t0, d, f, a = 1, over = .12, att = .02, rel = .06) => { const i0 = Math.round(t0 * SR), n = Math.min(o.length - i0, Math.round(d * SR)); let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * f(t) / SR; o[i0 + i] += a * (Math.sin(ph) + over * Math.sin(2 * ph) + over * .6 * Math.sin(3 * ph)) * smooth(t / att) * (1 - smooth((t - d + rel) / rel)); } };
/** a recording of the owner's, let go after `len` seconds */
function piece(o, r, name, v, g, t, len, slide = 1) { const m = buf(Math.min(o.length / SR - t, len + .12)); if (!put(m, r, name, v, g, .003, slide)) return false; each(m, (i, s) => m[i] * (1 - smooth((s - len * .55) / (len * .45)))); mix(o, m, 1, t); return true; }
const both = (dur, f) => { const L = buf(dur), R = buf(dur); f(L, 1); f(R, -1); return [L, R]; };

// ---------------------------------------------------------------- farts: 0 a squeak, 1 a small one
const FARTS = [
  [['tiny-1', 1.1, 1.6], ['tiny-2', 1.15, 1.65], ['fart-2', 1.2, 1.6], ['petite', 1.2, 1.55]],
  [['fart-1', .95, 1.22], ['thunder-1', 1.05, 1.3], ['fart-4a', 1.08, 1.35], ['fart-2', .8, 1]],
];
function fart(r, s, take = 0) {
  const list = FARTS[s], [name, lo, hi] = list[take % list.length], v = rand(r, lo, hi), o = buf([.6, .85][s]), base = [215, 150][s] * rand(r, .92, 1.1), here = put(o, r, name, v, .16, .004, rand(r, .9, 1.12));
  if (!here) mix(o, parp(r, [.18, .3][s] * rand(r, .85, 1.15), (k) => base * lerp(1.1, .85, k), { rough: .05 + .03 * s }), .3, .004);
  const L = here ? Math.min(o.length / SR - .1, secs(name, v)) : .5; drop(o, .001, 165 - 14 * s, 62, .06, .04 + .015 * s, [.03, .08][s], .004);
  return finish(o.subarray(0, Math.min(o.length, Math.ceil((L + .2) * SR))).slice(), [.1, .13][s], [.5, .58][s], [.06, .08][s]);
}

/** a pie comes down: the owner's recordings, with made ones round them */
const PATS = [['fart-4a', 1], ['thunder-1', .95], ['fart-1', .9], ['fart-4b', 1.1]];
function pat(r, s, take = 0) {
  const len = .34, o = buf(.58), [name, v0] = PATS[take % PATS.length], k = 1.1 * rand(r, .93, 1.07);
  if (!piece(o, r, name, v0 * rand(r, .94, 1.08), .15, .002, len, rand(r, .92, 1.05))) mix(o, parp(r, len, (q) => 110 * k * lerp(1.2, .8, q), { rough: .1 }), .3);
  drop(o, 0, 150 * k + 30, 60, .06, .05, .55, .003); puff(o, r, 0, .4, .003, .03, 1300 * k, 260, .7, 'lp');
  mix(o, squelch(r, .14, 1200 * k, 380 * k, 700 * k, 3.4, 30), .5, .015); flecks(o, r, 4, .06, len, 420 * k, 1500 * k, .16);
  return finish(o, .105, .56, .1);
}

// ---------------------------------------------------------------- each kind of poop going off (POOPS); one that is not here sounds like the plop
const FIRE = {
  /** a wet flop */
  plop(r) { const o = buf(.34), k = rand(r, .92, 1.08); mix(o, squelch(r, .16, 820 * k, 270, 420, 2.8, 26), 1.2); drop(o, .02, 170 * k, 76, .05, .04, .8, .004); puff(o, r, .02, .5, .004, .02, 700, 300, .8, 'lp'); return finish(o, .046, .34, .08); },
  /** popcorn out of a trumpet */
  pellet(r) { const o = buf(.3), k = rand(r, .94, 1.06); drop(o, 0, 290 * k, 105, .04, .032, .8, .003); mix(o, parp(r, .09, () => 190 * k, { lo: 800, hi: 1600, rough: .05 }), .3); for (let i = 0; i < 5; i++) { const t = .008 + i * .016 + r() * .008; ring(o, t, [[1250 * k * rand(r, .85, 1.2), .012, .6]], .5, 1, .002); KNOCK.clay(o, r, t, 2 * k, .25); } return finish(o, .05, .36, .06); },
  /** a tap that has been waiting */
  pie(r) { const o = buf(.5), k = rand(r, .93, 1.07); drop(o, 0, 180, 75, .05, .05, .8, .004); for (const [t, a] of [[0, .7], [.09, .5], [.17, 1]]) mix(o, squelch(r, .13, 1500 * k, 620, 1100, 3, 40), a, t); puff(o, r, .15, .5, .03, .06, 1500, 900, .8); bubbles(o, r, 6, .05, .3, 320, 1000, .18); return finish(o, .062, .42, .1); },
};
const HIT = [
  (r) => { const o = buf(.11), k = rand(r, .88, 1.14); drop(o, 0, 300 * k, 135 * k, .03, .02, .8, .003); puff(o, r, 0, .6, .003, .012, 900 * k, 420, .8); return finish(o, .034, .26, .04); },          // wet
  (r) => { const o = buf(.24), k = rand(r, .94, 1.06); drop(o, 0, 420 * k, 120 * k, .04, .04, 1, .003); puff(o, r, 0, .8, .003, .02, 1700 * k, 600, .8); mix(o, squelch(r, .1, 1300 * k, 520, 900, 3.4, 30), .6, .01); chime(o, .012, 1318 * k, .16, .06); return finish(o, .062, .42, .06); },      // a whopper
];

// ---------------------------------------------------------------- the animals: cluck, moo, honk
/** "buk buk", and every other time "ba-GAWK" */
function cluck(r, s, take = 0) {
  const o = buf(.62), k = rand(r, .93, 1.08), beak = { lo: 1150, hi: 2300, rough: .06, breath: .1 }; let t = 0;
  for (let i = 0; i < 2 + (take & 1); i++) { const f = 430 * k * rand(r, .95, 1.06); mix(o, parp(r, .06, (q) => f * (1.15 - .3 * q), beak), .7, t); t += rand(r, .1, .13); }
  if (take & 1) mix(o, parp(r, .2, (q) => 640 * k * (1 + .35 * Math.sin(Math.PI * Math.min(1, q * 1.3))), beak), 1, t);
  return finish(o, .045, .34, .06);
}
/** "mmmOOOoo": a very large throat */
function moo(r) {
  const p = rand(r, .93, 1.07), d = rand(r, 1.05, 1.3);
  return finish(speak(r, { f0: 128, k: .6, rasp: .1 }, { dur: d, f: line([0, .82 * p], [.35, 1.12 * p], [.7, 1.05 * p], [1, .72 * p]), a: (k) => smooth(k / .14) * (1 - smooth((k - .62) / .38)), say: [[0, 'm'], [.22, 'm'], [.45, 'o'], [.8, 'u'], [1, 'u']], breath: .12, vib: .01 }), .07, .42, .12);
}
/** "ha-HONK" */
function honk(r) {
  const o = buf(.42), k = rand(r, .94, 1.07), nose = { lo: 880, hi: 1750, rough: .07, breath: .08 };
  mix(o, parp(r, .09, () => 290 * k, nose), .6); mix(o, parp(r, .24, (q) => 400 * k * (1 + .12 * Math.sin(Math.PI * q) - .12 * q), nose), 1, .11); return finish(o, .062, .42, .07);
}
/** winding up: 0 the cow (it is on its way), 1 anybody else (a neck goes up) */
const WIND = [
  (r) => { const o = buf(.6); mix(o, squelch(r, .24, 260, 480, 300, 3, 12), 1); mix(o, squelch(r, .24, 300, 620, 340, 3, 12), 1, .24); return finish(o, .042, .32, .08); },
  (r) => { const o = buf(.45); pipe(o, 0, .4, (t) => glide(220, 420, t / .4), .4, .2, .08, .1); return finish(o, .03, .24, .08); },
];

// ---------------------------------------------------------------- the score of it
/** degrees of a major scale over two octaves, in semitones */
export const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24];
const corn = (r, s) => { const o = buf(.2), f = 523.25 * Math.pow(2, SCALE[s] / 12); mallet(o, .001, f, .7); bubble(o, .004, f * .98, .35, .25, 1.6); return finish(o, .034 - .0009 * s, .26, .05); };
const notes = (o, list, a = .6, d = .26) => { for (const [t, f] of list) { mallet(o, t, f, a); chime(o, t, f, a * .5, d); } };
/** an oven door is tapped at these, in semitones above G: any order of them is a tune */
export const TAPS = [0, 2, 4, 7, 9];
const DINGS = [0, 4, 7, 12];      // each oven has its own bell
const VO = { groan: 'groan', yay: 'cheer', ow: 'ow', mmm: 'mmm' };

export const SOUNDS = {
  step: [(r) => { const o = buf(.09); KNOCK.clay(o, r, .001, 1.2 * rand(r, .9, 1.12), .7); return finish(o, .022, .18, .04); }, 4, 1],
  fart: [fart, 4, 2],
  // ---- poop
  fire: [(r, s) => (FIRE[POOP_IDS[s]] || FIRE.plop)(r), 3, POOP_IDS.length],
  hit: [(r, s) => HIT[s](r), 5, HIT.length], pat: [pat, 4, 1],
  splat: [(r, s) => { const o = buf([.2, .3][s]), k = [1.4, 1][s] * rand(r, .9, 1.1); puff(o, r, 0, 1.1, .003, [.012, .022][s], 1500 * k, 420 * k, .8); drop(o, 0, 220 * k, 95 * k, .04, .025, .6, .003); mix(o, squelch(r, [.08, .14][s], 1200 * k, 420 * k, 760 * k, 3.4, 30), 1.2, .01); return finish(o, [.03, .042][s], [.24, .32][s], .05); }, 5, 2],
  /** into water: 0 something small, 1 you */
  splash: [(r, s) => { const o = buf([.4, .8][s]), k = [1.35, .9][s] * rand(r, .92, 1.08); drop(o, 0, 210 * k, 520 * k, .07, .045, .7, .004); bubble(o, .05, 330 * k, .7, 1.5, 2.2); puff(o, r, .01, [.5, 1][s], .012, [.035, .1][s], 1500 * k, 750, .7); bubbles(o, r, [4, 12][s], .06, [.2, .45][s], 420, 1300, .25); return finish(o, [.036, .062][s], [.28, .42][s], .1); }, 3, 2],
  // ---- animals
  cluck: [cluck, 4, 1], moo: [moo, 3, 1], honk: [honk, 3, 1], wind: [(r, s) => WIND[s](r), 2, WIND.length],
  /** off goes the pie */
  lob: [(r) => { const o = buf(.5), k = rand(r, .94, 1.06); drop(o, 0, 120 * k, 330 * k, .07, .06, 1, .005); mix(o, squelch(r, .2, 700, 380, 900, 3, 24), .8, .02); return finish(o, .085, .48, .09); }, 2, 1],
  squirt: [(r) => { const o = buf(.3), k = rand(r, .94, 1.07); puff(o, r, 0, 1, .008, .035, 2700 * k, 1700, 1); drop(o, .01, 900 * k, 1300 * k, .06, .03, .18, .006); bubble(o, .08, 900 * k, .25, .8, 1.7); return finish(o, .038, .28, .07); }, 3, 1],
  // ---- you: the voices have a step for each of the cast
  ...Object.fromEntries(Object.entries(VO).map(([n, v]) => [n, [VOICES[v], 2, WHO.length]])),
  ouch: [(r) => { const o = buf(.3); KNOCK.dirt(o, r, 0, 1.1, 1); KNOCK.clay(o, r, .003, 1, .9); puff(o, r, 0, .7, .003, .02, 1500, 500, .8); drop(o, 0, 260, 90, .05, .05, .8, .003); return finish(o, .115, .58, .07); }, 3, 1],
  /** down, down, down */
  down: [(r) => { const o = buf(1.5); [392, 369.99, 349.23, 329.63].forEach((f, i) => { const d = i === 3 ? .75 : .17, x = buf(d + .05); brassy(x, r, 0, f / 2, d, 1); sweep(x, 'lp', (t) => 500 + 900 * Math.sin(Math.PI * clamp(t / d, 0, 1)), 1.4); mix(o, bent(r, x, 1, .95, .01), .6, .12 + i * .2); }); KNOCK.dirt(o, r, 0, .8, .9); return finish(o, .115, .56, .15); }, 1, 1],
  revive: [(r) => { const o = buf(1.1); notes(o, [[0, 392], [.08, 523.25], [.16, 659.26], [.26, 783.99]]); drop(o, 0, 180, 420, .15, .07, .5, .008); return finish(o, .105, .54, .2); }, 1, 1],
  /** your disguise is blown: a horn */
  alarm: [(r) => finish(both(1.2, (o) => { for (const [t, f, d] of [[0, 392, .1], [.13, 392, .1], [.26, 523.25, .5]]) { brassy(o, r, t, f, d, .4); brassy(o, r, t, f * 1.26, d, .28); } drop(o, .26, 131, 65, .06, .16, .8, .005); }), .095, .5, .25), 1, 1],
  // ---- things
  corn: [corn, 2, SCALE.length],
  /** 0 a cob, 1 a golden cob */
  cob: [(r, s) => { const o = buf([.4, .8][s]); (s ? [1046.5, 1318.5, 1568, 2093] : [1046.5, 1318.5]).forEach((f, i) => chime(o, i * .05, f, .5, s ? .22 : .1)); return finish(o, [.04, .07][s], [.28, .42][s], .12); }, 1, 2],
  /** two bites and a gulp */
  munch: [(r) => { const o = buf(.5); for (const t of [0, .13]) for (let i = 0; i < 4; i++) { const q = t + Math.pow(r(), 1.5) * .06, m = rand(r, .8, 1.4); drop(o, q, 420 * m, 190 * m, .02, .014, .5, .003); puff(o, r, q, .7, .003, .01, 1500 * m, 700, .9); } drop(o, .27, 420, 170, .05, .035, .6, .006); bubble(o, .31, 230, .8, 1.6, 2.8); return finish(o, .055, .38, .07); }, 3, 1],
  /** 0 full: a stomach that has something to say, and a bell. 1 empty: only the stomach */
  full: [(r, s) => { const o = buf(1.5); [0, .13, .25, .36, .46, .55].forEach((t, i) => { const f = 105 * Math.pow(1.13, i); drop(o, t, f * 1.5, f * .8, .06, .06, .7, .008); bubble(o, t + .04, f * 1.2, .8, 1.5, 2.8); }); mix(o, rumble(r, .8, 70, 240, 12), .9); if (!s) notes(o, [[.66, 659.26], [.8, 880], [.94, 659.26 * 2]], .55, .24); return finish(s ? o.slice(0, Math.round(1.05 * SR)) : o, [.105, .08][s], [.54, .46][s], .2); }, 1, 2],
  // ---- the kitchen
  /** an oven is done: a small bell on a spring */
  ding: [(r, s) => { const o = buf(1), f = 1174.7 * Math.pow(2, DINGS[s] / 12); KNOCK.wood(o, r, 0, 1.6, .12); ring(o, .004, [[f, .2, 1], [f * 2.01, .1, .28], [f * 3.9, .03, .1]], .7, 1, .003); return finish(o, .048, .3, .2); }, 1, DINGS.length],
  /** a knuckle on an oven door */
  tap: [(r, s) => { const o = buf(.16), f = 392 * Math.pow(2, TAPS[s] / 12); ring(o, 0, [[f, .032, 1], [f * 2.76, .014, .3]], .7, 1, .002); KNOCK.clay(o, r, 0, 1.6 * rand(r, .95, 1.05), .35); return finish(o, .046, .32, .05); }, 3, TAPS.length],
  /** scissors: snip, snip, snip */
  snip: [(r) => { const o = buf(.56); for (const t of [0, .17, .34]) { const k = rand(r, .94, 1.07); puff(o, r, t, .5, .02, .014, 2300 * k, 3900, 1.6); ring(o, t + .045, [[2350 * k, .014, .5], [3400 * k, .009, .3]], .5, 1, .002); KNOCK.clay(o, r, t + .045, 2 * k, .2); } return finish(o, .038, .28, .06); }, 2, 1],
  /** 0 something is put away, 1 something is bought */
  buy: [(r, s) => { const o = buf(.9); drop(o, 0, 150, 420, .07, .05, .9, .004); KNOCK.clay(o, r, .02, .8, .7); mix(o, squelch(r, .12, 700, 380, 900, 3, 24), .5, .03); notes(o, s ? [[.1, 659.26], [.17, 783.99], [.24, 987.77]] : [[.1, 523.25], [.18, 783.99]], .5, .22); return finish(o, .095, .5, .15); }, 1, 2],
  /** a new place: the door */
  door: [(r) => { const o = buf(1.5); mix(o, parp(r, .6, (k) => 95 * (1 + .5 * Math.sin(2.6 * k)), { lo: 700, hi: 1500, rough: .2, breath: .05 }), .5); drop(o, .72, 140, 58, .06, .1, 1.1, .005); KNOCK.wood(o, r, .72, .5, 1); KNOCK.wood(o, r, .84, .62, .4); return finish(o, .1, .54, .15); }, 1, 1],
  /** one of us! */
  friend: [(r) => finish(both(2.1, (o) => { notes(o, [[0, 523.25], [.1, 659.26], [.2, 783.99], [.36, 659.26], [.46, 783.99], [.56, 1046.5]], .6, .3); for (const f of [523.25, 659.26, 783.99]) { brassy(o, r, 0, f / 2, .16, .12); brassy(o, r, .56, f, .7, .16); } [1318.5, 1568, 2093, 2637].forEach((f, i) => chime(o, .7 + .09 * i, f, .24, .36)); drop(o, .56, 131, 131, .1, .18, .5, .006); }), .12, .58, .35), 1, 1],
  // ---- odds and ends
  whoosh: [(r) => finish(whoosh(r, .4, 420, 1500 * rand(r, .9, 1.1), 500, 1.3, .45), .045, .34, .08), 3, 1],
  click: [() => { const o = buf(.1); bubble(o, 0, 520, 1, .9, 1.3); return finish(o, .07, .4, .03); }, 1, 1],
  tick: [(r) => { const o = buf(.08); KNOCK.wood(o, r, .001, 1.5 * rand(r, .97, 1.03), .6); return finish(o, .045, .3, .03); }, 2, 1],
  /** something is on its way */
  swirl: [(r) => { const o = buf(.6); mix(o, whoosh(r, .5, 380, 1200, 520, 1.6, .5), 1); [420, 520, 640].forEach((f, i) => bubble(o, .08 + .11 * i, f, .35, 1, 2)); return finish(o, .06, .4, .1); }, 1, 1],
  back: [() => { const o = buf(.12); bubble(o, 0, 360, 1, .7, 1.5); return finish(o, .06, .38, .03); }, 1, 1],
};
export const VOICED = Object.keys(VO), CAST = WHO;
/** sounds made with recordings: they wait for them */
export const RECORDED = new Set(['fart', 'pat']);
