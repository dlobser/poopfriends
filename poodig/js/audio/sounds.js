// Every effect in the game, as samples. Each function takes (r, step, take) and returns channels (one, or two) at dsp.js's SR; the dice are thrown inside, so another
// call is another take. SOUNDS[name] = [function, takes, steps]. The instruments of the band (kit.js) are in the same larder. The tools at the top came with Pooccer's sounds;
// whatever is made of the owner's recordings (recordings.js) says so in RECORDED. Everything with a pitch is in C, the key the tunes are written in (score.js): index.js
// moves it along with the cake's key.
import { SR, Svf, TAU, bubble, buf, clamp, drop, each, finish, glide, lerp, mix, noise, puff, rand, ring, smooth, sweep, wander } from './dsp.js';
import { VOICES, WHO } from './voice.js';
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


/** a run of dry little ticks, like teeth or a stick on sugar */
const ticks = (o, r, list, f, a, d = .012) => { for (const [t, k = 1] of list) { ring(o, t, [[f * rand(r, .93, 1.07), d, 1], [f * 1.62, d * .6, .4]], a * k, 1, .0016); puff(o, r, t, a * k * .5, .0016, .004, f * 1.3, f * .8, .9); } };
/** a slide whistle from f0 to f1 */
function slide(dur, f0, f1, { vib = 0, breath = .04, r, shape = (k) => k } = {}) { const o = buf(dur); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, k = t / dur; ph += glide(f0, f1, shape(k)) * (1 + vib * Math.sin(TAU * 7 * t)) / SR; o[i] = (Math.sin(TAU * ph) + .14 * Math.sin(TAU * 2 * ph) + .05 * Math.sin(TAU * 3 * ph) + breath * (r() * 2 - 1)) * smooth(t / .02) * smooth((dur - t) / .04); } return o; }

/** ONE BITE. step = what he bites: 0 sponge, 1 jam, 2 chocolate, 3 fudge, 4 poop, 5 a nugget or crumbs, 6 a sweet. No front to speak of: lips, a wet middle, crumbs. Tougher: lower, longer, stickier. */
const BITE = [[.15, 1.16, .5, 1, .5], [.16, 1.05, .8, .8, .55], [.18, .86, .75, .7, .7], [.21, .6, 1, .4, .9], [.19, .76, 1.15, .3, .7], [.17, 1, .4, 1.3, .6], [.16, 1.3, .3, .5, .6]];
function bite(r, s) {
  const [dur, k0, wet, crumb, low] = BITE[s], k = k0 * rand(r, .9, 1.1), o = buf(dur + .06), at = rand(r, .012, .022);
  puff(o, r, 0, .55, .012, .02, 760 * k, 300 * k, .7, 'lp'); drop(o, .004, 210 * k, 118 * k, .05, .028, .5 * low, .008);                               // the mouth closes
  mix(o, squelch(r, dur * rand(r, .75, .95), rand(r, 480, 640) * k, rand(r, 980, 1250) * k, 420 * k, 3, 32), wet, at);                                // and turns it round
  for (let i = 0, n = 2 + (r() * 3 | 0); i < n; i++) puff(o, r, at + r() * dur * .5, .3 * crumb * rand(r, .4, 1), .003, .006, rand(r, 1500, 2600) * k, 1100 * k, 1.1);
  if (r() < .5 * wet) bubble(o, at + rand(r, .02, .06), rand(r, 300, 520) * k, .35, 1.1, 2); if (s === 6) ticks(o, r, [[.004], [.05 + r() * .02, .6]], 1650, .5);
  return finish(o, .075 + .003 * s, .42, .05);
}
/** one lump leaves him: a small round pop and a very short note of the other kind, a little different each time */
function plop(r) { const o = buf(.2), k = rand(r, .88, 1.16); bubble(o, .004, 250 * k, .9, 1.3, 2.4); mix(o, parp(r, rand(r, .07, .11), (q) => 165 * k * lerp(1.25, .8, q), { rough: .06, breath: .08 }), .42); mix(o, squelch(r, .09, 900 * k, 420 * k, 700 * k, 3.2, 30), .45, .01); return finish(o, .085, .46, .05); }
/** it lands. step: 0 in cake, 1 on poop, 2 on something hard */
function splat(r, s) {
  const o = buf([.24, .3, .28][s]), k = [1.1, .82, 1.02][s] * rand(r, .88, 1.12); puff(o, r, 0, [.8, .7, 1.2][s], .004, [.016, .02, .014][s], 1300 * k, 380 * k, .8); drop(o, 0, 200 * k, 88 * k, .05, .035, .7, .004); mix(o, squelch(r, [.11, .17, .12][s], 1150 * k, 400 * k, 720 * k, 3.4, 30), 1.2, .008); flecks(o, r, 2 + s, .05, .14, 480 * k, 1500 * k, .22); if (s === 2) ring(o, 0, [[620 * k, .02, .5], [1010 * k, .012, .3]], .6); return finish(o, .085, .5, .06);
}
/** the jingle of a set creature, and what goes before it: C, E, G, then the C above. A wet slap, then the note */
const RUNG = [72, 76, 79, 84];
function coat(r, s) { const o = buf(.42), k = [1.12, 1, .9][s]; puff(o, r, 0, 1, .003, .02, 1500 * k, 420 * k, .8); drop(o, 0, 230 * k, 96 * k, .045, .03, .8, .003); mix(o, squelch(r, .12 + .02 * s, 1300 * k, 430 * k, 900 * k, 3.6, 30), 1, .008); mallet(o, .028, note(RUNG[s]), .95 + .1 * s); chime(o, .03, note(RUNG[s] + 12), .16 + .06 * s, .18); return finish(o, .115 + .012 * s, .6, .1); }
/** hard! A thunk like a lid on a jar, the fourth note, and a small brass-bright curl on top; deeper down there is more of it. step = the band */
function set(r, s) {
  const o = buf(1), n = note(RUNG[3]); drop(o, 0, 300, 74, .05, .075, 1.3, .003); puff(o, r, 0, .9, .0025, .012, 1700, 500, .8); wood(o, r, 0, .72, .8); mix(o, squelch(r, .14, 900, 300, 500, 3.5, 30), .6, .012); mallet(o, .05, n, 1); chime(o, .052, n * 2, .3, .3);
  [[.15, 79, .5], [.23, 84, .6], [.31, 88, .7], [.39, 91, .6], [.47, 96, .5]].slice(0, 3 + Math.min(2, s)).forEach(([t, m, a]) => { mallet(o, t, note(m), a); chime(o, t, note(m), a * .5, .3); }); return finish(o, .16, .74, .2);
}
/** THE LANDING. step: how many it came down on, 0 .. 3. Sugar the size of a fridge: a boom, a crack that runs, a rain of crumbs; and one squashed squeak for each */
function land(r, s) {
  const dur = 1 + .2 * s, L = buf(dur), R = buf(dur), k = 1 - .06 * s, big = [.55, .85, 1, 1.1][s];
  for (const [c, side] of [[L, 0], [R, 1]]) {
    drop(c, 0, 170 * k, 44 * k, .09, .11 + .03 * s, 1.5 * big, .003); drop(c, .004, 320 * k, 96 * k, .05, .05, .8, .003); puff(c, r, 0, 1.1 * big, .003, .035 + .01 * s, 1500, 300, .7); puff(c, r, .01, .6 * big, .01, .13 + .03 * s, 520, 170, .7, 'lp');
    for (let i = 0; i < 9 + 5 * s; i++) { const t = .01 + Math.pow(r(), 1.8) * (.34 + .1 * s), a = (1 - t * 1.4) * rand(r, .15, .5) * big; ring(c, t, [[rand(r, 1300, 3300), rand(r, .012, .035), 1], [rand(r, 2600, 4600), .01, .4]], a, 1, .0016); }                       // the sugar
    for (let i = 0; i < 10 + 4 * s; i++) puff(c, r, .1 + r() * (.4 + .1 * s), .22 * rand(r, .3, 1), .003, .008, rand(r, 900, 2400), 700, 1);                             // the crumbs
    if (s) mix(c, squelch(r, .3, 1000, 260, 620, 3.2, 26), .9 * big, .015 + .004 * side);
    for (let i = 0; i < s; i++) { const f = [620, 780, 930][i] * rand(r, .95, 1.05), q = buf(.24); let ph = 0; for (let j = 0; j < q.length; j++) { const u = j / q.length; ph += f * (1 + .7 * Math.sin(Math.PI * Math.min(1, u * 1.6)) - .35 * u) / SR; q[j] = (Math.sin(TAU * ph) + .3 * Math.sin(TAU * 2 * ph)) * Math.sin(Math.PI * Math.pow(u, .7)); } mix(c, q, .5 * (i % 2 === side ? 1 : .55), .07 + .11 * i); }
  } return finish([L, R], [.14, .24, .27, .3][s], [.7, .84, .86, .88][s], .2);
}
/** a fizzer shakes: a bottle that is about to go. A rattle that gets quicker and a hiss that climbs, with two notes that nothing else here has (a tritone, up and down). 0.6 s */
function warn(r) {
  const o = buf(.62), h = noise(.6, r), F = (t) => glide(1500, 5200, t / .6); sweep(h, 'bp', F, 1.6); each(h, (i, t) => h[i] * smooth(t / .5) * smooth((.6 - t) / .03)); mix(o, h, .55); let ph = 0, b = 0;
  for (let i = 0; i < .6 * SR; i++) { const t = i / SR, k = t / .6; b += lerp(9, 17, k) / SR; const f = (b % 1 < .5 ? 740 : 1047) * (1 + .08 * k); ph += f / SR; o[i] += (Math.sin(TAU * ph) + .35 * Math.sin(TAU * 2 * ph)) * .5 * Math.pow(Math.sin(Math.PI * ((b * 2) % 1)), .6) * (.55 + .45 * k) * smooth(t / .015) * smooth((.6 - t) / .02); }
  for (let t = .01, d = .07; t < .57; t += d, d *= .9) ticks(o, r, [[t, .5 + t]], 420, .5, .014); return finish(o, .15, .7, .03);
}
/** and goes off: 0.85 s, index.js fades it when it is stopped */
function fizz(r) { const o = buf(.95), h = noise(.95, r), l = h.slice(), w = wander(r, 26, 1); sweep(h, 'bp', (t) => glide(5200, 2600, t / .9), .7); sweep(l, 'bp', (t) => 900 + 300 * w(t), 1.1); each(o, (i, t) => (h[i] * .8 + l[i] * .7) * (.8 + .2 * w(t)) * smooth(t / .012) * (1 - .55 * smooth(t / .8)) * smooth((.95 - t) / .15)); drop(o, 0, 520, 150, .05, .04, .9, .003); flecks(o, r, 16, .05, .75, 900, 2600, .35); return finish(o, .12, .62, .12); }
/** a bump on the head, by what: 0 a creature (a bite), 1 fizz (a sizzle), 2 a sweet (flat) */
function ouch(r, s) { const o = buf(.6); if (s === 0) { mix(o, bite(r, 2)[0], 2.4); mix(o, bite(r, 5)[0], 2, .1); drop(o, 0, 320, 110, .06, .05, .9, .003); mallet(o, .01, note(63), .6); mallet(o, .12, note(60), .6); } else if (s === 1) { const h = noise(.45, r); sweep(h, 'bp', (t) => glide(4200, 1200, t / .45), 1); each(h, (i, t) => h[i] * smooth(t / .01) * smooth((.45 - t) / .3)); mix(o, h, .8); flecks(o, r, 9, 0, .4, 700, 2200, .4); mallet(o, 0, note(66), .5); mallet(o, .1, note(60), .6); } else { drop(o, 0, 220, 52, .08, .09, 1.4, .003); mix(o, splat(r, 1)[0], 3, .01); mix(o, parp(r, .28, (k) => 190 * lerp(1.4, .5, k), { rough: .08 }), .5, .03); } return finish(o, .15, .7, .12); }

export const SOUNDS = {
  // ---- the menus: the first to be made, the press that wakes the desk needs one
  click: [(r) => { const o = buf(.1); bubble(o, 0, 520, 1, .9, 1.3); void r; return finish(o, .07, .4, .03); }, 1, 1],
  start: [(r) => { const o = buf(.6); [60, 64, 67, 72].forEach((m, i) => mallet(o, i * .06, note(m), .8)); void r; return finish(o, .1, .54, .12); }, 1, 1],
  ...KIT,
  bite: [bite, 6, BITE.length],
  /** the gut is full: a gulp, a pat on a round belly */
  full: [(r) => { const o = buf(.42); bubble(o, 0, 230, 1, 1.5, 1.8); bubble(o, .09, 160, 1, 1.2, 1.8); drop(o, .2, 150, 100, .05, .05, .9, .004); drop(o, .3, 150, 100, .05, .045, .7, .004); void r; return finish(o, .085, .5, .06); }, 2, 1],
  plop: [plop, 8, 1],
  /** the first of a run: the owner's recordings, short and bright */
  toot: [(r, s, take) => { const x = clip(['fart-4b', 'deep-wet-3'][take % 2]), o = buf(.36); if (x) { const y = bent(r, x, rand(r, 1.2, 1.4), rand(r, 1.3, 1.6)).slice(0, .26 * SR); let e = 0; for (const q of y) e += q * q; for (let i = 0; i < 3000 && i < y.length; i++) y[y.length - 1 - i] *= smooth(i / 3000); mix(o, y, .15 / Math.sqrt(e / y.length + 1e-9), .003); } else mix(o, parp(r, .22, (k) => 150 * lerp(1.3, .85, k)), .3); bubble(o, .01, 260, .25, 1.2, 2.4); return finish(o, .1, .54, .08); }, 4, 1],
  splat: [splat, 4, 3],
  /** nothing comes. step 0: one dry squeak and a puff of air; 1: no room, a squashed one */
  strain: [(r, s) => { const o = buf(.42), k = rand(r, .9, 1.12); if (!s) { mix(o, parp(r, .16, (q) => 420 * k * lerp(.8, 1.7, q), { lo: 1200, hi: 2300, rough: .1, breath: .1 }), .5); puff(o, r, .17, .5, .03, .05, 1500, 700, .8); bubble(o, .3, 700 * k, .3, .8, 1.6); } else { mix(o, parp(r, .24, (q) => 120 * k * lerp(1.2, .7, q), { lo: 380, hi: 700, rough: .12, breath: .05 }), .7); drop(o, .22, 180, 90, .04, .04, .6, .004); } return finish(o, .085, .46, .08); }, 3, 2],
  coat: [coat, 3, 3], set: [set, 2, 4],
  /** a step slips off: a wet slide and two notes down. step: how many are left (fewer: lower) */
  shed: [(r, s) => { const o = buf(.4), f = note([67, 71, 74][s]); mix(o, squelch(r, .24, 900, 520, 260, 3.4, 24), 1); mix(o, slide(.26, f, f * .7, { r, shape: (k) => k * k }), .3, .02); drop(o, .24, 170, 90, .04, .035, .7, .004); return finish(o, .075, .42, .08); }, 2, 3],
  nugget: [(r) => { const o = buf(.7); mix(o, bite(r, 5)[0], 5); mix(o, bite(r, 3)[0], 4, .09); mallet(o, .12, note(76), .7); mallet(o, .2, note(84), .9); chime(o, .2, note(96), .3, .3); return finish(o, .12, .6, .16); }, 2, 1],
  crack: [(r) => { const o = buf(.4); ticks(o, r, [[0], [.03, .7], [.05, .8], [.09, .5], [.14, .4]], 1500, .8, .02); drop(o, 0, 240, 100, .04, .04, .6, .003); return finish(o, .085, .5, .08); }, 2, 1],
  /** a sweet has lost its hold. One thing to learn: a hard knocking that gets quicker and higher. 0.85 s, exactly as long as it wobbles; index.js fades it when it is propped up again */
  wobble: [(r) => { const o = buf(.88); let t = .004, i = 0; while (t < .82) { const k = t / .85, f = (i & 1 ? 415 : 330) * (1 + .5 * k), a = .55 + .45 * k; ring(o, t, [[f, .05, 1], [f * 2.41, .03, .5], [f * 4.2, .012, .22]], a, 1, .002); drop(o, t, 170, 120, .03, .025, a * .5, .003); t += lerp(.125, .052, k); i++; } void r; return finish(o, .14, .66, .03); }, 1, 1],
  /** it falls: the oldest whistle there is. Longer than any fall; the landing cuts it off */
  fall: [(r) => finish(slide(1.6, 1760, 330, { r, vib: .008, shape: (k) => Math.pow(k, .8) }), .085, .4, .1), 1, 1],
  land: [land, 2, 4],
  /** one has woken. step: mite, fizzer, borer */
  wake: [(r, s) => { const o = buf(.4), f = [620, 480, 330][s]; mix(o, slide(.1, f * .7, f * 1.25, { r }), .7); mix(o, slide(.12, f * .9, f * 1.6, { r }), .8, .14); if (s === 1) flecks(o, r, 6, .05, .25, 1400, 2600, .3); if (s === 2) ticks(o, r, [[.02], [.06], [.17], [.21]], 520, .4, .016); return finish(o, .065, .38, .08); }, 2, 3],
  /** somebody else's teeth: small and dry, nothing like his. step: a borer's are lower */
  gnaw: [(r, s) => { const o = buf(.12), f = [980, 560][s] * rand(r, .85, 1.15); ticks(o, r, [[.002, rand(r, .6, 1)], [rand(r, .035, .055), rand(r, .5, .9)]], f, .7, .01); puff(o, r, .01, .4, .01, .02, f * 1.6, f, .8); return finish(o, .04, .26, .03); }, 5, 2],
  warn: [warn, 1, 1], fizz: [fizz, 2, 1], wash: [(r) => { const o = buf(.35); mix(o, squelch(r, .25, 1500, 2600, 1200, 2.4, 30), 1); flecks(o, r, 8, .02, .2, 900, 2400, .3); return finish(o, .07, .4, .08); }, 1, 1],
  ouch: [ouch, 2, 3],
  /** he is back: up like a cork, and three notes */
  back: [(r) => { const o = buf(.7); drop(o, 0, 240, 620, .05, .035, 1, .003); [72, 79, 84].forEach((m, i) => { mallet(o, .06 + i * .08, note(m), .7); chime(o, .06 + i * .08, note(m + 12), .2, .25); }); void r; return finish(o, .1, .54, .16); }, 1, 1],
  /** no lives left */
  out: [(r) => { const o = buf(1.3); mix(o, slide(.8, 620, 130, { r, vib: .03, shape: (k) => k * k * .4 + k * .6 }), .8); mix(o, splat(r, 1)[0], 2.4, .84); return finish(o, .11, .56, .12); }, 1, 1],
  glint: [(r) => { const o = buf(.6); chime(o, 0, note(91), .5, .2); chime(o, .07, note(96), .6, .28); void r; return finish(o, .035, .26, .2); }, 1, 1],
  treat: [(r) => { const o = buf(.9); mix(o, bite(r, 1)[0], 3.2); [79, 84, 88, 91].forEach((m, i) => { mallet(o, .05 + i * .065, note(m), .7); chime(o, .05 + i * .065, note(m), .35, .3); }); return finish(o, .115, .58, .2); }, 1, 1],
  spare: [(r) => { const o = buf(1.3); [[0, 72], [.1, 76], [.2, 79], [.3, 77], [.4, 81], [.5, 84], [.66, 88]].forEach(([t, m]) => { mallet(o, t, note(m), .8); chime(o, t, note(m), .45, .35); }); chime(o, .66, note(96), .4, .4); void r; return finish(o, .12, .6, .25); }, 1, 1],
  /** the cake is put down on its plate */
  plate: [(r) => { const o = buf(.8); mix(o, whoosh(r, .22, 300, 1100, 380, 1, .6), .5); clay(o, r, .16, .62, 1.6); ring(o, .16, [[1180, .16, .5], [1910, .12, .35], [2960, .07, .2]], .7, 1, .003); ring(o, .27, [[1180, .1, .25], [1910, .07, .15]], .7, 1, .003); return finish(o, .1, .56, .2); }, 1, 1],
  // ---- the verbs, and what the newer cakes are made of
  /** a dash: one short parp that runs upward, and the wind of it */
  dash: [(r) => { const o = buf(.42); mix(o, parp(r, .17, (q) => 130 * lerp(1, 2.1, q), { rough: .05, breath: .12 }), .7); mix(o, whoosh(r, .34, 420, 1900, 600, 1.1, .3), .9, .01); return finish(o, .1, .5, .08); }, 3, 1],
  /** the Big One leaves: low, wet and proud of itself */
  big: [(r) => { const o = buf(.8); drop(o, 0, 190, 62, .09, .09, 1.2, .004); mix(o, parp(r, .5, (q) => 92 * lerp(1.3, .72, q), { lo: 330, hi: 760, rough: .08, breath: .08 }), .9, .01); mix(o, squelch(r, .3, 800, 260, 520, 3.4, 26), .7, .03); return finish(o, .15, .66, .14); }, 2, 1],
  /** it is ready: two small notes */
  ready: [(r) => { const o = buf(.35); mallet(o, 0, note(67), .7); mallet(o, .07, note(74), .8); void r; return finish(o, .06, .36, .1); }, 1, 1],
  /** something hard breaks. step: 0 a crack in fondant, 1 biscuit to pieces */
  smash: [(r, s) => { const o = buf(.3 + .3 * s); drop(o, 0, 260, 90, .05, .04 + .03 * s, .8, .003); puff(o, r, 0, .8, .003, .02 + .02 * s, 1300, 360, .8); ticks(o, r, Array.from({ length: 3 + 6 * s }, (_, i) => [.004 + i * .03 * (1 + r()), 1 - i * .09]), 1050 - 250 * s, .6, .018); return finish(o, .075 + .05 * s, .44 + .16 * s, .1); }, 2, 2],
  /** the hand bell, swung four times */
  bell: [(r) => { const o = buf(1.5); [0, .17, .34, .51].forEach((t, i) => ring(o, t, [[1568, .34, 1], [1568 * 2.02, .2, .4], [1568 * 2.74, .12, .25], [784, .25, .3]], .8 - .1 * i, 1, .004)); void r; return finish(o, .07, .42, .3); }, 1, 1],
  /** he picks something up, or sets it down. step 1: lower */
  take: [(r, s) => { const o = buf(.3); bubble(o, .003, s ? 300 : 440, .8, 1.4, 1.9); mallet(o, .05, note(s ? 67 : 76), .5); void r; return finish(o, .065, .4, .08); }, 1, 2],
  /** food that does something: a swallow and three notes up. step: pepper, mouth, jelly */
  power: [(r, s) => { const o = buf(.9); mix(o, bite(r, 1)[0], 3); [[72, 79, 84], [67, 72, 79], [76, 79, 83]][s].forEach((m, i) => { mallet(o, .1 + i * .07, note(m), .7); chime(o, .1 + i * .07, note(m + 12), .22, .3); }); return finish(o, .105, .54, .18); }, 1, 3],
  /** rubber: a jelly bounces, or a bump that the jelly coat took */
  boing: [(r) => { const o = buf(.5); mix(o, slide(.42, 150, 300, { r, vib: .22, breath: .02, shape: (k) => Math.sin(Math.PI * Math.min(1, k * 1.3)) }), .8); drop(o, 0, 220, 110, .04, .03, .7, .003); return finish(o, .1, .5, .1); }, 2, 1],
  /** a soft heavy landing on the way */
  thud: [(r) => { const o = buf(.35); drop(o, 0, 180, 62, .06, .06, 1.1, .003); puff(o, r, 0, .7, .004, .025, 700, 220, .7, 'lp'); return finish(o, .1, .5, .08); }, 2, 1],
  /** a popper's fuse: a hiss with sparks in it that climbs */
  fuse: [(r) => { const o = buf(.66), h = noise(.62, r); sweep(h, 'bp', (t) => glide(1800, 4200, t / .6), 1.2); each(h, (i, t) => h[i] * smooth(t / .03) * smooth((.62 - t) / .05)); mix(o, h, .7); for (let t = .02; t < .56; t += rand(r, .02, .06)) ticks(o, r, [[t, .7]], 2100, .3, .006); return finish(o, .07, .42, .04); }, 1, 1],
  burst: [(r) => { const o = buf(1); drop(o, 0, 210, 46, .09, .13, 1.6, .003); puff(o, r, 0, 1, .003, .05, 1500, 260, .7); puff(o, r, .01, .7, .01, .18, 460, 150, .7, 'lp'); for (let i = 0; i < 12; i++) puff(o, r, .08 + r() * .5, .2 * rand(r, .3, 1), .003, .008, rand(r, 900, 2300), 700, 1); return finish(o, .2, .78, .2); }, 2, 1],
  /** sugar glass goes to pieces: a small high rain */
  shatter: [(r) => { const o = buf(.9); drop(o, 0, 240, 100, .04, .03, .5, .003); for (let i = 0; i < 16; i++) { const t = Math.pow(r(), 1.7) * .5; ring(o, t, [[rand(r, 1500, 3400), rand(r, .03, .09), 1], [rand(r, 3000, 5000), .02, .3]], rand(r, .2, .6) * (1 - t), 1, .002); } return finish(o, .075, .46, .2); }, 2, 1],
  /** stars round its head: it lies there */
  daze: [(r) => { const o = buf(.7); mix(o, slide(.5, 520, 300, { r, vib: .09 }), .7); [88, 91, 86].forEach((m, i) => chime(o, .05 + i * .11, note(m), .25, .16)); return finish(o, .065, .4, .12); }, 1, 1],
  clink: [(r) => { const o = buf(.3), k = rand(r, .95, 1.06); ring(o, 0, [[880 * k, .09, 1], [2130 * k, .05, .4], [3300 * k, .02, .2]], .8, 1, .002); mix(o, squelch(r, .1, 900, 500, 300, 3, 30), .3, .02); return finish(o, .055, .36, .08); }, 3, 1],
  split: [(r) => { const o = buf(.6); mix(o, squelch(r, .22, 700, 1600, 500, 3.4, 30), 1); [[.13, 76], [.2, 83]].forEach(([t, m]) => { bubble(o, t, note(m - 12), .7, 1.5, 1.6); mallet(o, t, note(m), .6); }); return finish(o, .1, .54, .12); }, 2, 1],
  gulp: [(r) => { const o = buf(.5); mix(o, bite(r, 6)[0], 3); bubble(o, .17, 190, 1, .7, 2.2); drop(o, .25, 160, 90, .05, .05, .8, .005); return finish(o, .085, .5, .08); }, 2, 1],
  /** a lurker draws breath, 0.5 s */
  aim: [(r) => { const o = buf(.58); mix(o, slide(.5, 210, 560, { r, vib: .05, breath: .3, shape: (k) => k * k }), .8); ticks(o, r, [[.05], [.15], [.25], [.33], [.4], [.46]], 620, .4, .012); return finish(o, .1, .56, .04); }, 1, 1],
  flow: [(r) => { const o = buf(.7); mix(o, squelch(r, .5, 420, 700, 300, 3, 16), .9); flecks(o, r, 9, .04, .5, 220, 620, .6); return finish(o, .06, .38, .15); }, 2, 1],
  // ---- voices: step = the friend
  ...Object.fromEntries(['cheer', 'groan', 'push'].map((n) => [n, [VOICES[n], 2, WHO.length]])),
};
/** sounds made with recordings: they wait for them */
export const RECORDED = new Set(['toot']);
export const ANIMALS = WHO, VOICED = ['cheer', 'groan', 'push'];
/** what a cell is made of (MAT) -> step of `bite` */
export const BITES = [0, 0, 1, 2, 3, 4, 5, 6, 5, 0, 6, 3, 3, 0, 0, 1, 3];
