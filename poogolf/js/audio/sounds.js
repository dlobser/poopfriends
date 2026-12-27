// Every effect in the game, as samples. Each function takes (r, step) and returns channels (one, or two) at dsp.js's SR; the dice are
// thrown inside, so another call is another take. SOUNDS[name] = [function, takes, steps]. `step` is a size, an animal or a toilet: see each.
// Poofighter's larder (poofighter/js/audio/shots.js) was the starting point for flush, boing, clang, splat and gulp; its crackling grains
// (pulse trains, 0.5 ms bursts) are gone: wet is made of bubbles and of noise that opens and closes smoothly.
// The strokes are made of the owner's recordings (recordings.js) with synthesis round them: see STROKE.
import { SR, Svf, TAU, bubble, buf, clamp, drive, drop, each, finish, glide, lerp, loop, mix, noise, puff, rand, ring, smooth, sweep, wander } from './dsp.js';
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
/** stretched rubber or a spring let go: a tone that wobbles in pitch as it dies */
function boing(o, t0, f, { up = .5, wob = 13, depth = .3, decay = .18, amp = 1, speed = 4 } = {}) {
  const i0 = Math.round(t0 * SR), n = Math.min(o.length - i0, Math.round(decay * 7 * SR)); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, w = Math.sin(TAU * (wob * t + speed * t * t)); ph += TAU * f * (1 + up * Math.exp(-t / .045) + depth * w * Math.exp(-t / (decay * 1.8))) / SR; o[i0 + i] += amp * (Math.sin(ph) + .42 * Math.sin(2 * ph + w) + .2 * Math.sin(3 * ph + 1.5 * w)) * Math.exp(-t / decay) * smooth(t / .003); }
}
const chime = (o, t, f, a = 1, d = .3) => ring(o, t, [[f, d, 1], [f * 2, d * .6, .25], [f * 3.93, d * .22, .16]], a, 1, .003);      // a wooden bar with a bell in it
const mallet = (o, t, f, a = 1) => { ring(o, t, [[f, .13, 1], [f * 3.95, .035, .3]], a, 1, .002); drop(o, t, f * .5, f * .5, 1, .06, a * .3, .003); };
const brassy = (o, r, t, f, d, a = 1) => { let ph = 0, p2 = 0; const i0 = Math.round(t * SR), q = new Svf(900, .9); for (let i = 0; i < d * SR && i0 + i < o.length; i++) { const s = i / SR, h = f * (1 - .03 * Math.exp(-s / .03)); ph += h / SR; p2 += h * 1.004 / SR; let y = 0; for (let k = 1; k < 9; k++) y += (Math.sin(TAU * k * ph) + .6 * Math.sin(TAU * k * p2)) / k * .4; if ((i & 15) === 0) q.set(500 + 2400 * smooth(s / .05) * (.5 + .5 * Math.exp(-s / .2)), .9); q.run(y); o[i0 + i] += a * q.lp * smooth(s / .015) * (1 - smooth((s - d + .07) / .07)); } };

// ---------------------------------------------------------------- the stuff the towers are made of. hard: 0 a touch, 1 a proper knock
const KNOCK = {
  soap(o, r, t, k, a) { drop(o, t, 330 * k, 190 * k, .03, .024, a); drop(o, t + .008, 640 * k, 1150 * k, .05, .02, a * .5, .008); puff(o, r, t, a * .8, .003, .014, 700 * k, 450, .8, 'lp'); },
  card(o, r, t, k, a) { ring(o, t, [[152, .05, .8], [236, .045, 1], [347, .03, .6], [540, .016, .35]], a, k, .002); puff(o, r, t, a * 1.5, .002, .022, 520 * k, 330, .9); },
  wood(o, r, t, k, a) { ring(o, t, [[415, .045, 1], [688, .036, .75], [1120, .022, .5], [1730, .012, .22]], a, k); drop(o, t, 230, 170, .03, .03, a * .5); puff(o, r, t, a * .5, .0015, .005, 1500, 900, 1); },
  glass(o, r, t, k, a) { ring(o, t, [[1870, .16, .6], [2790, .2, .5], [4080, .09, .28], [1210, .05, .3]], a, k); drop(o, t, 520, 430, .02, .012, a * .3); },
  tile(o, r, t, k, a) { ring(o, t, [[905, .07, .9], [1395, .1, .8], [2120, .05, .4]], a, k); drop(o, t, 330, 260, .02, .03, a * .7); puff(o, r, t, a * .4, .0015, .004, 1900, 1300, 1); },
  iron(o, r, t, k, a) { for (const d of [1, 1.006]) ring(o, t, [[247, .3, .5], [412, .42, .7], [655, .3, .5], [981, .2, .36], [1433, .12, .22]], a * .6, k * d); drop(o, t, 180, 110, .03, .035, a * .8); puff(o, r, t, a * .5, .0015, .006, 1300, 800, 1); },
  rubber(o, r, t, k, a) { boing(o, t, 165 * k, { up: .7, wob: 12, depth: .28, decay: .13, amp: a }); puff(o, r, t, a * .4, .003, .01, 600, 300, .8, 'lp'); },
  dirt(o, r, t, k, a) { drop(o, t, 190 * k, 88, .05, .038, a); puff(o, r, t, a * 1.3, .004, .03, 620 * k, 220, .7, 'lp'); },
  poo(o, r, t, k, a) { drop(o, t, 260 * k, 120, .04, .03, a); mix(o, squelch(r, .09, 900, 380, 620), a * 1.6, t); },
};
const RUNG = { soap: .5, card: .55, wood: .6, glass: .62, tile: .62, iron: 1.7, rubber: .9, dirt: .3, poo: .26 };
const knock = (m, loud) => (r, step) => { const o = buf(RUNG[m] * (.6 + .4 * step / 2) + .06), k = rand(r, .93, 1.08) * [1.12, 1, .9][step]; KNOCK[m](o, r, 0, k, 1); if (step === 2) KNOCK[m](o, r, rand(r, .045, .07), k * 1.13, .35); return finish(o, loud * [.55, .8, 1][step], .62, .05); };
const later = (r, spread) => Math.pow(r(), 1.4) * spread;

const BREAK = {
  soap(r) {      // a bar snaps: a dull, waxy crumble and one slippery squeak
    const o = buf(.62); KNOCK.soap(o, r, 0, .85, 1.3); puff(o, r, .004, 1.3, .006, .05, 1100, 330, .8); for (let i = 0; i < 6; i++) KNOCK.soap(o, r, .05 + later(r, .24), rand(r, 1.1, 1.9), rand(r, .25, .55));
    const f = rand(r, 720, 860); drop(o, .1, f, f * 1.7, .1, .05, .35, .02); flecks(o, r, 5, .16, .3, 700, 1600, .16); return finish(o, .16, .66, .08);
  },
  card(r) {      // rip, and the empty box folds up
    const o = buf(.7), w = wander(r, 60, .26), rip = noise(.26, r); each(rip, (i, t) => rip[i] * smooth(t / .02) * (1 - smooth((t - .12) / .14)) * (.45 + .55 * Math.abs(w(t)))); mix(o, sweep(rip, 'bp', (t) => glide(850, 1900, t / .22), 1.1), 1.5, .02);
    KNOCK.card(o, r, 0, .85, 1); KNOCK.card(o, r, .2, .72, .9); KNOCK.card(o, r, .31, 1.1, .5); KNOCK.card(o, r, .4, 1.25, .25); return finish(o, .16, .66, .08);
  },
  wood(r) {      // CRACK, then the halves clatter
    const o = buf(.85); for (const [t, a] of [[0, 1], [.022, .8], [.05, .45]]) { puff(o, r, t, a * 1.5, .0018, .012, 1500, 700, .9); ring(o, t, [[290, .05, .8], [610, .035, .8], [930, .02, .5]], a, rand(r, .9, 1.1)); }
    for (const [t, a] of [[.15, .6], [.23, .45], [.29, .4], [.38, .25], [.44, .16]]) KNOCK.wood(o, r, t + rand(r, 0, .02), rand(r, .85, 1.35), a); return finish(o, .17, .68, .1);
  },
  glass(r) {     // a bright spray that takes its time to finish falling
    const o = buf(1.15); drop(o, 0, 460, 260, .03, .025, .6); puff(o, r, 0, 1.1, .003, .05, 3400, 2300, .8); puff(o, r, .03, .35, .02, .13, 4200, 3000, .9);
    for (let i = 0; i < 19; i++) { const t = i < 3 ? i * .008 : .02 + later(r, .62), f = rand(r, 1500, 4300), a = rand(r, .18, .5) * (1 - t * .9); ring(o, t, [[f, rand(r, .04, .13), 1], [f * 1.51, .04, .35]], a, 1, .002); } return finish(o, .15, .62, .15);
  },
  tile(r) {      // heavier and lower than glass: crockery
    const o = buf(1); drop(o, 0, 240, 105, .05, .05, 1.1); puff(o, r, 0, 1.3, .002, .035, 1700, 700, .8); KNOCK.tile(o, r, 0, .8, .9);
    for (let i = 0; i < 9; i++) KNOCK.tile(o, r, .03 + later(r, .5), rand(r, .7, 1.45), rand(r, .2, .55) * (1 - i * .05)); return finish(o, .17, .68, .12);
  },
  iron: (r) => { const o = buf(1.7); KNOCK.iron(o, r, 0, .8, 1); KNOCK.iron(o, r, .13, 1, .4); return finish(o, .16, .66, .2); },
  rubber: (r) => { const o = buf(1); KNOCK.rubber(o, r, 0, 1, 1); KNOCK.rubber(o, r, .16, 1.35, .5); return finish(o, .16, .66, .1); },
};

// ---------------------------------------------------------------- the best sound in the game
/** `size` 0 a potty, 1 a toilet, 2 a big cabin. A hollow "g'LOOMP" with its own little splash. */
function plop(r, step) {
  const L = buf(.95), R = buf(.95), k = [1.45, 1, .78][step] * rand(r, .95, 1.05), f = 250 * k;
  for (const [o, s] of [[L, 0], [R, .0035]]) {
    drop(o, 0, 180 * k, 74 * k, .06, .05, .75); puff(o, r, 0, .5, .004, .03, 800, 350, .8, 'lp');                         // hits the water
    drop(o, .012, f * 1.9, f * .62, .06, .05, .8); bubble(o, .078 + s, f * .9, 1.25, 1.5, 2.6); bubble(o, .15 + s, f * 1.5, .5, 1.3, 2.4);      // goes under; the hole closes: "loomp"
    puff(o, r, .05 + s, .75, .035, .1, 1500, 700, .8); puff(o, r, .09, .25, .05, .14, 3200, 1700, .8);                     // the water stands up
    for (let i = 0; i < 9; i++) bubble(o, .2 + later(r, .5), rand(r, 620, 1700) * Math.sqrt(k), rand(r, .1, .34), rand(r, .4, 1), 1.4);                          // and comes down again, drop by drop
  }
  return finish([L, R], .2, .72, .15);
}
/** The handle, a rush that goes round and round faster and faster, the swallow (three falling gulps and a big one), and the pipe says "aah". */
function flush(r) {
  const dur = 3.7, L = buf(dur), R = buf(dur), wob = wander(r, 10, dur), end = 1.75, turn = (t) => .9 * t + 1.35 * t * t;
  for (const o of [L, R]) { KNOCK.tile(o, r, .004, .62, .5); drop(o, .1, 300, 240, .04, .04, .4); }
  const body = (t) => smooth((t - .05) / .34) * (1 - smooth((t - 1.35) / .75)) * (.7 + .4 * smooth((t - .4) / 1)), mid = (t) => t < .5 ? glide(420, 1350, t / .5) : glide(1350, 260, (t - .5) / (end - .3));
  for (const [c, side] of [[L, 1], [R, -1]]) {
    const wide = new Svf(800, .7), whirl = new Svf(900, 5), low = new Svf(200, 1), hiss = new Svf(3400, .8);
    for (let i = 0; i < 2.5 * SR; i++) {
      const t = i / SR, ph = TAU * turn(Math.min(t, 2.3)), round = Math.sin(ph) * side; if ((i & 15) === 0) { const f = mid(t); wide.set(f, .75); whirl.set(f * 1.45 * (1 + .24 * Math.sin(ph + 1)), 5.5); hiss.set(2000 + f * 1.2, .8); }
      const n = r() * 2 - 1, b = body(t) * (.88 + .16 * wob(t)); wide.run(n); whirl.run(n); low.run(n); hiss.run(n);
      c[i] += b * (wide.bp * .75 + whirl.bp * 1.25 * (.7 + .45 * round) + low.lp * .8 + hiss.bp * .16) * (1 + .3 * round);
    }
  }
  // the swallow: glugs that come apart as they fall, on the notes of a C chord, so that it ends like a tune does
  const G = [[1.38, 392, .5], [1.53, 330, .62], [1.7, 294, .72], [1.9, 262, .85], [2.13, 196, 1], [2.42, 131, 1.35]];
  G.forEach(([t, f, a], i) => { for (const [c, s] of [[L, i % 2 ? .75 : 1], [R, i % 2 ? 1 : .75]]) { drop(c, t, f * 1.6, f * .8, .05, .04, a * s * .55); bubble(c, t + .04, f * .72, a * s * 1.1, 1.4, i === 5 ? 3.6 : 2.6); bubble(c, t + .1, f * 2.2, a * s * .22, 1, 1.8); } });
  const s1 = squelch(r, .4, 300, 560, 1500, 5, 26); mix(L, s1, .75, 2.16); mix(R, s1, .65, 2.163);
  // a contented "aah" from far down the pipe, and a last drop
  const ah = speak(r, { f0: 131, k: .8, rasp: .05 }, { dur: .62, f: line([0, 1.12], [.25, 1.26], [1, 1]), a: (k) => smooth(k / .2) * (1 - smooth((k - .45) / .55)), say: [[0, 'o'], [.3, 'a'], [1, 'o']], breath: .3 }); sweep(ah, 'lp', 900, .8); mix(L, ah, .4, 2.72); mix(R, ah, .4, 2.73);
  for (const c of [L, R]) { bubble(c, 3.36, 523, .4, .7, 2.2); bubble(c, 3.39, 1046, .12, .5, 1.6); }
  return finish([L, R], .17, .7, .15);
}

// ---------------------------------------------------------------- the stroke: a fart. step 0 a squeak .. 4 a ripper
/** which recordings a stroke of that strength is made of, and how fast they are played: [name, slowest, fastest] */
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
const slide = (o, t0, d, f, a = 1) => { let ph = 0; const i0 = Math.round(t0 * SR); for (let i = 0; i < d * SR && i0 + i < o.length; i++) { const t = i / SR, k = t / d; ph += TAU * f(k) * (1 + .016 * Math.sin(TAU * 6.5 * t) * smooth(t / .2)) / SR; o[i0 + i] += a * (Math.sin(ph) + .15 * Math.sin(2 * ph)) * smooth(t / .03) * (1 - smooth((t - d + .12) / .12)); } };      // a slide whistle

/** What a hole's score sounds like, from the best (0, a hole in one) to the worst (8, call a plumber). In C; the desk plays it in the key of the tune. */
export const SCORES = ['Hole in one', 'Royal flush', 'Double flusher', 'Flusher', 'Regular', 'Skid mark', 'Double skid', 'Clogged', 'Call a plumber'];
const FANFARE = [
  (o, r) => { [[523, 0, .09], [523, .11, .09], [523, .22, .09], [698, .33, .22], [659, .57, .1], [698, .69, .1], [784, .81, 1.1]].forEach(([f, t, d]) => { brassy(o, r, t, f, d, .7); brassy(o, r, t, f * .75, d, .45); }); brassy(o, r, .81, 1047, 1.1, .45); brassy(o, r, .81, 262, 1.1, .5); [1568, 2093, 2637, 3136, 2637, 3136].forEach((f, i) => chime(o, .86 + i * .09, f, .24, .3)); },
  (o, r) => { [[392, 0, .08], [523, .1, .08], [659, .2, .08], [784, .3, .2], [659, .53, .08], [784, .63, .75]].forEach(([f, t, d]) => { brassy(o, r, t, f, d, .7); brassy(o, r, t, f * .75, d, .4); }); brassy(o, r, .63, 1047, .75, .4); [1568, 2093, 2637].forEach((f, i) => chime(o, .68 + i * .08, f, .26, .28)); },
  (o, r) => { [[523, 0, .08], [659, .11, .08], [784, .22, .08], [1047, .33, .55]].forEach(([f, t, d]) => { brassy(o, r, t, f, d, .65); chime(o, t, f * 2, .25, .16); }); brassy(o, r, .33, 784, .55, .45); brassy(o, r, .33, 659, .55, .4); chime(o, .42, 2637, .24, .26); },
  (o, r) => { [[523, 0, .09], [659, .12, .09], [784, .24, .45]].forEach(([f, t, d]) => { brassy(o, r, t, f, d, .65); chime(o, t, f * 2, .28, .16); }); brassy(o, r, .24, 523, .45, .4); },
  (o) => { mallet(o, 0, 523, .9); mallet(o, .13, 659, .9); mallet(o, .26, 784, 1); chime(o, .26, 1047, .35, .2); },
  (o) => { mallet(o, 0, 659, 1); mallet(o, .16, 587, .9); mallet(o, .32, 523, 1); },
  (o, r) => { brassy(o, r, 0, 392, .16, .6); brassy(o, r, .2, 349, .16, .6); wah(o, r, .4, 311, .5); },
  (o, r) => { [[311, 0], [294, .24], [277, .48]].forEach(([f, t]) => wah(o, r, t, f, .2)); wah(o, r, .72, 262, .75); },
  (o, r) => { const d = rand(r, .95, 1.1); mix(o, parp(r, d, (k) => (k < .7 ? glide(104, 74, k / .7) : glide(74, 122, (k - .7) / .3)) * (1 + .06 * Math.sin(k * 60)), { rough: .1 }), 1); mix(o, squelch(r, .3, 900, 300, 500, 3, 26), .5, .05); mix(o, parp(r, .16, (k) => 150 * lerp(1, 1.5, k), { lo: 800, hi: 1600 }), .5, d + .08); },
];
/** a trombone with its hat over it: "wah", sagging */
function wah(o, r, t, f, d) { const x = buf(d + .05); brassy(x, r, 0, f, d, 1); let k = 0; sweep(x, 'lp', (s) => 380 + 1500 * Math.pow(Math.sin(Math.PI * clamp(s / d, 0, 1)), 1.5), 1.6); const y = bent(r, x, 1, .93, 0); for (const v of y) k = Math.max(k, Math.abs(v)); mix(o, y, .8 / Math.max(.05, k), t); }

const CRITTER = {
  duck(r) { const o = buf(.42); let ph = 0; for (const [t0, d, a, b, g] of [[0, .13, 620, 980, 1], [.16, .17, 900, 520, .85]]) for (let i = 0; i < d * SR; i++) { const k = i / SR / d, p = ph += glide(a, b, k) / SR, y = Math.sin(TAU * p) + .55 * Math.sin(2 * TAU * p) + .3 * Math.sin(3 * TAU * p); o[Math.round(t0 * SR) + i] += g * y * smooth(k / .12) * (1 - smooth((k - .65) / .35)); } sweep(o, 'lp', 3000, .8); return finish(o, .13, .6, .04); },   // eek-ook: a bath toy being trodden on
  roach(r) { const o = buf(.42); for (let i = 0; i < 7; i++) puff(o, r, i * .026, .5, .003, .006, rand(r, 1600, 2300), 1400, 3); drop(o, .17, 1500, 620, .1, .05, .5, .006); mix(o, squelch(r, .1, 1200, 500, 800), 1.4, .2); return finish(o, .13, .6, .04); },
  rat(r) { const o = buf(.48); mix(o, speak(r, { f0: 700, k: 1.55, rasp: .05 }, { dur: .34, f: line([0, 1], [.2, 1.75], [.55, 1.35], [1, .8]), a: (k) => smooth(k / .08) * (1 - smooth((k - .5) / .5)), say: [[0, 'i'], [.6, 'i'], [1, 'a']], vib: .05 }), 1); return finish(o, .13, .6, .05); },
  fly(r) { const d = .42, o = buf(d); let ph = 0; each(o, (i, t) => { const k = t / d; ph += (k < .5 ? 215 + 60 * Math.sin(t * 38) : glide(240, 92, (k - .5) * 2)) / SR; let y = 0; for (let h = 1; h < 9; h++) y += Math.sin(TAU * h * ph) / h; return y * smooth(k / .06) * (1 - smooth((k - .7) / .3)); }); sweep(o, 'bp', 780, .8); return finish(o, .12, .6, .04); },      // bzzzzwwwp
  bubble(r) { const o = buf(.3), f = rand(r, 500, 640); drop(o, 0, f, f * 2.1, .03, .024, 1, .003); bubble(o, .045, f * 1.7, .4, .8, 2); puff(o, r, .012, .25, .003, .012, 2500, 1800, 1); return finish(o, .1, .55, .04); },
  bat(r) { const o = buf(.42); for (const [t, a] of [[0, 1], [.1, .9], [.2, .75]]) drop(o, t, 2300 * rand(r, .95, 1.05), 1250, .06, .028, a, .005); mix(o, whoosh(r, .22, 400, 900, 350, 1.2, .3), .9, .16); return finish(o, .11, .55, .05); },
  plane(r) { const o = buf(.52), w = wander(r, 34, .3), x = noise(.3, r); each(x, (i, t) => x[i] * smooth(t / .02) * (1 - smooth((t - .15) / .15)) * Math.pow(.5 + .5 * w(t), 1.6)); mix(o, sweep(x, 'bp', 1700, .9), 2); let ph = 0; for (let i = 0; i < .36 * SR; i++) { const k = i / SR / .36; ph += TAU * glide(1050, 330, k) / SR; o[Math.round(.13 * SR) + i] += .35 * Math.sin(ph) * smooth(k / .1) * (1 - smooth((k - .5) / .5)); } return finish(o, .12, .6, .06); },
};
const CRITTERS = Object.keys(CRITTER);

export const SOUNDS = {
  // ---- the golfer. A stroke is made anew each time it has been heard (FRESH), and never twice running from the same recording
  stroke: [stroke, 6, 5],
  strain: [VOICES.strain, 2, WHO.length],
  poof: [(r) => { const o = buf(.42), f = rand(r, 560, 660); puff(o, r, 0, 1.2, .012, .055, 1500, 420, .7, 'lp'); puff(o, r, .01, .5, .02, .07, 2600, 1200, .8); drop(o, 0, f, f * .38, .12, .07, .55, .008); flecks(o, r, 3, .06, .16, 700, 1500, .12); return finish(o, .12, .58, .1); }, 3, 1],         // gone: air closing where he was
  pop: [(r) => { const o = buf(.4), f = rand(r, 300, 350), x = clip('plunger'); if (x) mix(o, bent(r, x, 1.1, 1.3), .5, .002); drop(o, 0, f, f * 3.1, .045, .038, 1, .003); bubble(o, .03, f * 2.1, .5, 1.2, 2.2); puff(o, r, .006, .4, .003, .018, 2200, 1200, .9); return finish(o, .15, .64, .07); }, 3, 1],        // there: a cork
  land: [(r) => { const o = buf(.5); for (const [t, a] of [[0, 1], [.045, .75]]) { KNOCK.dirt(o, r, t, rand(r, .85, 1), a); drop(o, t, 150, 75, .04, .04, a * .7, .003); } boing(o, .03, 150, { up: .4, wob: 12, depth: .25, decay: .07, amp: .4 }); mix(o, squelch(r, .1, 700, 350, 520), .6, .03); return finish(o, .14, .62, .08); }, 3, 1],
  settle: [(r) => { const o = buf(.3); drop(o, 0, 190 * rand(r, .9, 1.1), 105, .05, .035, .7, .006); mix(o, squelch(r, .16, 520, 300, 460, 3, 22), 1, .01); return finish(o, .06, .4, .06); }, 3, 1],            // the poo sits down
  dive: [(r) => { const o = buf(.95); slide(o, 0, .3, (k) => glide(520, 1250, smooth(k)), .4); mix(o, whoosh(r, .55, 1500, 900, 260, 1.4, .2), 1.3, .22); slide(o, .3, .36, (k) => glide(1250, 360, k * k), .32); return finish(o, .1, .55, .12); }, 2, 1],
  arrive: [(r) => { const o = buf(1.5); KNOCK.iron(o, r, 0, .72, .9); KNOCK.iron(o, r, .11, .95, .4); drop(o, 0, 130, 70, .05, .09, .9, .003); const x = noise(.85, r), w = wander(r, 16, .9); sweep(x, 'bp', (t) => glide(260, 1650, Math.pow(t / .85, 1.4)), 4); each(x, (i, t) => x[i] * Math.pow(smooth(t / .6), 1.5) * (1 - smooth((t - .76) / .09)) * (.8 + .2 * w(t))); mix(o, x, 3.2, .16); drop(o, .98, 480, 150, .07, .06, 1.1, .006); bubble(o, 1.03, 230, .7, 1.6, 2.6); return finish(o, .15, .66, .12); }, 2, 1],         // the pipe: clunk, whooosh, and "thoonk"
  splash: [(r) => { const L = buf(1.35), R = buf(1.35); for (const [o, s] of [[L, 0], [R, .004]]) { drop(o, 0, 190, 70, .07, .06, .9, .003); puff(o, r, s, 1.4, .006, .07, 1400, 500, .7); puff(o, r, .04 + s, 1.0, .06, .17, 2600, 1100, .7); bubble(o, .09 + s, 175, 1, 1.4, 2.6); bubble(o, .2 + s, 260, .5, 1.3, 2.2); for (let i = 0; i < 14; i++) bubble(o, .22 + later(r, .85), rand(r, 520, 1900), rand(r, .08, .26), rand(r, .4, 1), 1.5); } return finish([L, R], .17, .7, .2); }, 3, 1],
  flag: [(r) => { const o = buf(.9); for (let i = 0; i < 7; i++) { const t = i * .052 * (1 + i * .09) + rand(r, 0, .008), a = Math.pow(.74, i); KNOCK.wood(o, r, t, rand(r, 1.25, 1.5), a * .7); KNOCK.tile(o, r, t + .004, 1.25, a * .3); } for (const t of [.02, .15, .3]) mix(o, whoosh(r, .12, 500, 1300, 600, 1.1, .5), .5 * (1 - t), t); return finish(o, .12, .6, .1); }, 3, 1],
  // ---- what became of it
  far: [(r) => { const o = buf(1.75); slide(o, 0, .3, (k) => glide(560, 800, smooth(k)), .8); slide(o, .34, 1.12, (k) => glide(860, 170, Math.pow(k, 1.15)), 1); KNOCK.dirt(o, r, 1.48, .8, .8); return finish(o, .11, .55, .1); }, 1, 1],
  lost: [(r) => { const o = buf(.95); wah(o, r, 0, 294, .22); wah(o, r, .3, 233, .55); return finish(o, .1, .52, .12); }, 1, 1],
  score: [(r, s) => { const o = buf([2.4, 1.8, 1.25, 1, .75, .75, 1.15, 1.7, 1.5][s]); FANFARE[s](o, r); return finish(o, [.13, .125, .12, .12, .1, .1, .1, .1, .15][s], .62, .2); }, 1, SCORES.length],
  // ---- knocks and breaks. `knock.x` steps: 0 a touch .. 2 a proper knock
  ...Object.fromEntries(Object.keys(KNOCK).map((m) => [`knock.${m}`, [knock(m, m === 'glass' ? .1 : .13), 3, 3]])),
  ...Object.fromEntries(Object.keys(BREAK).map((m) => [`break.${m}`, [BREAK[m], 2, 1]])),
  bouncer: [(r) => { const o = buf(1.05); boing(o, 0, rand(r, 118, 130), { up: 1, wob: 9, depth: .42, decay: .2, amp: 1, speed: 9 }); drop(o, 0, 420, 210, .04, .03, .5, .003); return finish(o, .16, .66, .1); }, 3, 1],          // the pink pad
  crumble: [(r) => { const o = buf(.75); for (let i = 0; i < 12; i++) { const t = later(r, .42), k = rand(r, .9, 2.1); drop(o, t, 170 * k, 95 * k, .04, .02, rand(r, .25, .6) * (1 - t), .003); puff(o, r, t, rand(r, .3, .7) * (1 - t), .005, .022, 700 * k, 300, .8); } return finish(o, .12, .6, .1); }, 3, 1],
  /** 0 a pellet, 1 a poo, 2 a cow pat */
  splat: [(r, s) => { const o = buf([.34, .5, .85][s]), k = [1.5, 1, .72][s] * rand(r, .92, 1.08); puff(o, r, 0, 1.3, .0025, [.014, .024, .045][s], 1900 * k, 420 * k, .8); drop(o, 0, 210 * k, 82 * k, .05, .035 / k, .8, .003); mix(o, squelch(r, [.1, .17, .32][s], 1300 * k, 420 * k, 760 * k, 3.6, 30), 1.5, .012); flecks(o, r, [3, 7, 14][s], .06, [.16, .28, .5][s], 480 * k, 1700 * k, .3); return finish(o, [.11, .15, .18][s], .68, .07); }, 4, 3],
  critter: [(r, s) => CRITTER[CRITTERS[s]](r), 2, CRITTERS.length],
  // ---- food
  food: [(r) => { const o = buf(.55); drop(o, 0, 380, 1250, .13, .09, .9, .006); drop(o, .1, 760, 1900, .1, .05, .4, .006); bubble(o, .16, 700, .6, 1, 2.4); chime(o, .17, 1865, .3, .1); return finish(o, .1, .55, .1); }, 1, 1],
  gulp: [(r) => { const o = buf(.52), f = rand(r, 215, 250); puff(o, r, 0, .5, .01, .02, 1000, 500, 1.2); drop(o, .06, f * 1.9, f * .7, .08, .05, .9, .006); bubble(o, .15, f, 1.1, 1.9, 2.8); bubble(o, .24, f * 1.7, .4, 1.4, 2.2); return finish(o, .15, .64, .06); }, 2, 1],
  // ---- toilets
  plop: [plop, 3, 3], flush: [flush, 2, 1],
  lid: [(r) => { const o = buf(.62); puff(o, r, 0, .4, .05, .02, 500, 900, .9); for (const [t, a, k] of [[.07, 1, .62], [.165, .42, .7], [.225, .2, .76], [.262, .1, .8]]) { KNOCK.wood(o, r, t, k, a); KNOCK.tile(o, r, t, k * .8, a * .5); drop(o, t, 190, 100, .03, .04, a * .8, .003); } return finish(o, .14, .64, .08); }, 2, 1],       // clap-ap-ap
  // ---- machines and mishaps
  explode: [(r) => { const L = buf(1.7), R = buf(1.7); for (const o of [L, R]) { drop(o, 0, 190, 42, .16, .2, 1.7, .003); drop(o, 0, 420, 130, .08, .06, .7, .003); puff(o, r, 0, 2, .003, .11, 2300, 170, .6, 'lp'); puff(o, r, .05, 1.1, .05, .33, 420, 120, .7, 'lp'); flecks(o, r, 12, .22, .8, 250, 1100, .35); } drive(L, 1.2); drive(R, 1.2); return finish([L, R], .2, .78, .3); }, 2, 1],
  beans: [(r) => { const o = buf(.4); KNOCK.iron(o, r, 0, 1.9, .7); puff(o, r, .01, .8, .01, .06, 1300, 2600, 1.5); return finish(o.map((v, i) => v * (1 - smooth((i / SR - .18) / .2))), .11, .55, .05); }, 1, 1],
  pipe: [(r) => { const o = buf(.95); const x = noise(.6, r); sweep(x, 'bp', (t) => glide(300, 1500, t / .28) * (t > .3 ? glide(1, .25, (t - .3) / .3) : 1), 5); each(x, (i, t) => x[i] * Math.sin(Math.PI * clamp(t / .6, 0, 1))); mix(o, x, 3); drop(o, .02, 120, 480, .3, .16, .7, .04); drop(o, .5, 520, 170, .07, .05, 1, .006); bubble(o, .56, 210, .7, 1.6, 2.8); return finish(o, .15, .64, .1); }, 2, 1],          // shhhLOOP ... tok
  // ---- voices: step = the animal
  ...Object.fromEntries(Object.entries({ cheer: 'cheer', groan: 'groan', yum: 'eat' }).map(([n, v]) => [n, [VOICES[v], 2, WHO.length]])),
  thump: [(r) => { const o = buf(.95); drop(o, 0, 170, 46, .09, .12, 1.5, .003); puff(o, r, 0, 1.7, .004, .06, 1100, 190, .7, 'lp'); puff(o, r, .08, .6, .05, .16, 600, 220, .7); for (let i = 0; i < 9; i++) { const t = .14 + later(r, .5); drop(o, t, rand(r, 200, 340), 120, .03, .018, .3, .003); puff(o, r, t, .4, .004, .015, 700, 400, .8); } return finish(o, .17, .72, .15); }, 3, 1],
  click: [(r) => { const o = buf(.1); bubble(o, 0, 520, 1, .9, 1.3); return finish(o, .07, .4, .03); }, 1, 1],            // for buttons
  swirl: [(r) => { const L = buf(.85), R = buf(.85); for (const [o, side] of [[L, 1], [R, -1]]) { const x = noise(.8, r), q = new Svf(500, 4); each(x, (i, t) => { const k = t / .8, ph = TAU * (1.5 * t + 3.4 * t * t); if ((i & 15) === 0) q.set(glide(420, 1500, k) * (1 + .22 * Math.sin(ph)), 4); q.run(x[i]); return q.bp * (1 + .45 * side * Math.sin(ph)) * smooth(k / .25) * (1 - smooth((k - .6) / .4)); }); mix(o, x, 2); bubble(o, .52, 240, .5, 1.4, 2.6); bubble(o, .63, 170, .7, 1.5, 2.8); } return finish([L, R], .09, .5, .12); }, 2, 1],            // the wipe between two holes
};

// ---------------------------------------------------------------- held sounds: loops without a seam. (r) -> [samples]
export const LOOPS = {
  /** holding it in: a shut mouth that hums and shakes over a belly that creaks. Played faster the further he is wound up. */
  hold(r) {
    const d = 2.4, o = buf(d + .4), w = wander(r, 15, d + .4), slow = wander(r, 4, d + .4), a = new Svf(290, 4), b = new Svf(1450, 5), c = new Svf(620, 3); let ph = 0, p2 = 0;
    each(o, (i, t) => { ph += 132 * (1 + .025 * w(t) + .03 * slow(t)) / SR; p2 += 58 * (1 + .12 * slow(t + .2)) / SR; const p = ph % 1, q = p2 % 1, x = p < .42 ? Math.sin(Math.PI * p / .42) : -.7241 * Math.sin(Math.PI * (p - .42) / .58), y = q < .3 ? Math.sin(Math.PI * q / .3) : -.4286 * Math.sin(Math.PI * (q - .3) / .7); a.run(x); b.run(x); c.run(y); return (a.bp + b.bp * .45 + x * .15) * (.72 + .28 * Math.sin(TAU * 15 * t + 2 * w(t))) + c.bp * .4 * (.6 + .4 * w(t + .1)); }); return loop(o, d, .1);
  },
  /** high up: a whistle of wind that comes and goes */
  high(r) {
    const d = 3.2, o = noise(d + .4, r), low = noise(d + .4, r), w = wander(r, 2.2, d + .4), v = wander(r, 3.1, d + .4); sweep(o, 'bp', (t) => 900 * Math.pow(2, .45 * w(t)), 9); sweep(low, 'bp', 420, .7);
    each(o, (i, t) => o[i] * 2.2 * (.7 + .3 * v(t)) + low[i] * .5); return loop(o, d, .1);
  },
  /** a fan: air chopped by three blades over a motor */
  fan(r) { const d = 2, o = noise(d + .4, r); sweep(o, 'bp', 520, .7); each(o, (i, t) => o[i] * (.72 + .28 * Math.sin(TAU * 21 * t)) + .10 * Math.sin(TAU * 126 * t) + .07 * Math.sin(TAU * 252 * t) + .03 * Math.sin(TAU * 378 * t)); return loop(o, d, .1); },
};
/** sounds made with recordings (they wait for them), and those never played a second time */
export const RECORDED = new Set(['stroke', 'pop']), FRESH = new Set(['stroke']);
export const CRITTER_IDS = CRITTERS, KNOCKS = Object.keys(KNOCK), BREAKS = Object.keys(BREAK), ANIMALS = WHO;
