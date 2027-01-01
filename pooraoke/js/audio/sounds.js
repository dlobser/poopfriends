// Every effect of the karaoke, as samples. Each function takes (r, step, take) and returns channels (one, or two) at dsp.js's SR; the dice
// are thrown inside, so another call is another take. SOUNDS[name] = [function, takes, steps]. `step` is a size, a kind or a friend.
// Farts and poops are made of the owner's own recordings (recordings.js), several to each size, with made ones round them, so that no
// two are alike. From the Studio's (poostudio/js/audio/sounds.js), without what only its films had.
import { SR, Svf, TAU, bubble, buf, clamp, drop, each, finish, glide, lerp, mix, noise, puff, rand, smooth, sweep, wander } from './dsp.js';
import { VOICES, WHO, line, speak } from './throat.js';
import { clip } from './recordings.js';
import { KNOCK, boing, flecks, parp, put, squelch, whoosh } from './parts.js';
import { NAMED } from './named.js';

/** seconds a recording takes at speed v */
const secs = (name, v, or = .5) => { const x = clip(name); return x ? x.length / SR / v : or; };
/** rough low air: a big thing on its way */
function rumble(r, dur, lo, hi, trill = 14) { const x = noise(dur, r), w = wander(r, 8, dur), k = rand(r, .9, 1.1); sweep(x, 'lp', (t) => lo + (hi - lo) * (.5 + .5 * w(t)), .9); return each(x, (i, t) => x[i] * smooth(t / .12) * (1 - smooth((t - dur + .35) / .35)) * (.6 + .4 * Math.sin(TAU * trill * k * t + 2 * w(t)))); }
const bubbles = (o, r, n, t, d, lo, hi, a) => { for (let i = 0; i < n; i++) bubble(o, t + r() * d, glide(lo, hi, r()), rand(r, .3, 1) * a, rand(r, .7, 1.6), rand(r, 1.4, 2.5)); };

// ---------------------------------------------------------------- the best sound there is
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

// ---------------------------------------------------------------- farts. step 0 a squeak .. 4 a ripper that lifts him off the floor
/** which recordings a fart of that size is made of, and how fast they are played: [name, slowest, fastest] */
export const FARTS = [
  [['tiny-1', 1.1, 1.6], ['tiny-2', 1.15, 1.65], ['fart-2', 1.2, 1.6], ['petite', 1.2, 1.55]],
  [['fart-1', .95, 1.22], ['thunder-1', 1.05, 1.3], ['fart-4a', 1.08, 1.35], ['fart-2', .8, 1]],
  [['fart-4b', .9, 1.12], ['thunder-2', .95, 1.18], ['deep-wet-3', 1.08, 1.3], ['petite', .8, .95]],
  [['thunder-4', .88, 1.06], ['splatter', .88, 1.06], ['deep-wet-1', .95, 1.12], ['explosive-1', 1, 1.15]],
  [['thunder-3', .8, .95], ['explosive-1', .68, .84], ['explosive-2', .76, .92], ['deep-wet-1', .7, .8]],
];
function fart(r, s, take = 0) {
  const list = FARTS[s], [name, lo, hi] = list[take % list.length], v = rand(r, lo, hi), o = buf([.6, .85, 1.3, 1.85, 2.6][s]), base = [215, 150, 118, 98, 80][s] * rand(r, .92, 1.1), here = put(o, r, name, v, .16, .004, rand(r, .9, 1.12));
  if (!here) mix(o, parp(r, [.18, .3, .5, .8, 1.15][s] * rand(r, .85, 1.15), (k) => base * lerp(1.1, .85, k) * (1 + .25 * smooth((k - .75) / .25)), { rough: .05 + .03 * s }), .3, .004);
  const L = here ? Math.min(o.length / SR - .1, secs(name, v)) : .5;
  if (s === 0 && r() < .6) { const f = rand(r, 330, 560), b = rand(r, 1.15, 1.7); mix(o, parp(r, rand(r, .09, .17), (k) => f * lerp(1, b, smooth(k)), { lo: 900, hi: 2100, rough: .03, breath: .05 }), .16, rand(r, 0, .05)); }
  drop(o, .001, 165 - 14 * s, 62, .06, .04 + .015 * s, [.03, .08, .15, .28, .42][s], .004);                                      // the push behind it
  if (s > 1) mix(o, squelch(r, .1 + .03 * s, 1300, 420, 820, 3.5, 30), [0, 0, .12, .22, .3][s], .01);
  if (s === 4) mix(o, rumble(r, Math.min(2, L + .3), 60, 190, 17), .8, .02);
  if (s > 0 && r() < .4) { const f = base * rand(r, 1.5, 2.3), d = rand(r, .07, .13), up = rand(r, 1.1, 1.6); mix(o, parp(r, d, (k) => f * lerp(1, up, k), { lo: 760, hi: 1700, rough: .04 }), rand(r, .07, .12), clamp(L + rand(r, .05, .16), 0, o.length / SR - d - .03)); }     // an afterthought
  return finish(o.subarray(0, Math.min(o.length, Math.ceil((L + .36) * SR))).slice(), [.11, .14, .165, .19, .22][s], [.56, .62, .68, .74, .78][s], [.06, .08, .12, .16, .2][s]);
}

// ---------------------------------------------------------------- what comes out, one sound for each kind in the catalog
const PILE = [['tiny-2', 1.05], ['fart-4b', 1], ['deep-wet-3', 1.1], ['tiny-1', .85], ['fart-4a', .95], ['fart-1', .8], ['deep-wet-1', 1.25], ['petite', 1]];
/** one neat poop: a little air, and then something soft and thick on its way. step 0 small, 1 as usual, 2 large. (The plop is when it lands.) */
function pile(r, s, take = 0) {
  const o = buf([.7, 1, 1.35][s]), T = [.3, .5, .75][s], pick = PILE[(take * 3 + s) % PILE.length]; if (!put(o, r, pick[0], pick[1] * [1.15, 1, .86][s] * rand(r, .95, 1.05), .13)) mix(o, parp(r, T, (k) => 130 * lerp(1.1, .85, k), { rough: .08 }), .3, .004);
  mix(o, squelch(r, T, 620, 300, 480, 2.8, 22), .55, .05); mix(o, squelch(r, T * .7, 1200, 520, 800, 3.6, 30), .22, .1); bubbles(o, r, 4 + 3 * s, .06, T, 170, 460, .16); bubble(o, T + .06, 250, .4, 1.4, 2.4);
  return finish(o, [.13, .16, .185][s], [.62, .7, .74][s], .12);
}
/** a jet: it starts with a rip, holds, and spits at the end. step: how long, .65 1 1.5 s */
function jet(r, s, take = 0) {
  const T = [.65, 1, 1.5][s] * rand(r, .95, 1.05), o = buf(T + .5), w = wander(r, 26, T + .1), x = noise(T, r), y = noise(T, r), f = (t) => glide(2300, 900, t / T) * (1 + .22 * w(t));
  sweep(x, 'bp', f, 1.5); sweep(y, 'bp', (t) => f(t) * .38, 1.6); const e = (t) => smooth(t / .02) * (1 - smooth((t - T * .7) / (T * .3))) * (.72 + .4 * w(t + .02)); each(x, (i, t) => (x[i] * .8 + y[i] * 1.1) * e(t)); mix(o, x, 1.1);
  if (!put(o, r, ['splatter', 'explosive-1', 'deep-wet-1'][take % 3], [1.15, 1.2, 1.2][take % 3] * rand(r, .95, 1.06), .13)) mix(o, parp(r, .4, () => 120, { rough: .14 }), .3);
  bubbles(o, r, 14, .05, T, 320, 1300, .2); drop(o, 0, 190, 70, .05, .05, .5, .004); for (const [t, a] of [[.05, .6], [.17, .4], [.31, .25]]) { mix(o, squelch(r, .08, 1700, 700, 1100, 3, 40), a * 2, T + t - .03); }
  return finish(o, [.16, .175, .19][s], [.7, .73, .75][s], .12);
}
/** a squeak with a flutter in it, for a handful of small hard ones. Each of them then has its own little pop (`pip`), when it comes. */
function pellets(r, s, take = 0) {
  const o = buf(.95), f = rand(r, 210, 250); put(o, r, ['fart-2', 'tiny-1', 'tiny-2'][take % 3], rand(r, 1.1, 1.35), .13); mix(o, parp(r, .5, (k) => f * (1 + .5 * k + .1 * Math.sin(TAU * 9 * k)), { lo: 700, hi: 1600, rough: .06 }), .16, .03);
  mix(o, squelch(r, .5, 700, 420, 900, 3.4, 30), .3, .02); return finish(o, .1, .58, .1);
}
/** corners: a creak of rubber that goes up, and "thoonk" (the clack is when it lands) */
function cube(r) {
  const o = buf(.7), a = rand(r, 95, 115), T = .24; mix(o, parp(r, T, (k) => a * (1 + 1.5 * k * k) * (1 + .12 * Math.sin(TAU * 7 * k)), { lo: 700, hi: 1500, rough: .16, breath: .08 }), .7); mix(o, squelch(r, T, 380, 620, 1200, 4, 18), .3);
  drop(o, .25, 210, 720, .05, .04, 1.4, .004); bubble(o, .27, 260, 1, 1.6, 2.6); puff(o, r, .25, .7, .003, .02, 1200, 400, .8, 'lp'); return finish(o, .15, .68, .12);
}
/** step: how long, 1.7 or 2.6 s. A dam goes: a rush in stereo with two of the recordings under it, and glugs to finish */
function flood(r, s, take = 0) {
  const T = [1.75, 2.6][s], D = T + .8, L = buf(D), R = buf(D), low = rumble(r, T, 90, 260, 9), recs = take % 2 ? [['deep-wet-1', .85, .02], ['splatter', .8, 1.05], ['deep-wet-3', .75, 1.7]] : [['splatter', .75, .02], ['deep-wet-3', .85, .9], ['deep-wet-1', .75, 1.5]], m = buf(D); for (const [n, v, t] of recs) if (t < T - .6) put(m, r, n, v * rand(r, .95, 1.05), .12, t);
  for (const [o, d] of [[L, .003], [R, .009]]) { const x = noise(T, r), w = wander(r, 9, T), v = wander(r, 23, T); sweep(x, 'bp', (t) => 560 * Math.pow(2, .7 * w(t)), .9); each(x, (i, t) => x[i] * smooth(t / .05) * (1 - smooth((t - T + .7) / .7)) * (.75 + .3 * v(t))); mix(o, x, .9, d); mix(o, low, 1, d); mix(o, m, 1, d); bubbles(o, r, Math.round(24 * T), .05, T, 120, 620, .22); for (const [t, f] of [[T + .02, 240], [T + .2, 200], [T + .42, 160]]) { drop(o, t, f * 1.5, f * .8, .05, .04, .4, .005); bubble(o, t + .04, f, .8, 1.5, 2.6); } }
  return finish([L, R], .19, .76, .2);
}
/** step: how long, 1.4 or 2.6 s. The long one: it is heard coming, it comes, there is more, and the floor feels it */
function mountain(r, s, take = 0) {
  const T = [1.45, 2.65][s], D = T + .7, L = buf(D), R = buf(D), m = buf(D), recs = [[['thunder-3', .66, .05], ['deep-wet-1', .7, 1.05], ['explosive-2', .72, 1.75]], [['thunder-4', .62, .05], ['explosive-1', .6, .95], ['deep-wet-3', .68, 1.7]], [['deep-wet-1', .66, .05], ['thunder-3', .74, 1.1], ['thunder-2', .6, 2]]][take % 3];
  recs.forEach(([n, v, t0], i) => { const t = t0 * T / 2.7; if (s === 0 && i === 2) return; if (!put(m, r, n, v * rand(r, .96, 1.04), .13 + .02 * i, t)) mix(m, parp(r, .9, (k) => 74 * lerp(1.1, .85, k), { rough: .14 }), .3, t); }); const low = rumble(r, T, 55, 170, 11);
  for (const [o, d] of [[L, .003], [R, .008]]) { mix(o, m, 1, d); mix(o, low, 1.5, d); mix(o, squelch(r, T, 360, 220, 420, 2.4, 12), .6, .1 + d); mix(o, squelch(r, T * .8, 900, 420, 700, 3.2, 20), .25, .3 + d); bubbles(o, r, Math.round(13 * T), .1, T, 90, 380, .24); }
  return finish([L, R], .2, .78, .25);
}

// ---------------------------------------------------------------- the table
const voiced = (n, takes = 2) => [VOICES[n], takes, WHO.length];
const TABLE = {
  step: [(r, s) => {
    const o = buf([.16, .13, .16, .3, .2][s]), k = rand(r, .88, 1.12); if (s === 3) { boing(o, 0, 175 * k, { up: .4, wob: 11, depth: .2, decay: .055, amp: .3 }); }
    KNOCK.clay(o, r, .002, [1, 1.25, 1.5, .85, .85][s] * k, [.8, .8, .4, 1, .8][s]); if (s === 2) puff(o, r, .01, .5, .012, .02, 900, 420, .8, 'lp'); if (s === 4) mix(o, squelch(r, .09, 850 * k, 420, 640, 3.4), .8, .01); if (s < 2) puff(o, r, .012, .25, .004, .012, 1300 * k, 700, .8);
    return finish(o, [.05, .055, .024, .075, .055][s], [.36, .4, .2, .46, .38][s], .05);
  }, 5, 5],
  /** a thing or somebody comes down. 0 light, 1 a friend, 2 a heavy one */
  thud: [(r, s) => { const o = buf([.3, .5, .75][s]), k = rand(r, .94, 1.07) * [1.35, 1, .75][s]; KNOCK.dirt(o, r, 0, k, 1); drop(o, 0, 150 * k, 58, .05, [.04, .07, .1][s], [.5, 1, 1.4][s], .003); KNOCK.clay(o, r, .05 + .01 * s, 1.2 * k, .45); mix(o, squelch(r, .1, 700 * k, 350, 520), .4, .02); if (s) puff(o, r, .02, .35, .02, .07, 700, 300, .7, 'lp'); return finish(o, [.1, .14, .17][s], [.52, .64, .7][s], .08); }, 3, 3],
  /** through the air. 0 small and quick, 1 a big one, 2 down from the top, 3 up through the floor, 4 a turn on the spot */
  whoosh: [(r, s) => {
    if (s === 2) { const o = buf(.8); let ph = 0; for (let i = 0; i < .7 * SR; i++) { const t = i / SR; ph += TAU * glide(1050, 330, t / .7) / SR; o[i] += .5 * (Math.sin(ph) + .06 * Math.sin(2 * ph)) * smooth(t / .08) * (1 - smooth((t - .52) / .17)); } mix(o, whoosh(r, .74, 600, 1500, 700, 1.2, .7), .5); return finish(o, .06, .38, .1); }
    if (s === 3) { const o = buf(.85); let ph = 0; for (let i = 0; i < .6 * SR; i++) { const t = i / SR; ph += TAU * glide(180, 520, smooth(t / .55)) / SR; o[i] += .45 * Math.sin(ph) * smooth(t / .08) * (1 - smooth((t - .42) / .17)); } mix(o, squelch(r, .55, 300, 520, 900, 3, 16), 1); bubble(o, .58, 330, .9, 1.4, 2.2); return finish(o, .085, .48, .1); }
    if (s === 4) { const o = buf(.95); for (const [t, a] of [[0, .7], [.27, 1], [.52, .7]]) mix(o, whoosh(r, .34, 500, 1500, 600, 1.5, .5), a, t); return finish(o, .075, .44, .1); }
    return finish(whoosh(r, [.24, .5][s], [700, 380][s], [1900, 1500][s] * rand(r, .9, 1.1), [700, 420][s], 1.3, .45), [.06, .09][s], [.4, .48][s], .06);
  }, 3, 5],
  fart: [fart, 8, 5],
  bigfart: [(r, s, t) => fart(r, 4, t), 4, 1],
  pile: [pile, 4, 3], jet: [jet, 3, 3], pellets: [pellets, 3, 1], cube: [cube, 3, 1], flood: [flood, 2, 2], mountain: [mountain, 3, 2],
  /** something soft lands. 0 a pellet, 1 small, 2 as usual, 3 the mountain settles */
  plop: [(r, s) => {
    const o = buf([.16, .4, .55, 1][s]), k = rand(r, .93, 1.1); if (!s) { KNOCK.wood(o, r, 0, .62 * k, .45); KNOCK.clay(o, r, 0, 1.3 * k, .8); return finish(o, .065, .42, .04); }
    const f = [0, 300, 225, 140][s] * k; drop(o, 0, f * .9, f * .42, .05, .035 + .02 * s, .9, .003); bubble(o, .035, f, 1, 1.6, 2.5); bubble(o, .1, f * 1.6, .35, 1.3, 2.2); mix(o, squelch(r, .1 + .05 * s, 900 * k, 340, 560, 3.2, 26), .8, .012); if (s > 1) bubble(o, .2, f * .8, .35, .9, 2.4); if (s === 3) { KNOCK.dirt(o, r, 0, .7, 1.2); drop(o, 0, 95, 38, .1, .15, 1.6, .005); bubbles(o, r, 7, .15, .45, 90, 260, .4); } return finish(o, [0, .11, .14, .18][s], [0, .58, .66, .74][s], .08);
  }, 4, 4],
  pip: [(r) => { const o = buf(.2), f = rand(r, 330, 620); drop(o, 0, f * .6, f * 1.5, .025, .016, .8, .003); puff(o, r, 0, .5, .002, .008, 1500, 800, .9); bubble(o, .012, f * 1.3, .35, 1, 1.9); return finish(o, .1, .56, .05); }, 5, 1],         // one pellet, on its way
  clack: [(r) => { const o = buf(.62), k = rand(r, .94, 1.06); for (const [t, a] of [[0, 1], [.17, .4], [.27, .16]]) { KNOCK.wood(o, r, t, .55 * k, a); KNOCK.tile(o, r, t, .42 * k, a * .5); drop(o, t, 150, 70, .04, .05, a, .003); } return finish(o, .15, .7, .08); }, 3, 1],         // a cube lands
  /** liquid or poop hits something. 0 a drop, 1 a bit, 2 a cow pat */
  splat: [(r, s) => { const o = buf([.3, .5, .85][s]), k = [1.5, 1, .72][s] * rand(r, .92, 1.08); puff(o, r, 0, 1.3, .0025, [.014, .024, .045][s], 1900 * k, 420 * k, .8); drop(o, 0, 210 * k, 82 * k, .05, .035 / k, .8, .003); mix(o, squelch(r, [.1, .17, .32][s], 1300 * k, 420 * k, 760 * k, 3.6, 30), 1.5, .012); flecks(o, r, [3, 7, 14][s], .06, [.14, .28, .5][s], 480 * k, 1700 * k, .3); return finish(o, [.075, .14, .175][s], .68, .07); }, 5, 3],
  flush: [flush, 1, 3],
  squish: [(r) => { const o = buf(.45); mix(o, squelch(r, .2, 420, 900, 380, 3.4, 26), 1.4); mix(o, squelch(r, .16, 700, 380, 1100, 4, 30), .9, .2); bubble(o, .34, 420, .5, 1.3, 2.2); return finish(o, .11, .56, .07); }, 3, 1],
  /** 0 a bubble, 1 a whole swallow */
  glug: [(r, s) => { const o = buf(s ? 1.3 : .42), one = (t, f) => { drop(o, t, f * 1.6, f * .8, .06, .045, .6, .006); bubble(o, t + .05, f, 1, 1.7, 3); bubble(o, t + .13, f * 1.7, .3, 1.3, 2.2); }; if (s) [0, .24, .47, .69].forEach((t, i) => one(t, 180 + 26 * i)); else one(0, rand(r, 190, 215)); return finish(o, .1, .56, .08); }, 2, 2],
  slip: [(r) => { const o = buf(.95); let ph = 0; for (let i = 0; i < .5 * SR; i++) { const t = i / SR; ph += TAU * glide(420, 1500, smooth(t / .4)) / SR; o[i] += .45 * Math.sin(ph) * smooth(t / .03) * (1 - smooth((t - .3) / .18)); } mix(o, squelch(r, .26, 700, 1500, 2100, 4, 20), .9); return finish(o, .1, .52, .1); }, 2, 1],              // the feet go; the thud is when he lands
  quake: [(r) => { const o = rumble(r, .75, 60, 210, 13); drop(o, 0, 95, 42, .15, .16, .5, .01); return finish(o, .07, .6, .2); }, 2, 1],
  click: [(r) => { const o = buf(.1); bubble(o, 0, 520, 1, .9, 1.3); return finish(o, .07, .4, .03); }, 1, 1],
  /** the mop goes across: two wet strokes and a squeak of the floor */
  mop: [(r) => { const o = buf(1.25), k = rand(r, .94, 1.06); for (const [t, a] of [[0, 1], [.52, .85]]) { mix(o, whoosh(r, .46, 700 * k, 1700 * k, 900 * k, 1, .4), 1.1 * a, t); mix(o, squelch(r, .4, 600 * k, 1100 * k, 480 * k, 2.6, 22), 1.3 * a, t); } mix(o, parp(r, .12, (q) => 620 * k * (1 + .5 * q), { lo: 1200, hi: 2100, rough: .03, breath: .1 }), .16, .4); bubbles(o, r, 7, .1, .9, 260, 900, .12); return finish(o, .095, .52, .14); }, 3, 1],
  /** a paper cannon: a soft bang, and paper coming down */
  confetti: [(r) => { const L = buf(1.7), R = buf(1.7); for (const o of [L, R]) { drop(o, 0, 240, 70, .05, .06, 1.2, .003); puff(o, r, 0, 1.3, .003, .035, 1700, 420, .7, 'lp'); mix(o, whoosh(r, .5, 1900, 1300, 700, .8, .1), .5, .02); for (let i = 0; i < 60; i++) { const q = r(); puff(o, r, .2 + 1.2 * q, rand(r, .05, .2) * (1 - q), .003, .006, rand(r, 2400, 5200), 2000, 1.2); } } return finish([L, R], .12, .62, .25); }, 2, 1],
  // ---- noises of a friend: step = which
  strain: voiced('strain', 3), hooray: voiced('cheer'), yelp: voiced('yelp'), effort: voiced('effort'),
  // ---- by name (named.js)
  ...Object.fromEntries(Object.entries(NAMED).map(([n, [f, takes]]) => ['* ' + n, [f, takes, 1]])),
};
/** those that swell of themselves: the rest must be there on the beat they are asked for */
export const SWELLS = new Set(['whoosh', 'mop', 'strain', '* applause', '* cheer', '* gasp', '* aww', '* boo', '* laugh track', '* record scratch']);
/** nothing before the first of it that can be heard (3 ms windows, 24 dB under its loudest) */
function prompt(chs) { const w = 144, n = chs[0].length, e = []; let top = 0; for (let i = 0; i + w <= n; i += w) { let s = 0; for (const c of chs) for (let j = i; j < i + w; j++) s += c[j] * c[j]; e.push(s); top = Math.max(top, s); } const at = e.findIndex((s) => s > top * .004) * w - 48; if (at < 144) return chs; return chs.map((c) => { const o = c.slice(at); for (let i = 0; i < 96; i++) o[i] *= smooth(i / 96); return o; }); }
export const SOUNDS = Object.fromEntries(Object.entries(TABLE).map(([n, [f, ...a]]) => [n, [SWELLS.has(n) ? f : (r, s, t) => prompt(f(r, s, t)), ...a]]));

export const ANIMALS = WHO, VOICED = Object.keys(VOICES).map((n) => ({ cheer: 'hooray' }[n] || n));
/** sounds made with recordings (they wait for them), and those never played a second time */
export const RECORDED = new Set(['fart', 'bigfart', 'pile', 'jet', 'pellets', 'flood', 'mountain']), FRESH = new Set(['fart']);
export const VARIETY = FARTS.map((l) => l.length);
