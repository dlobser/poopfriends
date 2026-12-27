// Every effect in Skid Marks, as samples. Each function takes (r, step, take) and returns channels (one, or two) at dsp.js's SR; the dice
// are thrown inside, so another call is another take. SOUNDS[name] = [function, takes, steps]. `step` is a size, a weapon, a cleaner, a
// boss or a friend, in the catalog's order. Blasts and the Big One are made of the owner's own recordings (recordings.js) with made ones
// round them. The little ones are short and quiet by design: hundreds of them play in a minute, and the big ones have to land.
// Started from the story studio's (poostudio/js/audio/sounds.js).
import { SR, Svf, TAU, bubble, buf, clamp, drop, each, finish, glide, lerp, loop, mix, noise, puff, rand, ring, smooth, sweep, wander } from './dsp.js';
import { VOICES, WHO, line, speak } from './voice.js';
import { clip } from './recordings.js';
import { KNOCK, bent, boing, brassy, chime, flecks, mallet, parp, put, squelch, whoosh } from './parts.js';
import { BOSS_IDS, ENEMY_IDS, WEAPON_IDS } from '../core/catalog.js';

const secs = (name, v, or = .5) => { const x = clip(name); return x ? x.length / SR / v : or; };       // how long a recording takes at speed v
/** rough low air: a big thing on its way */
function rumble(r, dur, lo, hi, trill = 14) { const x = noise(dur, r), w = wander(r, 8, dur), k = rand(r, .9, 1.1); sweep(x, 'lp', (t) => lo + (hi - lo) * (.5 + .5 * w(t)), .9); return each(x, (i, t) => x[i] * smooth(t / .12) * (1 - smooth((t - dur + .35) / .35)) * (.6 + .4 * Math.sin(TAU * trill * k * t + 2 * w(t)))); }
const bubbles = (o, r, n, t, d, lo, hi, a) => { for (let i = 0; i < n; i++) bubble(o, t + r() * d, glide(lo, hi, r()), rand(r, .3, 1) * a, rand(r, .7, 1.6), rand(r, 1.4, 2.5)); };
/** what a beaten cleaner turns into */
const suds = (o, r, t, n = 5, a = .3) => { for (let i = 0; i < n; i++) bubble(o, t + i * .028 + r() * .02, rand(r, 900, 2300), a * rand(r, .4, 1), .7, 1.5); };
/** a plain round tone whose pitch is a function of time */
const pipe = (o, t0, d, f, a = 1, over = .12, att = .02, rel = .06) => { const i0 = Math.round(t0 * SR), n = Math.min(o.length - i0, Math.round(d * SR)); let ph = 0; for (let i = 0; i < n; i++) { const t = i / SR; ph += TAU * f(t) / SR; o[i0 + i] += a * (Math.sin(ph) + over * Math.sin(2 * ph) + over * .6 * Math.sin(3 * ph)) * smooth(t / att) * (1 - smooth((t - d + rel) / rel)); } };
/** an electric motor: a buzz with air in it, its speed f(t) in Hz and its loudness a(t) */
function motor(r, dur, f, a, bright = 5) { const o = buf(dur), w = wander(r, 9, dur + .1), q = new Svf(700, .8); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, h = f(t); ph += h * (1 + .015 * w(t)) / SR; let y = 0; for (let k = 1; k < 8; k++) y += Math.sin(TAU * k * ph) / k; if ((i & 15) === 0) q.set(clamp(h * bright, 120, 3200), .8); q.run(y * .5 + (r() * 2 - 1) * .5); o[i] = (q.lp + q.bp * .5) * a(t); } return o; }
/** a thin sheet or a stiff brush: many tiny ticks. rate(k) says how thick they fall */
const rattle = (o, r, t, d, n, k0, k1, a, kind = 'wood') => { for (let i = 0; i < n; i++) { const k = i / n; KNOCK[kind](o, r, t + d * k + r() * d / n * .5, lerp(k0, k1, k) * rand(r, .9, 1.12), a * rand(r, .5, 1)); } };
/** a recording of the owner's, let go after `len` seconds */
function piece(o, r, name, v, g, t, len, slide = 1) { const m = buf(Math.min(o.length / SR - t, len + .12)); if (!put(m, r, name, v, g, .003, slide)) return false; each(m, (i, s) => m[i] * (1 - smooth((s - len * .55) / (len * .45)))); mix(o, m, 1, t); return true; }
const both = (dur, f) => { const L = buf(dur), R = buf(dur); f(L, 1); f(R, -1); return [L, R]; };

// ---------------------------------------------------------------- farts: 0 a squeak, 1 a small one (they slip out on a walk)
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

// ---------------------------------------------------------------- blasts. step 0 a blob from the ceiling, 1 a pat, 2 a log, 3 something enormous
const BLAST = [
  [['tiny-2', 1], ['fart-2', 1.05], ['tiny-1', .95], ['petite', 1.25], ['fart-1', 1.2]],
  [['fart-4a', 1], ['thunder-1', .95], ['fart-1', .9], ['fart-4b', 1.1]],
  [['thunder-2', .92], ['thunder-4', 1], ['deep-wet-3', .98], ['splatter', 1]],
  [['explosive-2', .88], ['thunder-3', .88], ['deep-wet-1', .86], ['explosive-1', .84]],
];
function blast(r, s, take = 0) {
  const len = [.2, .34, .5, .85][s], o = buf(len + [.16, .24, .32, .5][s]), [name, v0] = BLAST[s][take % BLAST[s].length], k = [1.5, 1.1, .85, .65][s] * rand(r, .93, 1.07);
  if (!piece(o, r, name, v0 * rand(r, .94, 1.08), .15, .002, len, rand(r, .92, 1.05))) mix(o, parp(r, len, (q) => 110 * k * lerp(1.2, .8, q), { rough: .1 }), .3);
  drop(o, 0, 150 * k + 30, 46 + 14 * k, .06, [.03, .05, .08, .15][s], [.35, .55, .8, 1.1][s], .003); puff(o, r, 0, [.3, .4, .5, .6][s], .003, [.02, .03, .05, .1][s], 1300 * k, 260, .7, 'lp');
  mix(o, squelch(r, [.09, .14, .2, .32][s], 1200 * k, 380 * k, 700 * k, 3.4, 30), .5, .015); flecks(o, r, [2, 4, 8, 14][s], .06, len, 420 * k, 1500 * k, .16);
  return finish(o, [.07, .105, .135, .175][s], [.42, .56, .66, .74][s], .1);
}
/** the Big One: it is all of it. The door goes, two or three of the recordings on top of each other, the floor shakes, and then it rains */
function big(r, s, take = 0) {
  const D = 3.2, m = buf(D), recs = [[['explosive-1', .74, 0], ['thunder-3', .7, .1], ['deep-wet-1', .74, .95]], [['explosive-2', .78, 0], ['thunder-4', .66, .08], ['splatter', .72, .8]], [['thunder-3', .78, 0], ['explosive-1', .62, .14], ['deep-wet-3', .72, 1.05]]][take % 3];
  recs.forEach(([n, v, t], i) => { if (!put(m, r, n, v * rand(r, .97, 1.03), .16 - .02 * i, t + .003, .94)) mix(m, parp(r, .9, (k) => 74 * lerp(1.15, .8, k), { rough: .14 }), .3, t); });
  const low = rumble(r, 2, 55, 190, 13);
  return finish(both(D, (o, side) => {
    const d = side > 0 ? .002 : .006; mix(o, m, 1, d); mix(o, low, 1.5, d); drop(o, 0, 170, 38, .12, .3, 1.5, .004); drop(o, .02, 90, 34, .2, .4, .7, .01); puff(o, r, 0, .8, .004, .12, 1700, 240, .6, 'lp'); mix(o, squelch(r, .5, 1100, 300, 600, 2.8, 22), .7, .02 + d);
    for (let i = 0; i < 20; i++) { const t = .55 + 1.7 * Math.pow(r(), 1.3), f = rand(r, 240, 900), a = .5 * (1 - (t - .55) / 2.2); drop(o, t, f, f * .45, .03, .025, a * .5, .003); bubble(o, t + .02, f, a * .6, 1.3, 2); }       // what went up
  }), .24, .8, .4);
}

// ---------------------------------------------------------------- each weapon going off (WEAPON_IDS)
const FIRE = {
  /** a spit */
  squirt(r) { const o = buf(.17), k = rand(r, .92, 1.1); drop(o, 0, 480 * k, 980 * k, .035, .02, .7, .003); puff(o, r, 0, .55, .003, .014, 2200 * k, 1200, 1); bubble(o, .03, 700 * k, .3, 1, 1.8); return finish(o, .042, .32, .05); },
  /** a lawn sprinkler, once round */
  sprinkler(r) { const o = buf(.3), k = rand(r, .93, 1.07); for (let i = 0; i < 7; i++) { const t = i * .026; puff(o, r, t, .7 - .05 * i, .003, .009, (1500 + 210 * i) * k, 1100, 1.4); bubble(o, t + .006, (520 + 70 * i) * k, .22, 1, 1.8); } return finish(o, .036, .28, .06); },
  /** "thoonk" out of a drainpipe */
  log(r) { const o = buf(.5), k = rand(r, .94, 1.06); drop(o, 0, 135 * k, 400 * k, .09, .06, 1, .004); bubble(o, .05, 230 * k, .7, 1.6, 2.6); mix(o, whoosh(r, .4, 320, 900, 500, 1.2, .3), .5, .04); return finish(o, .062, .42, .08); },
  /** nothing at all, nearly */
  cloud(r) { const o = buf(.75), x = noise(.7, r), k = rand(r, .9, 1.1); sweep(x, 'bp', (t) => glide(950, 420, t / .7) * k, .8); each(x, (i, t) => x[i] * Math.pow(Math.sin(Math.PI * clamp(t / .7, 0, 1)), 1.6)); mix(o, x, 1); mix(o, parp(r, .3, (q) => 88 * k * (1 - .2 * q), { lo: 300, hi: 620, rough: .12, breath: .3 }), .16, .12); return finish(o, .022, .16, .12); },
  /** popcorn out of a trumpet */
  corn(r) { const o = buf(.3), k = rand(r, .94, 1.06); drop(o, 0, 290 * k, 105, .04, .032, .8, .003); mix(o, parp(r, .09, () => 190 * k, { lo: 800, hi: 1600, rough: .05 }), .3); for (let i = 0; i < 5; i++) { const t = .008 + i * .016 + r() * .008; ring(o, t, [[1250 * k * rand(r, .85, 1.2), .012, .6]], .5, 1, .002); KNOCK.clay(o, r, t, 2 * k, .25); } return finish(o, .05, .36, .06); },
  flies(r) { return bite(r); },
  /** a tap that has been waiting */
  runs(r) { const o = buf(.5), k = rand(r, .93, 1.07); drop(o, 0, 180, 75, .05, .05, .8, .004); for (const [t, a] of [[0, .7], [.09, .5], [.17, 1]]) mix(o, squelch(r, .13, 1500 * k, 620, 1100, 3, 40), a, t); puff(o, r, .15, .5, .03, .06, 1500, 900, .8); bubbles(o, r, 6, .05, .3, 320, 1000, .18); return finish(o, .062, .42, .1); },
  /** a wet flop */
  pats(r) { const o = buf(.34), k = rand(r, .92, 1.08); mix(o, squelch(r, .16, 820 * k, 270, 420, 2.8, 26), 1.2); drop(o, .02, 170 * k, 76, .05, .04, .8, .004); puff(o, r, .02, .5, .004, .02, 700, 300, .8, 'lp'); return finish(o, .046, .34, .08); },
  /** something bent, going round and round */
  curly(r) { const o = buf(.52), k = rand(r, .94, 1.07), x = whoosh(r, .48, 480 * k, 1250 * k, 700 * k, 1.6, .4); each(x, (i, t) => x[i] * (.3 + .7 * Math.pow(.5 + .5 * Math.sin(TAU * 11 * t), 1.5))); mix(o, x, 1); pipe(o, 0, .46, (t) => (330 + 60 * Math.sin(TAU * 11 * t)) * k, .22, .1, .03, .25); return finish(o, .04, .3, .1); },
  /** a slide whistle a long way up */
  rain(r) { const o = buf(.42), k = rand(r, .9, 1.1); pipe(o, 0, .36, (t) => glide(1500, 560, t / .36) * k, .5, .04, .05, .16); bubble(o, .3, 620 * k, .35, 1, 2); return finish(o, .024, .18, .08); },
};
/** a fly that means it */
function bite(r) { const o = buf(.13), f = rand(r, 230, 290), q = new Svf(1100, 1.4); let ph = 0; for (let i = 0; i < .11 * SR; i++) { const t = i / SR; ph += f * (1 + 2.2 * t) / SR; let y = 0; for (let k = 1; k < 6; k++) y += Math.sin(TAU * k * ph) / k; q.run(y); o[i] = q.bp * smooth(t / .012) * (1 - smooth((t - .04) / .07)); } return finish(o, .026, .22, .03); }
const HIT = [
  (r) => { const o = buf(.11), k = rand(r, .88, 1.14); drop(o, 0, 300 * k, 135 * k, .03, .02, .8, .003); puff(o, r, 0, .6, .003, .012, 900 * k, 420, .8); return finish(o, .034, .26, .04); },          // wet
  (r) => { const o = buf(.08), k = rand(r, .88, 1.14); ring(o, 0, [[980 * k, .013, 1], [1650 * k, .008, .4]], .6, 1, .002); KNOCK.clay(o, r, 0, 1.7 * k, .4); return finish(o, .026, .22, .03); },      // a kernel
  bite,
  (r) => { const o = buf(.24), k = rand(r, .94, 1.06); drop(o, 0, 420 * k, 120 * k, .04, .04, 1, .003); puff(o, r, 0, .8, .003, .02, 1700 * k, 600, .8); mix(o, squelch(r, .1, 1300 * k, 520, 900, 3.4, 30), .6, .01); chime(o, .012, 1318 * k, .16, .06); return finish(o, .062, .42, .06); },      // a whopper
];

// ---------------------------------------------------------------- the cleaners (ENEMY_IDS): how each one says it is here, and how each one goes
const DIE = {
  /** slips out of somebody's hand */
  soap(r) { const o = buf(.36), k = rand(r, .92, 1.1); pipe(o, 0, .13, (t) => glide(620, 1500, t / .12) * k, .5, .08, .012, .05); mix(o, squelch(r, .1, 900 * k, 1900, 2400, 4, 20), .4); suds(o, r, .1, 6, .4); return o; },
  /** unrolls, all of it */
  roll(r) { const o = buf(.36), n = 9; for (let i = 0; i < n; i++) puff(o, r, i * .02 + .004 * i * i * .18, .8 * (1 - i / 14), .003, .008, 2100 - 110 * i, 1300, 1.1); drop(o, .2, 330, 190, .03, .025, .4, .004); suds(o, r, .22, 3, .25); return o; },
  /** wrung out */
  sponge(r) { const o = buf(.52), k = rand(r, .92, 1.08); mix(o, squelch(r, .3, 340 * k, 860 * k, 300, 3.2, 18), 1.4); mix(o, squelch(r, .2, 900 * k, 420, 1200, 4, 26), .6, .16); bubble(o, .3, 300, .6, 1.5, 2.4); suds(o, r, .32, 4, .25); return o; },
  /** its last squirt */
  spray(r) { const o = buf(.46), k = rand(r, .94, 1.06); for (const [t, a] of [[0, 1], [.1, .7], [.18, .4]]) puff(o, r, t, a, .006, .024, 2900 * k, 2000, 1); KNOCK.wood(o, r, .27, 1.25 * k, .6); KNOCK.wood(o, r, .34, 1.45 * k, .3); suds(o, r, .06, 4, .25); return o; },
  /** a stick on a tiled floor */
  brush(r) { const o = buf(.46), k = rand(r, .94, 1.06); rattle(o, r, 0, .11, 8, 2, 1.6, .28); for (const [t, a] of [[.1, 1], [.2, .55], [.27, .3]]) KNOCK.wood(o, r, t, .82 * k, a); suds(o, r, .2, 3, .2); return o; },
  /** a wet head of hair and a long pole */
  mop(r) { const o = buf(.6), k = rand(r, .94, 1.06); mix(o, squelch(r, .2, 1100 * k, 360, 620, 2.6, 24), 1.3); drop(o, 0, 140, 70, .05, .05, .8, .004); for (const [t, a] of [[.2, .9], [.33, .5], [.42, .25]]) KNOCK.wood(o, r, t, .6 * k, a); suds(o, r, .26, 4, .22); return o; },
  /** squeak */
  duck(r) { const o = buf(.42), k = rand(r, .92, 1.1); mix(o, parp(r, .11, (q) => glide(700, 1150, smooth(q)) * k, { lo: 1300, hi: 2300, rough: .02, breath: .1 }), .9); mix(o, parp(r, .17, (q) => glide(1000, 480, smooth(q)) * k, { lo: 1200, hi: 2200, rough: .02, breath: .14 }), .7, .14); suds(o, r, .22, 5, .25); return o; },
  /** switches itself off */
  robovac(r) { const o = buf(.72); for (const [t, f] of [[0, 880], [.11, 698.5], [.22, 523.25]]) pipe(o, t, .1, () => f, .5, .3, .008, .03); mix(o, motor(r, .4, (t) => glide(190, 42, t / .38), (t) => smooth(t / .03) * (1 - smooth((t - .15) / .24))), .5, .26); KNOCK.clay(o, r, .62, .8, .7); suds(o, r, .3, 3, .18); return o; },
  /** pfffff, and the can */
  freshener(r) { const o = buf(.62), x = noise(.42, r); sweep(x, 'bp', (t) => glide(3300, 1300, t / .42), .9); each(x, (i, t) => x[i] * smooth(t / .02) * Math.exp(-t / .13) * (1 - smooth((t - .3) / .12))); mix(o, x, 1); for (const [t, a] of [[.3, .5], [.41, .25]]) ring(o, t, [[1240, .06, 1], [1975, .04, .5], [2890, .02, .25]], a, 1, .003); suds(o, r, .1, 4, .2); return o; },
  /** a big jug tips over */
  bleach(r) { const o = buf(.78), k = rand(r, .94, 1.06); drop(o, 0, 150 * k, 74, .05, .06, .9, .004); [0, .14, .26, .36, .45].forEach((t, i) => { const f = (190 + 34 * i) * k; drop(o, .04 + t, f * 1.6, f * .8, .05, .035, .5, .006); bubble(o, .07 + t, f, .8, 1.6, 2.8); }); suds(o, r, .4, 4, .22); return o; },
};
const DIE_LEVEL = { soap: .05, roll: .042, sponge: .065, spray: .055, brush: .06, mop: .068, duck: .062, robovac: .075, freshener: .06, bleach: .078 };
const CALL = {
  soap(r) { const o = buf(.4); for (const t of [0, .11, .22]) mix(o, parp(r, .07, (k) => glide(900, 1250, k) * rand(r, .95, 1.05), { lo: 1500, hi: 2500, rough: .02, breath: .12 }), .6, t); return o; },
  roll(r) { const o = buf(.45); for (let i = 0; i < 14; i++) puff(o, r, i * .026, .3 + .5 * Math.sin(Math.PI * i / 14), .003, .008, 1500 + 60 * i, 1100, 1.2); return o; },
  sponge(r) { const o = buf(.5); mix(o, squelch(r, .2, 300, 560, 380, 3, 16), 1); mix(o, squelch(r, .2, 340, 640, 400, 3, 16), 1, .22); return o; },
  spray(r) { const o = buf(.4); for (const t of [0, .15]) { KNOCK.wood(o, r, t, 1.7, .4); puff(o, r, t + .03, .8, .006, .022, 2900, 2100, 1); } return o; },
  brush(r) { const o = buf(.45); rattle(o, r, 0, .32, 16, 1.7, 2.1, .4); return o; },
  mop(r) { const o = buf(.55); mix(o, squelch(r, .2, 800, 380, 560, 2.6, 24), 1); KNOCK.wood(o, r, .24, .62, .8); mix(o, squelch(r, .16, 700, 340, 500, 2.6, 24), .7, .3); return o; },
  duck(r) { const o = buf(.42); for (const [t, k] of [[0, 1], [.17, .92]]) mix(o, parp(r, .13, (q) => 520 * k * (1 + .18 * Math.sin(Math.PI * q)), { lo: 1100, hi: 2000, rough: .03, breath: .06 }), .8, t); return o; },
  robovac(r) { const o = buf(.6); for (const [t, f] of [[0, 523.25], [.12, 784]]) pipe(o, t, .1, () => f, .5, .3, .008, .03); mix(o, motor(r, .34, (t) => glide(60, 170, t / .3), (t) => smooth(t / .06) * (1 - smooth((t - .16) / .16))), .4, .22); return o; },
  freshener(r) { const o = buf(.6); for (const [t, a] of [[0, .3], [.09, .3]]) ring(o, t, [[1240, .03, 1], [1975, .02, .5]], a, 1, .003); puff(o, r, .18, .9, .03, .09, 3000, 2200, .9); return o; },
  bleach(r) { const o = buf(.6); [0, .16, .3].forEach((t, i) => { const f = 170 + 24 * i; drop(o, t, f * 1.6, f * .8, .05, .04, .5, .006); bubble(o, t + .04, f, .8, 1.6, 2.8); }); return o; },
};

/** winding up to something: 0 the brush, 1 the spray bottle, 2 the bleach, 3 anybody else, then the four bosses */
const WIND = [
  (r) => { const o = buf(.72); rattle(o, r, 0, .62, 26, 1.1, 2.1, .4); pipe(o, 0, .66, (t) => glide(150, 330, t / .66), .16, .3, .2, .1); return finish(o, .045, .34, .08); },
  (r) => { const o = buf(.42); mix(o, parp(r, .3, (k) => 240 * (1 + .8 * k), { lo: 900, hi: 1900, rough: .06, breath: .08 }), .5); KNOCK.wood(o, r, .32, 1.8, .4); return finish(o, .026, .22, .06); },
  (r) => { const o = buf(.6); mix(o, squelch(r, .24, 260, 480, 300, 3, 12), 1); mix(o, squelch(r, .24, 300, 620, 340, 3, 12), 1, .24); return finish(o, .042, .32, .08); },
  (r) => { const o = buf(.45); pipe(o, 0, .4, (t) => glide(220, 420, t / .4), .4, .2, .08, .1); return finish(o, .03, .24, .08); },
  (r) => { const o = buf(1); mix(o, parp(r, .85, (k) => 78 * (1 + 1.6 * k * k), { lo: 420, hi: 900, rough: .1, breath: .12 }), .9); mix(o, squelch(r, .8, 260, 420, 900, 4, 14), .6); return finish(o, .1, .52, .1); },          // rubber, bending
  (r) => { const o = buf(1.1); mix(o, squelch(r, 1, 220, 520, 1300, 4, 9), 1.5); bubbles(o, r, 9, .1, .8, 160, 520, .3); return finish(o, .1, .52, .12); },                                                                // a long drink
  (r) => { const o = motor(r, 1.15, (t) => glide(34, 165, t / 1.05), (t) => smooth(t / .15) * (1 - smooth((t - .95) / .2))); for (let t = .08, g = .2; t < .95; t += g, g *= .84) KNOCK.clay(o, r, t, .7, .5); return finish(o, .1, .54, .1); },
  (r) => { const o = motor(r, 1.15, (t) => glide(70, 300, t / 1), (t) => smooth(t / .12) * (1 - smooth((t - .95) / .2)), 6); pipe(o, .1, .95, (t) => glide(240, 760, t / .95), .2, .1, .3, .2); return finish(o, .11, .56, .1); },
];
/** off it goes: 0 the brush, 1 a boss */
const DASH = [
  (r) => { const o = buf(.62); mix(o, whoosh(r, .5, 700, 2100, 900, 1.3, .25), 1); rattle(o, r, .02, .4, 14, 1.9, 1.3, .22); return finish(o, .052, .38, .1); },
  (r) => { const o = buf(1); mix(o, whoosh(r, .85, 180, 900, 260, 1, .3), 1.3); mix(o, rumble(r, .85, 60, 240, 15), 1); drop(o, 0, 130, 60, .1, .12, .8, .01); return finish(o, .13, .6, .14); },
];
const SQUIRT = [
  (r) => { const o = buf(.3), k = rand(r, .94, 1.07); puff(o, r, 0, 1, .008, .035, 2700 * k, 1700, 1); drop(o, .01, 900 * k, 1300 * k, .06, .03, .18, .006); bubble(o, .08, 900 * k, .25, .8, 1.7); return finish(o, .038, .28, .07); },
  (r) => { const o = buf(.7); mix(o, squelch(r, .26, 520, 1100, 420, 3, 24), 1.2); puff(o, r, .03, .7, .012, .08, 1700, 700, .9); bubbles(o, r, 12, .05, .45, 300, 1100, .24); drop(o, 0, 150, 66, .06, .07, .7, .005); return finish(o, .1, .52, .12); },
];
const LOB = [
  (r) => { const o = buf(.55); for (const [t, f] of [[0, 220], [.08, 290]]) { drop(o, t, f * 1.6, f * .8, .05, .04, .5, .006); bubble(o, t + .03, f, .7, 1.7, 2.6); } mix(o, whoosh(r, .4, 420, 1200, 600, 1.4, .35), .7, .08); return finish(o, .05, .38, .09); },
  (r) => { const o = buf(.5), k = rand(r, .94, 1.06); drop(o, 0, 120 * k, 330 * k, .07, .06, 1, .005); mix(o, squelch(r, .2, 700, 380, 900, 3, 24), .8, .02); return finish(o, .085, .48, .09); },
];

// ---------------------------------------------------------------- the bosses (BOSS_IDS)
const dread = (o, r, t, a) => { for (const [k, f, d] of [[0, 98, .22], [.28, 98, .22], [.56, 116.5, 1.05]]) { brassy(o, r, t + k, f, d, a); brassy(o, r, t + k, f * 1.5, d, a * .6); drop(o, t + k, f, f / 2, .06, .16, a * 1.6, .006); } };
const BOSSIN = [
  (o, r) => { for (const [t, f] of [[0, 210], [.34, 250], [.68, 190]]) { mix(o, parp(r, .2, (k) => f * (1 + .7 * k), { lo: 460, hi: 1000, rough: .08 }), .5, t); drop(o, t + .2, 190, 640, .05, .04, .9, .004); bubble(o, t + .22, 190, .8, 1.6, 2.6); } },
  (o, r) => { mix(o, squelch(r, 1.1, 180, 420, 240, 3, 8), 2); bubbles(o, r, 16, .1, 1, 110, 420, .4); },
  (o, r) => { mix(o, motor(r, 1.2, (t) => glide(28, 130, t / 1.1), (t) => smooth(t / .2) * (1 - smooth((t - .9) / .3))), 1); for (const t of [.1, .38, .62, .82, .98]) { KNOCK.tile(o, r, t, .42, .5); drop(o, t, 120, 60, .05, .07, .6, .004); } },
  (o, r) => { mix(o, motor(r, 1.3, (t) => glide(48, 230, t / 1.1), (t) => smooth(t / .15) * (1 - smooth((t - 1) / .3)), 6), 1.1); pipe(o, .15, 1.1, (t) => glide(180, 620, t / 1.1) * (1 + .02 * Math.sin(TAU * 7 * t)), .25, .2, .3, .2); },
];
const bossin = (r, s) => finish(both(1.9, (o) => { const x = buf(1.5); BOSSIN[s](x, r); mix(o, x, 1, .3); mix(o, rumble(r, 1.5, 60, 200, 11), .5, .2); }), .15, .68, .3);       // over the drums of `wave` 1; it lands (`slam`) 1.6 s after
/** temper: a growl that climbs, with the boss's own noise in it */
const bossrage = (r, s) => finish(both(1.5, (o) => { mix(o, speak(r, { f0: [120, 88, 70, 62][s], k: [.8, .72, .62, .56][s], rasp: .5 }, { dur: 1.15, f: line([0, .8], [.6, 1.5], [1, 1.2]), a: (k) => smooth(k / .15) * (1 - smooth((k - .7) / .3)), say: [[0, 'er'], [.5, 'a'], [1, 'er']], breath: .3, trill: 26, trillDepth: .7 }), 1.1); mix(o, WIND[4 + s](r)[0], 1.5); drop(o, 0, 140, 46, .1, .2, .9, .006); }), .17, .72, .2);
const tada = (o, r, t) => { for (const [k, d, v] of [[0, .11, [261.63, 329.63, 392]], [.17, .11, [293.66, 349.23, 440]], [.34, .8, [392, 523.25, 659.26]]]) for (const f of v) brassy(o, r, t + k, f, d, .3); [1046.5, 1318.5, 1568, 2093].forEach((f, i) => chime(o, t + .36 + .06 * i, f, .3, .4)); };
const BOSSOUT = [
  (o, r) => { for (let i = 0; i < 5; i++) { const t = i * .17, f = 330 - 40 * i; drop(o, t, f * .7, f * 2, .04, .035, .8, .004); bubble(o, t + .03, f, .7, 1.5, 2.6); } mix(o, parp(r, .6, (k) => 190 * (1 - .6 * k), { lo: 460, hi: 1000, rough: .1 }), .7, .8); },
  (o, r) => { mix(o, squelch(r, 1.2, 700, 260, 160, 3, 14), 2.2); bubbles(o, r, 26, .1, 1.2, 140, 900, .34); },
  (o, r) => { mix(o, motor(r, 1.3, (t) => glide(170, 26, t / 1.25), (t) => smooth(t / .05) * (1 - smooth((t - 1) / .3))), .9); for (let t = .1, g = .1; t < 1.35; t += g, g *= 1.13) { KNOCK.tile(o, r, t, rand(r, .35, .6), .5); drop(o, t, 130, 66, .04, .05, .5, .004); } boing(o, 1.1, 190, { decay: .16, amp: .7 }); },
  (o, r) => { mix(o, motor(r, 1.4, (t) => glide(290, 30, Math.pow(t / 1.35, .8)) * (1 + .12 * Math.sin(TAU * 9 * t)), (t) => smooth(t / .05) * (1 - smooth((t - 1.1) / .3)), 6), 1.1); for (const t of [.5, .8, 1.05]) mix(o, squelch(r, .2, 900, 300, 700, 3, 24), .8, t); },
];
const bossout = (r, s, take = 0) => { const D = 4.1, m = buf(D); piece(m, r, ['explosive-1', 'deep-wet-1', 'thunder-4', 'thunder-3'][s], [.8, .74, .72, .64][s], .17, 1.45, 1.1); return finish(both(D, (o, side) => { BOSSOUT[s](o, r); mix(o, m, 1, side > 0 ? 0 : .004); drop(o, 1.45, 150, 34, .14, .34, 1.7, .005); puff(o, r, 1.45, 1, .005, .12, 1400, 220, .6, 'lp'); for (let i = 0; i < 16; i++) bubble(o, 1.6 + r() * .9, rand(r, 500, 1900), .2, .8, 1.6); tada(o, r, 2.25); }), .2, .76, .35); };

// ---------------------------------------------------------------- the score of it: corn, levels, cards
/** degrees of a major scale over two octaves, in semitones */
export const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24];
const corn = (r, s) => { const o = buf(.2), f = 523.25 * Math.pow(2, SCALE[s] / 12); mallet(o, .001, f, .7); bubble(o, .004, f * .98, .35, .25, 1.6); return finish(o, .034 - .0009 * s, .26, .05); };
const notes = (o, list, a = .6, d = .26) => { for (const [t, f] of list) { mallet(o, t, f, a); chime(o, t, f, a * .5, d); } };
const VO = { strain: 'strain', aah: 'aah', groan: 'groan', yay: 'cheer', ow: 'ow', giggle: 'giggle', mmm: 'mmm', effort: 'effort' };
const listed = (ids, f, takes) => [(r, s, t) => f(ids[s], r, t), takes, ids.length];

export const SOUNDS = {
  // ---- what never stops: 0 on a clean floor, 1 on a dirty one, 2 standing still
  patter: [(r, s) => { const o = buf([.12, .15, .24][s]), k = rand(r, .93, 1.08); drop(o, 0, [330, 290, 230][s] * k, [170, 140, 110][s] * k, .035, [.018, .02, .035][s], .7, .004); bubble(o, .014, [430, 370, 270][s] * k, .5, 1.2, 2.2); mix(o, squelch(r, [.05, .08, .1][s], 800 * k, 400, 560, 3, 26), [.3, .7, .6][s], .004); return finish(o, [.034, .036, .038][s], [.26, .28, .3][s], .05); }, 6, 3],
  step: [(r) => { const o = buf(.09); KNOCK.clay(o, r, .001, 1.2 * rand(r, .9, 1.12), .7); return finish(o, .017, .14, .04); }, 4, 1],
  fart: [fart, 4, 2],
  // ---- weapons and what they do
  fire: listed(WEAPON_IDS, (id, r) => (FIRE[id] || FIRE.squirt)(r), 3),
  hit: [(r, s) => HIT[s](r), 5, HIT.length],
  blast: [blast, 5, 4], big: [big, 3, 1],
  splat: [(r, s) => { const o = buf([.2, .3][s]), k = [1.4, 1][s] * rand(r, .9, 1.1); puff(o, r, 0, 1.1, .003, [.012, .022][s], 1500 * k, 420 * k, .8); drop(o, 0, 220 * k, 95 * k, .04, .025, .6, .003); mix(o, squelch(r, [.08, .14][s], 1200 * k, 420 * k, 760 * k, 3.4, 30), 1.2, .01); return finish(o, [.03, .042][s], [.24, .32][s], .05); }, 5, 2],
  // ---- cleaners
  die: listed(ENEMY_IDS, (id, r) => finish((DIE[id] || DIE.soap)(r), DIE_LEVEL[id] || .055, .46, .07), 3),
  pop: [(r) => { const o = buf(.12); suds(o, r, .001, 3, .5); return finish(o, .02, .17, .04); }, 5, 1],
  call: listed(ENEMY_IDS, (id, r) => finish((CALL[id] || CALL.soap)(r), .04, .32, .08), 2),
  wind: [(r, s) => WIND[s](r), 2, WIND.length], dash: [(r, s) => DASH[s](r), 3, 2], squirt: [(r, s) => SQUIRT[s](r), 3, 2], lob: [(r, s) => LOB[s](r), 2, 2],
  /** a clean streak: a finger on a wet plate */
  wipe: [(r) => { const o = buf(.34), k = rand(r, .92, 1.1); pipe(o, 0, .28, (t) => (820 + 340 * Math.sin(Math.PI * t / .28)) * k, .4, .05, .05, .12); mix(o, whoosh(r, .3, 900, 1900, 1100, 1.4, .5), .5); return finish(o, .022, .17, .08); }, 4, 1],
  suds: [(r) => { const o = buf(.8); for (let i = 0; i < 26; i++) { const t = .55 * Math.pow(r(), 1.3); bubble(o, t, rand(r, 800, 2600), rand(r, .1, .4), .7, 1.5); } puff(o, r, 0, .3, .03, .12, 2600, 1700, .8); return finish(o, .036, .26, .15); }, 3, 1],
  // ---- bosses
  bossin: [bossin, 1, BOSS_IDS.length], bossrage: [bossrage, 1, BOSS_IDS.length], bossout: [bossout, 1, BOSS_IDS.length],
  slam: [(r) => finish(both(1.15, (o) => { drop(o, 0, 160, 36, .1, .22, 1.7, .004); KNOCK.dirt(o, r, 0, .6, 1.2); puff(o, r, 0, .9, .004, .07, 1200, 220, .6, 'lp'); mix(o, rumble(r, .9, 50, 190, 15), 1.1, .02); rattle(o, r, .1, .5, 9, .9, 1.4, .16, 'tile'); }), .2, .77, .2), 3, 1],
  // ---- friends: step = who
  ...Object.fromEntries(Object.entries(VO).map(([n, v]) => [n, [VOICES[v], 2, WHO.length]])),
  ouch: [(r) => { const o = buf(.3); KNOCK.dirt(o, r, 0, 1.1, 1); KNOCK.clay(o, r, .003, 1, .9); puff(o, r, 0, .7, .003, .02, 1500, 500, .8); drop(o, 0, 260, 90, .05, .05, .8, .003); return finish(o, .115, .58, .07); }, 3, 1],
  /** down, down, down */
  down: [(r) => { const o = buf(1.5); [392, 369.99, 349.23, 329.63].forEach((f, i) => { const d = i === 3 ? .75 : .17, x = buf(d + .05); brassy(x, r, 0, f / 2, d, 1); sweep(x, 'lp', (t) => 500 + 900 * Math.sin(Math.PI * clamp(t / d, 0, 1)), 1.4); mix(o, bent(r, x, 1, .95, .01), .6, .12 + i * .2); }); KNOCK.dirt(o, r, 0, .8, .9); return finish(o, .115, .56, .15); }, 1, 1],
  revive: [(r) => { const o = buf(1.1); notes(o, [[0, 392], [.08, 523.25], [.16, 659.26], [.26, 783.99]]); drop(o, 0, 180, 420, .15, .07, .5, .008); return finish(o, .105, .54, .2); }, 1, 1],
  // ---- growing
  corn: [corn, 2, SCALE.length],
  /** 0 a cob, 1 a golden cob */
  cob: [(r, s) => { const o = buf([.4, .8][s]); (s ? [1046.5, 1318.5, 1568, 2093] : [1046.5, 1318.5]).forEach((f, i) => chime(o, i * .05, f, .5, s ? .22 : .1)); return finish(o, [.04, .07][s], [.28, .42][s], .12); }, 1, 2],
  munch: [(r) => { const o = buf(.95); for (const t of [0, .17, .34]) for (let i = 0; i < 5; i++) { const q = t + Math.pow(r(), 1.5) * .08, m = rand(r, .8, 1.4); drop(o, q, 420 * m, 190 * m, .02, .014, .5, .003); puff(o, r, q, .7, .003, .01, 1500 * m, 700, .9); } drop(o, .6, 420, 160, .06, .04, .7, .006); bubble(o, .66, 215, .9, 1.7, 2.7); return finish(o, .1, .52, .08); }, 2, 1],
  magnet: [(r) => { const o = buf(1.1); pipe(o, 0, .95, (t) => glide(160, 900, smooth(t / .9)) * (1 + .07 * Math.sin(TAU * (8 + 16 * t) * t)), .7, .3, .06, .2); mix(o, whoosh(r, 1, 300, 1700, 2600, 1.2, .8), .5); return finish(o, .1, .52, .15); }, 1, 1],
  beancan: [(r) => { const o = buf(1.2); ring(o, 0, [[1560, .05, 1], [2480, .03, .5]], .6, 1, .003); puff(o, r, .04, .8, .006, .04, 2400, 1500, .9); [.18, .3, .4, .49, .57, .64].forEach((t, i) => { const f = 170 * Math.pow(1.17, i); drop(o, t, f * 1.6, f * .8, .05, .04, .5, .006); bubble(o, t + .03, f, .9, 1.6, 2.6); }); mix(o, parp(r, .22, (k) => 130 * (1 + .5 * k), { rough: .08 }), .5, .78); return finish(o, .11, .56, .12); }, 1, 1],
  lunchbox: [(r) => finish(both(1.7, (o) => { for (const t of [0, .12]) { KNOCK.tile(o, r, t, .9, .8); ring(o, t, [[2100, .04, .5]], .5, 1, .003); } mix(o, parp(r, .2, (k) => 260 * (1 + .6 * k), { lo: 800, hi: 1700, rough: .05 }), .25, .2); notes(o, [[.42, 523.25], [.5, 659.26], [.58, 783.99], [.66, 1046.5]], .6, .34); [1568, 2093, 2637, 3136].forEach((f, i) => chime(o, .78 + .06 * i, f, .22, .3)); }), .125, .6, .3), 1, 1],
  level: [(r) => finish(both(1.5, (o) => { notes(o, [[0, 523.25], [.075, 659.26], [.15, 783.99], [.225, 1046.5]], .65, .3); for (const f of [523.25, 659.26, 783.99]) brassy(o, r, .225, f, .5, .16); [1318.5, 1568, 2093].forEach((f, i) => chime(o, .34 + .07 * i, f, .25, .34)); drop(o, .225, 131, 131, .1, .16, .5, .006); }), .125, .6, .3), 1, 1],
  /** full: a stomach that has something to say, and a bell */
  full: [(r) => { const o = buf(1.5); [0, .13, .25, .36, .46, .55].forEach((t, i) => { const f = 105 * Math.pow(1.13, i); drop(o, t, f * 1.5, f * .8, .06, .06, .7, .008); bubble(o, t + .04, f * 1.2, .8, 1.5, 2.8); }); mix(o, rumble(r, .8, 70, 240, 12), .9); notes(o, [[.66, 659.26], [.8, 880], [.94, 659.26 * 2]], .55, .24); return finish(o, .125, .6, .2); }, 1, 1],
  // ---- the run: 0 a wave, 1 a boss is coming
  wave: [(r, s) => finish(both(1.7, (o) => { if (s) { dread(o, r, 0, .4); return; } for (const [t, f, d] of [[0, 392, .1], [.13, 392, .1], [.26, 523.25, .5]]) { brassy(o, r, t, f, d, .4); brassy(o, r, t, f * 1.26, d, .28); } for (const t of [0, .13, .26]) KNOCK.clay(o, r, t, .6, .9); drop(o, .26, 131, 65, .06, .16, .8, .005); }), .12, .6, .25), 1, 2],
  /** the works whistle: everybody out */
  sweep: [(r) => { const o = buf(1.5), f = (t) => (t < .12 ? glide(520, 700, t / .12) : t < .75 ? 700 : glide(700, 330, (t - .75) / .5)) * (1 + .008 * Math.sin(TAU * 7 * t)); pipe(o, 0, 1.3, f, .6, .18, .05, .25); pipe(o, 0, 1.3, (t) => f(t) * 1.26, .4, .14, .05, .25); mix(o, whoosh(r, 1.3, 1200, 2600, 900, 1, .4), .3); return finish(o, .075, .42, .2); }, 1, 1],
  /** somebody sits down, and pulls the chain */
  flush: [(r) => { const T = 2.3, sp = wander(r, 9, T); return finish(both(T, (o, s) => { drop(o, 0, 300, 640, .05, .035, .7, .004); bubble(o, .035, 240, .7, 1.6, 2.6); const x = noise(1.9, r); sweep(x, 'bp', (t) => glide(520, 1250, Math.min(1, t / .5)) * (t > .5 ? glide(1, .24, (t - .5) / 1.3) : 1) * (1 + .2 * Math.sin(TAU * (1.2 + 1.6 * t) * t + (s > 0 ? 0 : 1.6))), 1.6); each(x, (i, t) => x[i] * smooth(t / .2) * (1 - smooth((t - .9) / .9)) * (.85 + .2 * sp(t))); mix(o, x, 1.2, .04); [[1.35, 330], [1.52, 262], [1.74, 196]].forEach(([t, f]) => { drop(o, t, f * 1.6, f * .8, .05, .04, .4, .006); bubble(o, t + .04, f * .75, .8, 1.4, 2.7); }); }), .1, .52, .2); }, 1, 1],
  /** a new room: the door, and the echo of it */
  door: [(r) => { const o = buf(1.5); mix(o, parp(r, .6, (k) => 95 * (1 + .5 * Math.sin(2.6 * k)), { lo: 700, hi: 1500, rough: .2, breath: .05 }), .5); drop(o, .72, 140, 58, .06, .1, 1.1, .005); KNOCK.wood(o, r, .72, .5, 1); KNOCK.wood(o, r, .84, .62, .4); return finish(o, .1, .54, .15); }, 1, 1],
  // ---- cards: 0 a weapon, 1 a better one, 2 something to eat
  card: [(r, s) => { if (s === 2) { const o = SOUNDS.munch[0](r)[0]; notes(o, [[.02, 783.99]], .4); return finish(o, .09, .5, .08); } const o = buf(.9); drop(o, 0, 150, 420, .07, .05, .9, .004); KNOCK.clay(o, r, .02, .8, .7); mix(o, squelch(r, .12, 700, 380, 900, 3, 24), .5, .03); notes(o, s ? [[.1, 659.26], [.17, 783.99], [.24, 987.77]] : [[.1, 523.25], [.18, 783.99]], .5, .22); return finish(o, .095, .5, .15); }, 1, 3],
  reroll: [(r) => { const o = buf(.6); for (let i = 0; i < 9; i++) { const t = i * .042; puff(o, r, t, .7, .003, .01, 1500 + 130 * i, 1000, 1.1); KNOCK.clay(o, r, t, 1.5 + .06 * i, .4); } mallet(o, .42, 659.26, .4); return finish(o, .07, .42, .08); }, 2, 1],
  // ---- odds and ends of the stage and the page
  whoosh: [(r) => finish(whoosh(r, .4, 420, 1500 * rand(r, .9, 1.1), 500, 1.3, .45), .045, .34, .08), 3, 1],
  click: [() => { const o = buf(.1); bubble(o, 0, 520, 1, .9, 1.3); return finish(o, .07, .4, .03); }, 1, 1],
  tick: [(r) => { const o = buf(.08); KNOCK.wood(o, r, .001, 1.5 * rand(r, .97, 1.03), .6); return finish(o, .045, .3, .03); }, 2, 1],
  /** something is on its way */
  swirl: [(r) => { const o = buf(.6); mix(o, whoosh(r, .5, 380, 1200, 520, 1.6, .5), 1); [420, 520, 640].forEach((f, i) => bubble(o, .08 + .11 * i, f, .35, 1, 2)); return finish(o, .06, .4, .1); }, 1, 1],
  back: [() => { const o = buf(.12); bubble(o, 0, 360, 1, .7, 1.5); return finish(o, .06, .38, .03); }, 1, 1],
};

// ---------------------------------------------------------------- held sounds: loops without a seam. (r) -> [samples]
export const LOOPS = {
  /** The Runs, running */
  jet(r) { const d = 2.4, o = buf(d + .4), x = noise(d + .4, r), y = noise(d + .4, r), w = wander(r, 17, d + .5), v = wander(r, 7, d + .5); sweep(x, 'bp', (t) => 1500 * Math.pow(2, .5 * w(t)), 1.3); sweep(y, 'bp', (t) => 520 * Math.pow(2, .5 * v(t)), 1.6); each(o, (i, t) => (x[i] * .6 + y[i] * 1.1) * (.7 + .35 * w(t + .03))); bubbles(o, r, 50, 0, d + .2, 260, 1000, .16); sweep(o, 'lp', 2100, .6); return loop(o, d, .1); },
  /** The Big Suck, and the sponge drinking */
  suck(r) { const d = 2.6, o = motor(r, d + .4, () => 118, () => .6, 6), x = noise(d + .4, r), w = wander(r, 5, d + .5); sweep(x, 'bp', (t) => 780 * Math.pow(2, .35 * w(t)), 2); each(o, (i) => o[i] + x[i] * .9); return loop(o, d, .1); },
  /** the flies, going round */
  flies(r) { const d = 3, o = buf(d + .4); for (const f of [164, 187, 211]) { const w = wander(r, 3, d + .5), v = wander(r, 1.6, d + .5), q = new Svf(850, 1.1); let ph = r(); for (let i = 0; i < o.length; i++) { const t = i / SR; ph += f * (1 + .1 * w(t)) / SR; let y = 0; for (let k = 1; k < 6; k++) y += Math.sin(TAU * k * ph) / k; q.run(y); o[i] += q.bp * (.45 + .45 * v(t)); } } return loop(o, d, .08); },
  /** the cloud, simmering */
  cloud(r) { const d = 3, o = noise(d + .4, r), w = wander(r, 2.4, d + .5); sweep(o, 'bp', (t) => 430 * Math.pow(2, .5 * w(t)), .9); each(o, (i, t) => o[i] * (.6 + .4 * w(t + .1))); bubbles(o, r, 12, 0, d, 110, 260, .5); return loop(o, d, .08); },
};
export const ANIMALS = WHO, VOICED = Object.keys(VO);
/** sounds made with recordings: they wait for them */
export const RECORDED = new Set(['fart', 'blast', 'big', 'bossout']);
