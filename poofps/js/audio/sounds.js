// Every effect in the game, as samples: a wet, rude set. SOUNDS[name] = [function (r, step, take) -> channels at dsp.js's SR, takes, steps]. The dice are thrown inside, so
// another take is another sound. The instruments of the band (kit.js) lie in the same larder, as 'k-...'.
// What fires and lands all the time (softserve, splat_s, spray, step) is short, soft-edged and has many takes. Whatever is made with the owner's recordings is in RECORDED.
// The tools at the top came with Poop Dig's and Skid Marks' sounds (poodig, poohorde); the sounds are this game's.
import { SR, Svf, TAU, bubble, buf, clamp, drop, each, finish, glide, lerp, mix, noise, puff, rand, ring, smooth, sweep, wander } from './dsp.js';
import { CRIES, KENGO } from './voice.js';
import { clip } from './recordings.js';
import { KIT } from './kit.js';

const note = (m) => 440 * Math.pow(2, (m - 69) / 12);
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
const clay = (o, r, t, k, a) => { drop(o, t, 250 * k, 118 * k, .04, .03, a); puff(o, r, t, a * 1.1, .003, .02, 700 * k, 260, .7, 'lp'); };
const wood = (o, r, t, k, a) => { ring(o, t, [[415, .045, 1], [688, .036, .75], [1120, .022, .5], [1730, .012, .22]], a, k); drop(o, t, 230, 170, .03, .03, a * .5); puff(o, r, t, a * .5, .0015, .005, 1500, 900, 1); };
const tin = (o, r, t, k, a, d = 1) => { ring(o, t, [[512, .09 * d, .8], [1187, .07 * d, .7], [1930, .045 * d, .45], [3050, .02 * d, .25]], a, k, .0015); puff(o, r, t, a * .4, .0015, .005, 2400 * k, 1500, .9); };
const tile = (o, r, t, k, a) => { ring(o, t, [[905, .03, .9], [1395, .04, .7], [2120, .02, .35]], a, k); puff(o, r, t, a * .6, .0015, .006, 1900, 1100, 1); };
/** a recording, played at a speed that slides from `a` to `b` and wavers a little */
function bent(r, x, a, b, waver = .035) {
  const n = Math.ceil(x.length / Math.min(a, b) * 1.08) + 8, o = new Float32Array(n), w = wander(r, 7, n / SR + .1); let at = 0, i = 0;
  for (; i < n && at < x.length - 2; i++) { const k = at | 0, f = at - k; o[i] = x[k] + (x[k + 1] - x[k]) * f; at += lerp(a, b, at / x.length) * (1 + waver * w(i / SR)); }
  return o.subarray(0, i);
}
/** a made one: two cheeks (a pulse with round corners) that flap at `f(k)` through two resonances */
function parp(r, dur, f, { lo = 620, hi = 1350, rough = .05, breath = .12 } = {}) {
  const x = buf(dur), A = new Svf(lo, 2), B = new Svf(hi, 3), w = wander(r, 22, dur + .1); let ph = r(), hit = 1;
  for (let i = 0; i < x.length; i++) { const t = i / SR, k = t / dur; ph += f(k) * (1 + rough * w(t)) / SR; if (ph >= 1) { ph -= 1; hit = 1 + rough * 5 * (r() - .5); } const p = ph, y = (p < .36 ? Math.sin(Math.PI * p / .36) : -.5625 * Math.sin(Math.PI * (p - .36) / .64)) * hit + (r() * 2 - 1) * breath; A.run(y); B.run(y); x[i] = (y * .4 + A.bp + B.bp * .6) * smooth(k / .06) * (1 - smooth((k - .7) / .3)); }
  return x;
}
/** one of the owner's recordings (by turns) at loudness g, let go after `len` seconds; a made one if it is not here */
function real(o, r, take, list, g, t, len, slide = 1) {
  const [name, v0] = list[take % list.length], x = clip(name), v = v0 * rand(r, .95, 1.06); let y;
  if (x) { y = bent(r, x, v, v * slide).slice(0, Math.ceil(len * SR)); const f = Math.min(y.length, Math.round(len * .4 * SR)); for (let i = 0; i < f; i++) y[y.length - 1 - i] *= smooth(i / f); } else y = parp(r, len, (k) => 120 * v * lerp(1.2, .8, k), { rough: .1 });
  let e = 0; for (const q of y) e += q * q; mix(o, y, g / Math.sqrt(e / y.length + 1e-9), t);
}
/** a slide whistle from f0 to f1 */
function slide(dur, f0, f1, { vib = 0, breath = .04, r, shape = (k) => k } = {}) { const o = buf(dur); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, k = t / dur; ph += glide(f0, f1, shape(k)) * (1 + vib * Math.sin(TAU * 7 * t)) / SR; o[i] = (Math.sin(TAU * ph) + .14 * Math.sin(TAU * 2 * ph) + .05 * Math.sin(TAU * 3 * ph) + breath * (r() * 2 - 1)) * smooth(t / .02) * smooth((dur - t) / .04); } return o; }
/** a small electric motor going f0 -> f1 -> f2 */
function motor(r, dur, f0, f1, f2, a) { const o = buf(dur), w = wander(r, 9, dur + .1), q = new Svf(700, .8); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, k = t / dur, h = (k < .2 ? lerp(f0, f1, smooth(k / .2)) : k > .75 ? lerp(f1, f2, smooth((k - .75) / .25)) : f1) * (1 + .015 * w(t)); ph += h / SR; let y = 0; for (let n = 1; n < 7; n++) y += Math.sin(TAU * n * ph) / n; if ((i & 15) === 0) q.set(clamp(h * 6, 200, 1800), .8); q.run(y * .5 + (r() * 2 - 1) * .35); o[i] = (q.lp + q.bp * .5) * a * smooth(t / .05) * smooth((dur - t) / .12); } return o; }

// ---------------------------------------------------------------- the seven weapons (catalog.js WEAPONS)
const FIRE = {
  /** a handful off the palm: air, and a wet let-go */
  fire_mitts(r) { const o = buf(.24), k = rand(r, .9, 1.1); mix(o, whoosh(r, .17, 420 * k, 1300 * k, 600, 1.3, .55), 1.1); mix(o, squelch(r, .09, 1000 * k, 500 * k, 800 * k, 3.4, 34), .9, .05); bubble(o, .07, 330 * k, .25, 1.1, 2.2); return finish(o, .075, .46, .05); },
  /** a sauce bottle: "pfip" */
  fire_squeezy(r) { const o = buf(.2), k = rand(r, .92, 1.1); mix(o, parp(r, .075, (q) => 250 * k * lerp(.9, 1.5, q), { lo: 900, hi: 2000, rough: .08, breath: .3 }), .6); drop(o, .03, 380 * k, 760 * k, .03, .022, .6, .003); puff(o, r, .01, .6, .004, .018, 2100 * k, 1100, 1); return finish(o, .08, .48, .04); },
  /** and the fat squirt after a long squeeze */
  fire_squirt(r, s, take) { const o = buf(.5), k = rand(r, .94, 1.06); real(o, r, take, [['tiny-1', .85], ['fart-2', .8]], .17, .01, .28, .8); mix(o, squelch(r, .3, 700 * k, 1500 * k, 420 * k, 2.8, 26), 1.1); drop(o, 0, 300 * k, 120, .06, .05, .9, .003); flecks(o, r, 5, .1, .25, 500, 1500, .25); return finish(o, .115, .62, .08); },
  /** a plunger in a bucket, six scoops in the air */
  fire_bucket(r, s, take) { const o = buf(.62), k = rand(r, .95, 1.05); drop(o, 0, 205 * k, 62, .06, .085, 1.4, .003); tin(o, r, 0, .72 * k, .5); puff(o, r, 0, .9, .003, .03, 1300, 320, .7); real(o, r, take, [['splatter', 1.15], ['thunder-1', .9]], .16, .012, .3, .9); mix(o, squelch(r, .2, 1300 * k, 420 * k, 800 * k, 3, 28), 1, .02); bubble(o, .3, 210 * k, .5, 1.8, 2.4); mix(o, squelch(r, .1, 500, 900, 1300, 3, 30), .35, .36); return finish(o, .145, .74, .1); },
  /** one of twelve a second: a soft "pt", never the same */
  fire_softserve(r) { const o = buf(.1), k = rand(r, .84, 1.2); bubble(o, .001, 410 * k, .8, 1.2, 2.6); mix(o, squelch(r, .065, 900 * k, 560 * k, 820 * k, 2.8, 30), .8, .004); if (r() < .4) puff(o, r, .008, .25, .003, .008, 1800 * k, 1100, 1); return finish(o, .05, .32, .03); },
  /** "thoomp" out of a cardboard tube */
  fire_logger(r, s, take) { const o = buf(.6), k = rand(r, .95, 1.05); drop(o, 0, 120 * k, 265 * k, .07, .07, 1.3, .004); drop(o, .004, 250, 74, .05, .06, .8, .003); puff(o, r, 0, .8, .004, .035, 820 * k, 260, 1.4); real(o, r, take, [['thunder-1', .78], ['fart-1', .72]], .1, .03, .24, .85); mix(o, whoosh(r, .36, 300, 760, 420, 1.1, .3), .6, .05); return finish(o, .135, .7, .1); },
  /** a rubber bulb and a brass horn that wants cleaning */
  fire_horn(r) { const o = buf(.34), k = rand(r, .93, 1.08); mix(o, parp(r, .2, (q) => 175 * k * lerp(1.12, .9, q), { lo: 520, hi: 1240, rough: .06, breath: .2 }), .75); const x = noise(.3, r); sweep(x, 'bp', (t) => glide(1500, 600, t / .3) * k, .8); each(x, (i, t) => x[i] * smooth(t / .03) * smooth((.3 - t) / .2)); mix(o, x, .45, .03); return finish(o, .07, .44, .06); },
  /** the chain, the cistern, and one golden heave */
  fire_throne(r, s, take) { const o = buf(1.25), n = [67, 71, 74, 79]; for (let i = 0; i < 4; i++) tin(o, r, i * .028, 1.9 + .1 * i, .22, .5); drop(o, .1, 150, 48, .1, .16, 1.5, .004); real(o, r, take, [['explosive-1', .8]], .17, .1, .6, .85); mix(o, squelch(r, .55, 500, 1500, 340, 2.4, 20), 1.1, .12); flecks(o, r, 12, .25, .6, 260, 900, .3); n.forEach((m, i) => { mallet(o, .12 + i * .05, note(m), .45); chime(o, .12 + i * .05, note(m + 12), .28, .4); }); return finish(o, .165, .8, .25); },
};
// ---------------------------------------------------------------- landings: three sizes on five kinds of surface
/** what each surface adds: [pitch, length, how wet, its own noise] */
const ON = {
  wall: [1.08, 1, 1, (o, r, k, a) => tile(o, r, 0, k * rand(r, .9, 1.1), .34 * a)], floor: [.86, 1.12, 1.15, (o, r, k, a) => drop(o, 0, 150 * k, 74, .05, .04, .7 * a, .004)], ceil: [1.22, .85, .8, (o, r, k, a) => { puff(o, r, 0, .5 * a, .003, .012, 1900 * k, 900, 1); bubble(o, .09 * k, 540 * k, .3 * a, .9, 1.8); }],
  friend: [.95, 1.05, 1.2, (o, r, k, a) => { drop(o, 0, 190 * k, 96 * k, .045, .042, .9 * a, .004); puff(o, r, .002, .5 * a, .006, .03, 520 * k, 240, .7, 'lp'); }], door: [1, .95, .85, (o, r, k, a) => wood(o, r, 0, .8 * k, .5 * a)],
};
const SIZE = { s: { len: .1, low: 1.25, n: 2, loud: .062, peak: .4, takes: 8 }, m: { len: .19, low: 1, n: 5, loud: .088, peak: .52, takes: 5 }, l: { len: .42, low: .7, n: 12, loud: .14, peak: .7, takes: 4 } };
function splat(size, on) {
  const { len, low, n, loud, peak } = SIZE[size], [pitch, long, wet, own] = ON[on], big = size === 'l';
  return (r, s, take) => {
    const L = len * long * rand(r, .88, 1.14), o = buf(L + (big ? .34 : .09)), k = pitch * low * rand(r, .86, 1.16); puff(o, r, 0, .85, .003, .012 + L * .05, 1350 * k, 420 * k, .8); drop(o, 0, 225 * k, 92 * k, .045, .022 + L * .07, .6, .003); own(o, r, k, 1);
    mix(o, squelch(r, L * .85, 1200 * k, 410 * k, 780 * k, 3.3, 32), 1.15 * wet, .006); flecks(o, r, n, .03, L + (big ? .2 : .02), 420 * k, 1600 * k, .2 * wet); if (big) { real(o, r, take, [['splatter', .85], ['splatter', 1.05]], .1, .01, L, .9); drop(o, .002, 120, 44, .08, .1, .9, .004); } return finish(o, loud, peak, big ? .1 : .03);
  };
}
// ---------------------------------------------------------------- feet
const FEET = {
  tile: (o, r, k) => { tile(o, r, 0, .62 * k, .5); clay(o, r, 0, 1.1 * k, .8); }, muck: (o, r, k) => { mix(o, squelch(r, .13, 420 * k, 300 * k, 900 * k, 3, 26), 1.3); bubble(o, .07, 260 * k, .5, 1.6, 2.4); clay(o, r, 0, .7 * k, .5); },
  wet: (o, r, k) => { mix(o, squelch(r, .11, 1700 * k, 900 * k, 1900 * k, 2.2, 34), 1); flecks(o, r, 4, .02, .1, 900, 2400, .3); clay(o, r, 0, 1 * k, .4); }, metal: (o, r, k) => { tin(o, r, 0, .8 * k, .5, .7); clay(o, r, 0, .9 * k, .7); },
  wood: (o, r, k) => { wood(o, r, 0, .72 * k, .7); }, soft: (o, r, k) => { clay(o, r, 0, .8 * k, 1); puff(o, r, .004, .4, .008, .018, 800 * k, 300, .7, 'lp'); },
};
/** notes on wooden bars: [[seconds, midi], ...] */
const bars = (o, l, a = .8, bell = .3) => l.forEach(([t, m]) => { mallet(o, t, note(m), a); chime(o, t, note(m), bell, .28); });
const tune = (dur, l, loud, more = null, bell = .35) => (r, s, take) => { const o = buf(dur); if (more) more(o, r, take); bars(o, l, .8, bell); return finish(o, loud, .58, Math.min(.2, dur * .3)); };
const glug = (o, r, n, t0, gap, f0, f1, a) => { for (let i = 0; i < n; i++) bubble(o, t0 + i * gap * rand(r, .92, 1.08), glide(f0, f1, i / Math.max(1, n - 1)) * rand(r, .95, 1.05), a, 1.2, 2.2); };

export const SOUNDS = {
  // ---- the menus (the press that wakes the desk needs the first one at once)
  click: [(r) => { const o = buf(.1); bubble(o, 0, 500, 1, .9, 1.3); void r; return finish(o, .07, .4, .03); }, 1, 1],
  move: [(r) => { const o = buf(.07); bubble(o, 0, 760, 1, .5, 1.6); void r; return finish(o, .04, .26, .02); }, 1, 1],
  back: [(r) => { const o = buf(.16); bubble(o, 0, 560, 1, .2, 1.3); bubble(o, .06, 380, 1, .2, 1.3); void r; return finish(o, .065, .38, .03); }, 1, 1],
  start: [tune(.75, [[0, 62], [.07, 69], [.14, 67], [.21, 74]], .11, (o, r) => mix(o, squelch(r, .14, 700, 1400, 600, 3, 30), .8, .24)), 1, 1],
  ...KIT,
  // ---- the seven weapons
  fire_mitts: [FIRE.fire_mitts, 5, 1], fire_squeezy: [FIRE.fire_squeezy, 6, 1], fire_squirt: [FIRE.fire_squirt, 3, 1], fire_bucket: [FIRE.fire_bucket, 4, 1], fire_softserve: [FIRE.fire_softserve, 12, 1], fire_logger: [FIRE.fire_logger, 3, 1], fire_horn: [FIRE.fire_horn, 7, 1], fire_throne: [FIRE.fire_throne, 2, 1],
  /** nothing left in it: a dry wheeze */
  empty: [(r) => { const o = buf(.24), k = rand(r, .93, 1.08); mix(o, parp(r, .13, (q) => 300 * k * lerp(1, 1.7, q), { lo: 1200, hi: 2400, rough: .15, breath: .4 }), .5); puff(o, r, .12, .5, .02, .03, 1700, 900, .8); return finish(o, .06, .36, .05); }, 3, 1],
  /** another weapon in hand */
  swap: [(r) => { const o = buf(.22); clay(o, r, 0, 1.2, .8); mix(o, squelch(r, .09, 600, 1100, 800, 3, 30), .6, .03); wood(o, r, .09, 1.1, .5); return finish(o, .06, .4, .04); }, 3, 1],
  // ---- what lands
  ...Object.fromEntries(Object.keys(SIZE).flatMap((z) => Object.keys(ON).map((on) => [`splat_${z}_${on}`, [splat(z, on), SIZE[z].takes, 1]]))),
  /** droplets off a friend */
  spray: [(r) => { const o = buf(.2); flecks(o, r, 9, 0, .13, 620, 2300, .5); puff(o, r, 0, .3, .005, .02, 2400, 1300, .9); return finish(o, .04, .28, .04); }, 6, 1],
  drip: [(r) => { const o = buf(.2), k = rand(r, .75, 1.35); bubble(o, .002, 560 * k, 1, 1.2, 1.5); if (r() < .5) bubble(o, .07, 820 * k, .4, 1.1, 1.8); return finish(o, .04, .3, .05); }, 6, 1],
  /** a log or a potty goes off */
  boom: [(r, s, take) => { const o = buf(1.15), k = rand(r, .95, 1.05); drop(o, 0, 185 * k, 40, .1, .17, 1.7, .003); puff(o, r, 0, 1.2, .003, .06, 1700, 260, .6, 'lp'); real(o, r, take, [['explosive-1', .9], ['splatter', .72], ['thunder-1', .6]], .2, .004, .55, .85); mix(o, squelch(r, .4, 1400 * k, 300, 620, 2.6, 22), 1.3, .02); flecks(o, r, 16, .12, .75, 300, 1400, .3); return finish(o, .2, .84, .2); }, 4, 1],
  /** the two big ones put a foot down: the floor goes, the pipes answer. step: the elephant, the hippo */
  stomp: [(r, s) => { const o = buf([.62, .8][s]), k = [1, .78][s] * rand(r, .95, 1.05); drop(o, 0, 150 * k, 41 * k, .07, [.11, .15][s], 1.7, .003); drop(o, .004, 300 * k, 92 * k, .04, .04, .7, .003); puff(o, r, 0, .9, .003, .05, 900 * k, 190, .7, 'lp'); mix(o, squelch(r, .2, 620 * k, 240 * k, 420 * k, 3, 24), .7, .02); for (let i = 0; i < 4 + 2 * s; i++) tin(o, r, .07 + i * .045 * rand(r, .8, 1.2), 1.1 * rand(r, .8, 1.3), .09 * (1 - i * .12), .5); return finish(o, [.165, .19][s], [.76, .82][s], .1); }, 3, 2],
  // ---- places
  door_open: [(r) => { const o = buf(.62); wood(o, r, 0, .9, .8); mix(o, motor(r, .48, 70, 128, 150, .7), .7, .03); mix(o, whoosh(r, .45, 300, 700, 900, 1, .6), .5, .03); clay(o, r, .5, .9, .9); return finish(o, .085, .5, .06); }, 2, 1],
  door_close: [(r) => { const o = buf(.66); mix(o, motor(r, .46, 150, 122, 70, .7), .7); mix(o, whoosh(r, .42, 800, 600, 300, 1, .3), .5); clay(o, r, .46, .6, 1.5); wood(o, r, .465, .66, .9); return finish(o, .085, .55, .08); }, 2, 1],
  /** it wants a key: two knocks and a raspberry on two notes, down. step: red, yellow, blue, each a little higher; 3, low: no key will help, look for a switch */
  door_locked: [(r, s) => { const o = buf(.5), k = [1, 1.12, 1.26, .8][s]; wood(o, r, 0, 1, .9); wood(o, r, .07, .92, .7); mix(o, parp(r, .11, () => 196 * k, { lo: 560, hi: 1300, rough: .03 }), .6, .14); mix(o, parp(r, .17, () => 147 * k, { lo: 480, hi: 1150, rough: .05 }), .7, .27); return finish(o, .095, .54, .05); }, 2, 4],
  lift: [(r) => { const o = buf(1.05); tin(o, r, 0, .7, .5); mix(o, motor(r, .95, 48, 92, 60, .9), .9, .03); for (let t = .12; t < .85; t += .105) tin(o, r, t, 1.25, .12, .4); clay(o, r, .92, .7, 1.1); return finish(o, .08, .5, .08); }, 2, 1],
  /** a whole floor or ceiling on the move: stone on stone. 1.3 s */
  grind: [(r) => { const o = buf(1.3), x = noise(1.25, r), w = wander(r, 13, 1.3); sweep(x, 'bp', (t) => 260 + 130 * w(t), .8); each(x, (i, t) => x[i] * (.7 + .3 * w(t * 1.7)) * smooth(t / .08) * smooth((1.25 - t) / .3)); mix(o, x, 1.6); mix(o, motor(r, 1.2, 40, 62, 44, .8), .7); clay(o, r, 0, .55, 1.2); return finish(o, .085, .52, .1); }, 2, 1],
  /** a ceiling that comes down for you, and means it */
  crusher: [(r) => { const o = buf(1); tin(o, r, 0, .5, .8, 1.4); tin(o, r, .12, .46, .6, 1.4); mix(o, motor(r, .8, 44, 78, 40, .9), .9, .1); drop(o, .78, 130, 46, .06, .08, 1.4, .004); return finish(o, .1, .6, .1); }, 2, 1],
  /** click, and somewhere a cistern answers */
  switch: [(r) => { const o = buf(.5); wood(o, r, 0, 1.5, .7); tin(o, r, .035, 1.3, .5, .6); glug(o, r, 4, .12, .07, 260, 430, .4); return finish(o, .09, .54, .06); }, 2, 1],
  // ---- pickups. Each kind has a little tune of its own; all in D, like the sting at the end of a level
  get_clean: [tune(.5, [[.02, 74], [.1, 81]], .085, (o, r) => mix(o, whoosh(r, .2, 1200, 3000, 1800, 1, .4), .5)), 2, 1],
  get_shower: [tune(1.1, [[.05, 74], [.15, 78], [.25, 81], [.35, 86], [.5, 90]], .11, (o, r) => { const x = noise(.9, r); sweep(x, 'bp', 3400, .6); each(x, (i, t) => x[i] * smooth(t / .1) * smooth((.9 - t) / .6)); mix(o, x, .35); }), 1, 1],
  get_coat: [tune(.55, [[.06, 69], [.14, 74]], .09, (o, r) => { for (let i = 0; i < 7; i++) puff(o, r, i * .014, .45, .002, .006, 1500 + 260 * i, 1400, 1.3); }), 2, 1],
  get_ammo: [(r, s) => { const o = buf(.34); clay(o, r, 0, 1.3, .6); mix(o, squelch(r, .1, 700, 1100, 800, 3.2, 30), .9, .01); glug(o, r, 2 + s, .05, .055, 300, 520, .5); mallet(o, .06, note([66, 69][s]), .45); return finish(o, [.075, .09][s], .46, .05); }, 3, 2],
  get_weapon: [tune(.95, [[.1, 62], [.2, 66], [.3, 69], [.4, 74]], .125, (o, r, take) => { tin(o, r, 0, .9, .5); clay(o, r, .01, .8, 1); real(o, r, take, [['fart-4b', 1.2], ['tiny-2', .95]], .1, .52, .26); }), 2, 1],
  get_key: [tune(.8, [[0, 81], [.08, 86], [.16, 85], [.24, 90]], .11, (o, r) => { for (let i = 0; i < 4; i++) tin(o, r, .02 + i * .05, 2.2 + .15 * i, .18, .5); }, .6), 1, 1],
  get_power: [tune(1, [[.02, 62], [.08, 66], [.14, 69], [.2, 74], [.26, 78], [.32, 81], [.38, 86]], .12, (o, r) => mix(o, slide(.5, 240, 980, { r, vib: .01 }), .35, .02)), 1, 1],
  get_plan: [tune(.7, [[.2, 78], [.3, 83], [.4, 81]], .09, (o, r) => { for (let i = 0; i < 9; i++) puff(o, r, i * .024 * rand(r, .8, 1.2), .5 * rand(r, .5, 1), .003, .008, rand(r, 1800, 3800), 1800, .9); }), 1, 1],
  /** a wall that was not a wall */
  secret: [tune(1.5, [[0, 78], [.14, 74], [.28, 81], [.42, 79], [.56, 85], [.7, 86]], .12, (o, r) => mix(o, parp(r, .12, (k) => 230 * lerp(1, 1.5, k), { rough: .04 }), .5, .95), .6), 1, 1],
  /** the exit lever: a flush */
  exit: [(r) => { const o = buf(1.7); tin(o, r, 0, .8, .7); wood(o, r, .03, .9, .7); const x = noise(1.55, r), y = x.slice(); sweep(x, 'bp', (t) => 500 + 1100 * Math.sin(Math.PI * Math.min(1, t / 1.5)), .8); sweep(y, 'lp', (t) => 300 + 500 * smooth(t / .4), .9); each(x, (i, t) => (x[i] * .8 + y[i] * .9) * smooth(t / .25) * smooth((1.55 - t) / .9) * (1 + .3 * Math.sin(TAU * (5 + 5 * t) * t))); mix(o, x, 1, .1); glug(o, r, 7, .95, .085, 380, 190, .6); return finish(o, .13, .66, .15); }, 1, 1],
  /** pulled through a drain and out of another */
  teleport: [(r) => { const o = buf(.75); mix(o, slide(.3, 300, 1500, { r, vib: .05 }), .5); mix(o, slide(.3, 1500, 420, { r, vib: .05 }), .5, .3); mix(o, squelch(r, .5, 500, 2200, 500, 2.4, 24), 1, .05); glug(o, r, 4, .5, .05, 300, 700, .5); return finish(o, .11, .56, .08); }, 1, 1],
  // ---- feet
  ...Object.fromEntries(Object.entries(FEET).map(([n, f]) => ['step_' + n, [(r) => { const o = buf(.17); f(o, r, rand(r, .88, 1.14)); return finish(o, n === 'muck' || n === 'wet' ? .045 : .034, .3, .04); }, 6, 1]])),
  // ---- Kengo. hit: what it sounds like to be hit; ouch: what he says to it
  hit: [(r, s) => { const o = buf([.26, .42][s]), k = [1, .8][s] * rand(r, .93, 1.07); drop(o, 0, 240 * k, 76 * k, .05, .05 + .03 * s, 1.2, .003); puff(o, r, 0, .9, .003, .025, 1100 * k, 330, .8); mix(o, squelch(r, [.15, .28][s], 1000 * k, 330 * k, 620 * k, 3, 28), 1.3, .006); return finish(o, [.11, .15][s], [.6, .7][s], .05); }, 4, 2],
  /** what he stands in gets into his boots. step: 0 muck, a suck; 1 bleach, a fizz */
  soak: [(r, s) => { const o = buf(.3), k = rand(r, .9, 1.1); if (s) { const x = noise(.24, r); sweep(x, 'bp', (t) => glide(3600, 2000, t / .24) * k, .9); each(x, (i, t) => x[i] * smooth(t / .01) * smooth((.24 - t) / .16)); mix(o, x, .7); flecks(o, r, 8, 0, .2, 900, 2600, .4); } else { mix(o, squelch(r, .2, 520 * k, 260 * k, 760 * k, 3, 24), 1.3); bubble(o, .1, 230 * k, .6, 1.6, 2.2); } return finish(o, .065, .4, .05); }, 4, 2],
  ouch: [KENGO.ouch, 4, 2],
  flopped: [(r, s, take) => { const o = buf(1.75), v = KENGO.flopped(r); mix(o, v, 1.1); let e = 0; for (const x of v) e = Math.max(e, Math.abs(x)); const b = buf(.7); drop(b, 0, 170, 48, .08, .1, 1.3, .004); mix(b, squelch(r, .45, 900, 260, 520, 2.8, 22), 1.3, .01); real(b, r, take, [['fart-1', .85], ['fart-4b', .9]], .16, .12, .5, .8); mix(o, b, e * .9, 1); return finish(o, .14, .7, .12); }, 2, 1],
  cheer: [(r) => finish(KENGO.cheer(r), .11, .58, .06), 2, 1],
  // ---- the eight friends: <who>_woke, _throw, _hurt, _flop
  ...Object.fromEntries(Object.entries(CRIES).map(([n, f]) => [n, [f, /_(hurt|throw)$/.test(n) ? 3 : 2, 1]])),
};
/** made with recordings: they wait for them */
export const RECORDED = new Set(['fire_squirt', 'fire_bucket', 'fire_logger', 'fire_throne', 'boom', 'get_weapon', 'flopped', ...Object.keys(ON).map((on) => 'splat_l_' + on)]);
/** every sound's name, without the instruments */
export const NAMES = Object.keys(SOUNDS).filter((n) => !n.startsWith('k-'));
