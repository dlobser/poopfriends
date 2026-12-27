// Every effect in the game, as samples. Each function takes (r, step, take) and returns channels (one, or two) at dsp.js's SR; the dice
// are thrown inside, so another call is another take. SOUNDS[name] = [function, takes, steps]. `step` is a size, a length or an animal.
// Wet is made of bubbles and of noise that opens and closes smoothly; what is sent, and the ceremony, are made of the owner's recordings
// (recordings.js) with synthesis round them. Whatever has a note is written in C, and the desk plays it in the key of the tune.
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


// ---------------------------------------------------------------- small knocks the rest is made of
const KNOCK = {
  clay(o, r, t, k, a) { drop(o, t, 250 * k, 118 * k, .04, .03, a); puff(o, r, t, a * 1.1, .003, .02, 700 * k, 260, .7, 'lp'); },
  wood(o, r, t, k, a) { ring(o, t, [[415, .045, 1], [688, .036, .75], [1120, .022, .5], [1730, .012, .22]], a, k); drop(o, t, 230, 170, .03, .03, a * .5); puff(o, r, t, a * .5, .0015, .005, 1500, 900, 1); },
  tile(o, r, t, k, a) { ring(o, t, [[905, .07, .9], [1395, .1, .8], [2120, .05, .4]], a, k); drop(o, t, 330, 260, .02, .03, a * .7); puff(o, r, t, a * .4, .0015, .004, 1900, 1300, 1); },
  dirt(o, r, t, k, a) { drop(o, t, 190 * k, 88, .05, .038, a); puff(o, r, t, a * 1.3, .004, .03, 620 * k, 220, .7, 'lp'); },
};
const later = (r, spread) => Math.pow(r(), 1.4) * spread;
/** the major scale from middle C's octave up: a chain's pops climb it, one note a step */
export const CLIMB = [523.25, 587.33, 659.26, 698.46, 783.99, 880, 987.77, 1046.5, 1174.66, 1318.5];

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

// ---------------------------------------------------------------- the ceremony's main course
/** the drop itself. step 0 the last little one, 1 about .55 s, 2 about .75 s, 3 the one nobody saw coming, 1.15 s and more */
export const COURSE = [[['tiny-2', 1.2], ['tiny-1', 1.15], ['fart-2', 1]], [['fart-4b', .85, 'deep-wet-3', 1.25], ['thunder-2', .95, 'splatter', 1.2], ['fart-4a', .8, 'deep-wet-1', 1.3]], [['deep-wet-3', 1, 'thunder-4', .95], ['thunder-4', .92, 'deep-wet-1', 1.1], ['splatter', .92, 'fart-4b', .75]], [['explosive-2', .74, 'thunder-3', .82], ['thunder-3', .78, 'deep-wet-1', .9], ['deep-wet-1', .82, 'explosive-1', .62]]];
function course(r, s, take = 0) {
  const list = COURSE[s], [a, va, b, vb] = list[take % list.length], T = [.12, .56, .76, 1.2][s], o = buf([.6, 1.25, 1.6, 2.4][s]), put = (name, v, g, t) => { const x = name && clip(name); if (!x) return false; const k = v * rand(r, .96, 1.05), y = bent(r, x, k, k * rand(r, .9, 1.02)); let e = 0; for (const q of y) e += q * q; mix(o, y, g / Math.sqrt(e / y.length + 1e-9), t); return true; };
  if (!put(a, va, .17, .004)) mix(o, parp(r, T, (k) => [230, 118, 98, 76][s] * lerp(1.1, .85, k), { rough: .1 }), .34, .004); put(b, vb, s === 3 ? .15 : .1, s === 3 ? .34 : .1);
  if (s) { // it is wet, and it keeps coming: thick bubbles as long as it runs, and a low push under it
    mix(o, squelch(r, T, 520, 300, 620, 2.6, 24), .3 + .08 * s, .02); mix(o, squelch(r, T * .8, 1100, 480, 760, 3.4, 30), .22, .06); for (let i = 0; i < 6 + 8 * s; i++) bubble(o, .03 + r() * T, rand(r, 150, 520), rand(r, .05, .17), rand(r, .7, 1.5), rand(r, 1.4, 2.4)); drop(o, .001, 150, 58, .08, .05 + .03 * s, .3 + .1 * s, .004);
  } else { bubble(o, .09, 420, .25, 1.2, 2); }
  return finish(o, [.12, .19, .2, .22][s], [.6, .74, .76, .8][s], [.08, .14, .16, .22][s]);
}
/** a trombone with its hat over it: "wah", sagging */
function wah(o, r, t, f, d) { const x = buf(d + .05); brassy(x, r, 0, f, d, 1); let k = 0; sweep(x, 'lp', (s) => 380 + 1500 * Math.pow(Math.sin(Math.PI * clamp(s / d, 0, 1)), 1.5), 1.6); const y = bent(r, x, 1, .93, 0); for (const v of y) k = Math.max(k, Math.abs(v)); mix(o, y, .8 / Math.max(.05, k), t); }

/** a crust giving way (or only cracking): crackers under a towel */
const crack = (r, o, t, k, a, n) => { for (let i = 0; i < n; i++) { const q = t + (i ? later(r, .12) : 0), m = k * rand(r, .8, 1.5), g = a * (i ? rand(r, .25, .6) : 1); drop(o, q, 420 * m, 190 * m, .02, .016, g, .002); puff(o, r, q, g * 1.2, .0018, .009, 1700 * m, 700, .9); } };

export const SOUNDS = {
  // ---- your hands: small, soft, never the same twice; these are heard hundreds of times
  move: [(r) => { const o = buf(.09), f = rand(r, 330, 352); drop(o, 0, f, f * .8, .03, .014, .7, .003); puff(o, r, 0, .5, .002, .006, 950, 600, .8, 'lp'); return finish(o, .05, .34, .03); }, 4, 1],
  turn: [(r) => { const o = buf(.14), f = rand(r, 420, 450); drop(o, 0, f, f * 1.55, .05, .022, .8, .004); drop(o, .035, f * 1.5, f * 1.6, .03, .014, .3, .003); return finish(o, .055, .36, .04); }, 4, 1],
  soft: [(r) => { const o = buf(.06); drop(o, 0, rand(r, 240, 262), 200, .03, .012, .6, .003); return finish(o, .03, .24, .03); }, 3, 1],
  drop: [(r) => { const o = buf(.34); mix(o, whoosh(r, .11, 1500, 1100, 380, 1.2, .15), .8); KNOCK.clay(o, r, .055, .85, 1); drop(o, .055, 140, 64, .05, .045, .8, .003); mix(o, squelch(r, .1, 800, 360, 560), .5, .07); return finish(o, .12, .6, .06); }, 4, 1],
  lock: [(r) => { const o = buf(.2); KNOCK.clay(o, r, 0, rand(r, 1, 1.15), .9); KNOCK.clay(o, r, .028, rand(r, 1.2, 1.35), .45); mix(o, squelch(r, .07, 900, 420, 640), .4, .008); return finish(o, .08, .46, .05); }, 4, 1],
  thud: [(r) => { const o = buf(.24); KNOCK.clay(o, r, 0, rand(r, .9, 1.05), 1); KNOCK.clay(o, r, .05, 1.3, .3); return finish(o, .065, .42, .05); }, 3, 1],             // what fell has landed
  splash: [(r) => { const o = buf(.45), k = rand(r, .95, 1.15); drop(o, 0, 210 * k, 95, .05, .035, .6, .003); bubble(o, .05, 270 * k, 1, 1.5, 2.5); bubble(o, .11, 430 * k, .35, 1.3, 2.2); mix(o, squelch(r, .13, 900, 380, 700, 3.4), .7, .01); flecks(o, r, 4, .1, .2, 500, 1300, .16); return finish(o, .1, .55, .07); }, 4, 1],
  // ---- digesting. A bite: "glup", and a bar struck one note higher for each step of the chain
  digest: [(r, s) => {
    const f = CLIMB[s], big = Math.min(1, s / 5), L = buf(.6 + .1 * s), R = buf(.6 + .1 * s);
    for (const [o, d] of [[L, 0], [R, .003]]) {
      puff(o, r, 0, .35, .006, .016, 900, 480, 1.1); drop(o, .02, 460, 170, .06, .04, .7, .005); bubble(o, .075, 235 + 12 * s, .95, 1.8, 2.7);                    // the swallow
      mallet(o, .07 + d, f, .85); chime(o, .07 + d, f, .34 + .1 * big, .22 + .05 * s); bubble(o, .1, f * .5, .3, .5, 1.8);
      if (s >= 2) { mallet(o, .15 + d, f * 1.25, .4); chime(o, .15 + d, f * 1.5, .2, .26); } if (s >= 4) { chime(o, .23 + d, f * 2, .26, .34); chime(o, .3 + d, f * 2.5, .14, .3); }
    }
    if (s >= 3) { mix(L, whoosh(r, .3, 500, 1800, 900, 1.2, .3), .25 + .05 * s, .05); mix(R, whoosh(r, .3, 500, 1700, 900, 1.2, .3), .25 + .05 * s, .06); } if (s >= 6) for (const o of [L, R]) for (const [k, t] of [[1, 0], [1.25, .02], [1.5, .04]]) brassy(o, r, .12 + t, f * k * .5, .34, .24);
    return finish([L, R], [.105, .11, .118, .126, .134, .14, .146, .15, .155, .16][s], .66, .12);
  }, 2, 10],
  /** 0 a crust cracks, 1 a crust goes, 2 a cube cracks, 3 a cube goes */
  hit: [(r, s) => { const o = buf([.24, .36, .28, .5][s]), k = [1.3, 1.15, .72, .62][s]; crack(r, o, 0, k, 1, [2, 6, 2, 8][s]); if (s & 1) { KNOCK.dirt(o, r, .01, k, .8); flecks(o, r, 3, .08, .16, 500, 1100, .12); } if (s > 1) drop(o, 0, 170, 80, .05, .05, .9, .003); return finish(o, [.085, .12, .1, .14][s], .6, .06); }, 3, 4],
  offset: [(r) => { const o = buf(.5), f = 392; drop(o, 0, f, f * 2, .06, .04, .7, .005); bubble(o, .06, f * 1.5, .6, 1, 2.2); chime(o, .07, f * 4, .3, .16); chime(o, .14, f * 5, .22, .18); mix(o, whoosh(r, .22, 1800, 1300, 420, 1.3, .2), .5, .04); return finish(o, .1, .52, .1); }, 2, 1],                      // some of it is not coming after all
  /** on its way next door. 0 a squeak .. 4 a ripper */
  send: [stroke, 6, 5],
  // ---- what comes out of the nozzle. pour: how long, .3 .6 1 1.6 s
  pour: [(r, s) => {
    const T = [.34, .62, 1.02, 1.62][s], L = buf(T + .4), R = buf(T + .4), a = squelch(r, T + .1, 420, 260, 340, 2.2, 16), b = squelch(r, T, 900, 520, 700, 3, 22), low = noise(T, r); sweep(low, 'lp', 210, .8); each(low, (i, t) => low[i] * smooth(t / .06) * (1 - smooth((t - T + .15) / .15)));
    const x = clip(['fart-4a', 'splatter', 'deep-wet-1', 'deep-wet-3'][s]), y = x && bent(r, x, .8, .72); if (y) { let e = 0; for (const q of y) e += q * q; for (let i = 0, g = .1 / Math.sqrt(e / y.length + 1e-9); i < y.length; i++) y[i] *= g * (1 - smooth((i / SR - T) / .12)); }
    for (const [o, d, g] of [[L, .003, 1], [R, .007, .9]]) { mix(o, a, 1.1 * g, d); mix(o, b, .55 / g, d); mix(o, low, 1.3, d); if (y) mix(o, y, .9, .01); for (let i = 0; i < 8 + T * 26; i++) bubble(o, .04 + r() * T, rand(r, 130, 560), rand(r, .1, .34), rand(r, .8, 1.6), rand(r, 1.5, 2.6)); bubble(o, T + .06, 210, .5, 1.5, 2.6); bubble(o, T + .15, 330, .3, 1.2, 2.2); }
    return finish([L, R], .15, .68, .12);
  }, 2, 4],
  /** 0 a pellet, 1 a block */
  land: [(r, s) => { const o = buf(s ? .6 : .2), k = rand(r, .92, 1.1); if (!s) { KNOCK.wood(o, r, 0, .62 * k, .5); KNOCK.clay(o, r, 0, 1.3 * k, .8); } else { KNOCK.dirt(o, r, 0, .8, 1.2); drop(o, 0, 130, 52, .07, .09, 1.3, .003); KNOCK.clay(o, r, .012, .7, .8); KNOCK.dirt(o, r, .14, 1.1, .3); KNOCK.wood(o, r, .003, .4, .3); } return finish(o, s ? .16 : .075, s ? .7 : .46, s ? .1 : .05); }, 4, 2],
  skin: [(r) => { const o = buf(.5); for (let i = 0; i < 7; i++) { const t = later(r, .3), f = rand(r, 260, 620); drop(o, t, f, f * .7, .02, .012, rand(r, .3, .7), .003); } drop(o, .3, 190, 150, .05, .03, .35, .006); mix(o, squelch(r, .3, 460, 300, 240, 3, 34), .35, .02); return finish(o, .05, .36, .1); }, 3, 1],            // it has dried: a creak
  flush: [flush, 2, 3],
  // ---- trouble
  pulse: [(r) => { const o = buf(.42); for (const [t, a, f] of [[0, 1, 92], [.15, .7, 78]]) { drop(o, t, f * 1.5, f * .75, .05, .06, a, .006); drop(o, t, f * 3, f * 2, .03, .03, a * .3, .004); puff(o, r, t, a * .5, .008, .02, 420, 200, .7, 'lp'); } return finish(o, .07, .56, .08); }, 1, 1],          // his heart, or the pipes
  phew: [(r) => { const o = buf(.6); mix(o, whoosh(r, .5, 900, 1500, 420, 1.1, .25), .9); bubble(o, .32, 392, .25, .8, 2); chime(o, .36, 1046, .12, .16); return finish(o, .06, .4, .1); }, 1, 1],
  dead: [(r) => { const L = buf(1.7), R = buf(1.7); for (const [o, d] of [[L, 0], [R, .004]]) { KNOCK.dirt(o, r, 0, .7, .8); let t = .02, f = 300; for (let i = 0; i < 9; i++) { drop(o, t + d, f * 1.5, f * .72, .05, .045, .7, .005); bubble(o, t + .05 + d, f * .7, .9, 1.5, 2.6); t += .15 - .008 * i; f *= .88; } mix(o, squelch(r, 1.1, 700, 380, 180, 3, 18), .8, .05); drop(o, 1.12, 220, 58, .2, .16, 1, .01); bubble(o, 1.26, 95, .8, 1.2, 3.2); } return finish([L, R], .17, .7, .2); }, 1, 1],                // full to the top
  // ---- the round and the match
  count: [(r) => { const o = buf(.45); mallet(o, 0, 523.25, .9); chime(o, 0, 523.25, .4, .16); KNOCK.wood(o, r, 0, 1.1, .35); return finish(o, .1, .55, .1); }, 1, 1],
  go: [(r) => { const o = buf(.8); for (const [f, a] of [[523.25, .5], [659.26, .5], [783.99, .6], [1046.5, .7]]) { mallet(o, 0, f, a * .8); chime(o, 0, f, a * .5, .3); } brassy(o, r, 0, 523.25, .4, .4); brassy(o, r, 0, 783.99, .4, .35); return finish(o, .125, .62, .15); }, 1, 1],
  speed: [(r) => { const o = buf(.6); for (const [t, f] of [[0, 783.99], [.09, 987.77], [.18, 1174.66]]) mallet(o, t, f, .7); mix(o, whoosh(r, .34, 500, 1700, 1100, 1.3, .7), .5); return finish(o, .075, .46, .1); }, 1, 1],                // faster now
  sag: [(r) => { const o = buf(1.45); wah(o, r, 0, 392, .22); wah(o, r, .26, 349.2, .22); wah(o, r, .52, 311.1, .7); return finish(o, .11, .55, .15); }, 1, 1],          // this round went to the computer
  // ---- the ceremony, beat by beat
  hop: [(r) => { const o = buf(.62); boing(o, 0, rand(r, 150, 165), { up: .6, wob: 10, depth: .3, decay: .13, amp: .7, speed: 8 }); mix(o, whoosh(r, .5, 380, 1200, 500, 1.2, .5), .7, .03); return finish(o, .11, .58, .1); }, 2, 1],
  perch: [(r) => { const o = buf(.5); for (const [t, a] of [[0, 1], [.045, .75]]) { KNOCK.dirt(o, r, t, rand(r, .85, 1), a); drop(o, t, 150, 75, .04, .04, a * .7, .003); } boing(o, .03, 150, { up: .4, wob: 12, depth: .25, decay: .07, amp: .4 }); mix(o, squelch(r, .1, 700, 350, 520), .6, .03); return finish(o, .14, .62, .08); }, 3, 1],
  poo: [course, 3, 4],
  /** 0 a pellet, 1 a poo, 2 a cow pat */
  splat: [(r, s) => { const o = buf([.34, .5, .85][s]), k = [1.5, 1, .72][s] * rand(r, .92, 1.08); puff(o, r, 0, 1.3, .0025, [.014, .024, .045][s], 1900 * k, 420 * k, .8); drop(o, 0, 210 * k, 82 * k, .05, .035 / k, .8, .003); mix(o, squelch(r, [.1, .17, .32][s], 1300 * k, 420 * k, 760 * k, 3.6, 30), 1.5, .012); flecks(o, r, [3, 7, 14][s], .06, [.16, .28, .5][s], 480 * k, 1700 * k, .3); return finish(o, [.11, .15, .18][s], .68, .07); }, 4, 3],
  drip: [(r) => { const o = buf(.3), f = rand(r, 420, 760); bubble(o, 0, f, .8, 1.1, 2); bubble(o, .035, f * 1.6, .25, .9, 1.7); return finish(o, .055, .4, .06); }, 5, 1],
  glug: [(r) => { const o = buf(.42), f = rand(r, 190, 205); drop(o, 0, f * 1.6, f * .8, .06, .045, .6, .006); bubble(o, .05, f, 1, 1.7, 3); bubble(o, .13, f * 1.7, .3, 1.3, 2.2); return finish(o, .09, .55, .08); }, 4, 1],           // it rises: the desk plays it higher the fuller the box
  blink: [(r) => { const o = buf(.16); for (const t of [0, .07]) { drop(o, t, 620, 520, .02, .012, .7, .003); puff(o, r, t, .3, .003, .008, 1300, 800, .9); } return finish(o, .05, .34, .04); }, 1, 1],
  // ---- voices: step = the animal
  ...Object.fromEntries(Object.entries({ strain: 'strain', cheer: 'cheer', groan: 'groan', yum: 'eat', aah: 'relief' }).map(([n, v]) => [n, [VOICES[v], 2, WHO.length]])),
  // ---- the menus
  click: [(r) => { const o = buf(.1); bubble(o, 0, 520, 1, .9, 1.3); return finish(o, .07, .4, .03); }, 1, 1],
  swirl: [(r) => { const L = buf(.85), R = buf(.85); for (const [o, side] of [[L, 1], [R, -1]]) { const x = noise(.8, r), q = new Svf(500, 4); each(x, (i, t) => { const k = t / .8, ph = TAU * (1.5 * t + 3.4 * t * t); if ((i & 15) === 0) q.set(glide(420, 1500, k) * (1 + .22 * Math.sin(ph)), 4); q.run(x[i]); return q.bp * (1 + .45 * side * Math.sin(ph)) * smooth(k / .25) * (1 - smooth((k - .6) / .4)); }); mix(o, x, 2); bubble(o, .52, 240, .5, 1.4, 2.6); bubble(o, .63, 170, .7, 1.5, 2.8); } return finish([L, R], .09, .5, .12); }, 2, 1],
};

// ---------------------------------------------------------------- held sounds: loops without a seam. (r) -> [samples]
export const LOOPS = {
  /** a tank with something in it: a belly that thinks it over */
  belly(r) { const d = 3, o = noise(d + .4, r), w = wander(r, 7, d + .4), v = wander(r, 3, d + .4); sweep(o, 'bp', (t) => 170 * Math.pow(2, .5 * w(t)), 5); each(o, (i, t) => o[i] * (.55 + .45 * v(t))); for (let i = 0; i < 12; i++) bubble(o, .1 + i / 12 * (d - .1) + rand(r, 0, .12), rand(r, 90, 190), rand(r, .1, .3), 1.2, 2.4); return loop(o, d, .1); },
};
/** sounds made with recordings (they wait for them), and those never played a second time */
export const RECORDED = new Set(['send', 'poo', 'pour']), FRESH = new Set(['send']);
export const ANIMALS = WHO, VOICED = ['strain', 'cheer', 'groan', 'yum', 'aah'];
