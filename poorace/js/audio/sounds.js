// Every effect in the game, as samples. Each function takes (r, step, take) and returns channels (one, or two) at dsp.js's SR; the dice
// are thrown inside, so another call is another take. SOUNDS[name] = [function, takes, steps]. `step` is a size, a pitch or an animal.
// Wet is made of bubbles and of noise that opens and closes smoothly; the boost, what is dropped and the accident are made of the owner's
// recordings (recordings.js) with synthesis round them. Whatever has a note is written in C, and index.js plays it in the key of the song.
import { SR, Svf, TAU, bubble, buf, clamp, drop, each, finish, glide, lerp, loop, mix, noise, puff, rand, ring, smooth, sweep, wander } from './dsp.js';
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
// ---------------------------------------------------------------- the ceremony's main course
/** the drop itself. step 0 the last little one, 1 about .55 s, 2 about .75 s, 3 the one nobody saw coming, 1.15 s and more */
}
export const COURSE = [[['tiny-2', 1.2], ['tiny-1', 1.15], ['fart-2', 1]], [['fart-4b', .85, 'deep-wet-3', 1.25], ['thunder-2', .95, 'splatter', 1.2], ['fart-4a', .8, 'deep-wet-1', 1.3]], [['deep-wet-3', 1, 'thunder-4', .95], ['thunder-4', .92, 'deep-wet-1', 1.1], ['splatter', .92, 'fart-4b', .75]], [['explosive-2', .74, 'thunder-3', .82], ['thunder-3', .78, 'deep-wet-1', .9], ['deep-wet-1', .82, 'explosive-1', .62]]];
function course(r, s, take = 0) {
  const list = COURSE[s], [a, va, b, vb] = list[take % list.length], T = [.12, .56, .76, 1.2][s], o = buf([.6, 1.25, 1.6, 2.4][s]), put = (name, v, g, t) => { const x = name && clip(name); if (!x) return false; const k = v * rand(r, .96, 1.05), y = bent(r, x, k, k * rand(r, .9, 1.02)); let e = 0; for (const q of y) e += q * q; mix(o, y, g / Math.sqrt(e / y.length + 1e-9), t); return true; };
  if (!put(a, va, .17, .004)) mix(o, parp(r, T, (k) => [230, 118, 98, 76][s] * lerp(1.1, .85, k), { rough: .1 }), .34, .004); put(b, vb, s === 3 ? .15 : .1, s === 3 ? .34 : .1);
  if (s) { // it is wet, and it keeps coming: thick bubbles as long as it runs, and a low push under it
    mix(o, squelch(r, T, 520, 300, 620, 2.6, 24), .3 + .08 * s, .02); mix(o, squelch(r, T * .8, 1100, 480, 760, 3.4, 30), .22, .06); for (let i = 0; i < 6 + 8 * s; i++) bubble(o, .03 + r() * T, rand(r, 150, 520), rand(r, .05, .17), rand(r, .7, 1.5), rand(r, 1.4, 2.4)); drop(o, .001, 150, 58, .08, .05 + .03 * s, .3 + .1 * s, .004);
  } else { bubble(o, .09, 420, .25, 1.2, 2); }
  return finish(o, [.12, .19, .2, .22][s], [.6, .74, .76, .8][s], [.08, .14, .16, .22][s]);
}

// ---------------------------------------------------------------- the track
/** a cardboard tube knocked: hollow, short, two or three notes at once */
const tube = (o, r, t, f, a) => { ring(o, t, [[f, .05, 1], [f * 2.02, .03, .45], [f * 2.76, .018, .3]], a, 1, .002); puff(o, r, t, a * .7, .002, .009, 1100, 600, .8); drop(o, t, f * .6, f * .45, .03, .025, a * .5, .003); };
/** a wet shoe on a wet floor: a squeal that climbs, wobbles and gives up */
function squeal(r, dur, lo, hi) { const x = buf(dur), w = wander(r, 26, dur + .1), A = new Svf(1500, 1.6); let ph = 0; for (let i = 0; i < x.length; i++) { const k = i / x.length, f = glide(lo, hi, smooth(Math.min(1, k * 1.5))) * (1 + .05 * w(i / SR)) * (1 - .25 * smooth((k - .75) / .25)); ph += f / SR; A.run(Math.sin(TAU * ph + 1.4 * Math.sin(TAU * ph)) + .18 * (r() * 2 - 1)); x[i] = (A.bp * .8 + A.lp * .4) * smooth(k / .12) * (1 - smooth((k - .7) / .3)) * (.7 + .3 * w(i / SR + .03)); } return x; }
function splat(r, s) { const o = buf([.34, .5, .85][s]), k = [1.5, 1, .72][s] * rand(r, .92, 1.08); puff(o, r, 0, 1.3, .0025, [.014, .024, .045][s], 1900 * k, 420 * k, .8); drop(o, 0, 210 * k, 82 * k, .05, .035 / k, .8, .003); mix(o, squelch(r, [.1, .17, .32][s], 1300 * k, 420 * k, 760 * k, 3.6, 30), 1.5, .012); flecks(o, r, [3, 7, 14][s], .06, [.16, .28, .5][s], 480 * k, 1700 * k, .3); return finish(o, [.11, .15, .18][s], .68, .07)[0]; }
/** 0 in a hurry, 1 on the beat: a ripper, and the rush of air it leaves behind, going up as they go away */
function boost(r, s, take = 0) {
  const T = [1.5, 2.1][s], L = buf(T), R = buf(T), a = stroke(r, 3 + s, take)[0]; mix(L, a, 1); mix(R, a, .96, .0015);
  const air = whoosh(r, T * .8, 260, [1300, 1900][s], 520, 1.2, .4), f = 95 + 25 * s, tail = parp(r, T * .55, (k) => f * lerp(1, 2.5, k * k), { lo: 520, hi: 1250, rough: .04, breath: .2 });
  each(tail, (i, t) => tail[i] * (1 - smooth(t / (T * .55)))); for (const [o, g, d] of [[L, .7, .02], [R, 1, .035]]) { mix(o, air, .34 * g, d); mix(o, tail, .13 * g, T * .22 + d); }
  return finish([L, R], [.2, .225][s], [.74, .8][s], .22);
}
/** on the mat. Long, and just when it seems to be over it is not */
function accident(r, _, take = 0) {
  const L = buf(3.5), R = buf(3.5), put = (x, g, t) => { mix(L, x, g, t); mix(R, x, g * .92, t + .002); };
  put(parp(r, .26, (k) => 330 * lerp(1, 1.7, k), { lo: 900, hi: 2000, rough: .06 }), .1, 0);                              // it asks politely
  put(course(r, 3, take)[0], .95, .26); put(course(r, 2, take + 1)[0], .85, 1.2); put(stroke(r, 2, take)[0], .6, 1.85); put(course(r, 0, take)[0], .6, 2.6);
  const low = noise(2.1, r); sweep(low, 'lp', 190, .8); each(low, (i, t) => low[i] * smooth(t / .3) * (1 - smooth((t - 1.3) / .8))); put(low, .8, .3);
  for (let i = 0; i < 24; i++) put((() => { const b = buf(.3); bubble(b, 0, rand(r, 140, 520), rand(r, .05, .16), 1.2, 2); return b; })(), 1, .4 + r() * 2);
  for (const [t, f] of [[2.85, 520], [3.02, 610], [3.2, 470]]) { bubble(L, t, f, .2, 1.1, 2); bubble(R, t, f, .16, 1.1, 2); }                              // drip. drip. drip
  return finish([L, R], .19, .76, .2);
}

export const SOUNDS = {
  // ---- your feet: small, soft, never the same twice; heard hundreds of times
  step: [(r) => { const o = buf(.11), f = rand(r, 125, 150); drop(o, 0, f, f * .6, .03, .02, .8, .004); puff(o, r, 0, .5, .003, .011, 620, 260, .7, 'lp'); return finish(o, .032, .26, .04); }, 6, 1],
  lane: [(r) => { const o = buf(.2), f = rand(r, 250, 275); mix(o, whoosh(r, .15, 700, 1700, 900, 1.2, .5), .7); drop(o, 0, f, f * 1.5, .06, .025, .6, .004); return finish(o, .05, .36, .05); }, 4, 1],
  jump: [(r) => { const o = buf(.34); boing(o, 0, rand(r, 205, 222), { up: -.3, wob: 9, depth: .14, decay: .07, amp: .8, speed: 10 }); mix(o, whoosh(r, .26, 480, 1300, 700, 1.2, .5), .5, .01); return finish(o, .07, .44, .07); }, 4, 1],
  land: [(r) => { const o = buf(.22); KNOCK.dirt(o, r, 0, rand(r, .9, 1.05), 1); KNOCK.dirt(o, r, .035, 1.25, .45); return finish(o, .065, .42, .05); }, 4, 1],
  bump: [(r) => { const o = buf(.26); KNOCK.wood(o, r, 0, .8, .7); KNOCK.clay(o, r, .004, .8, 1); return finish(o, .1, .52, .06); }, 3, 1],
  /** a clean press: a bar of the song's own scale. step: 3 semitones each from C5; index.js bends it the rest of the way */
  note: [(r, s) => { const f = 523.25 * Math.pow(2, s / 4), o = buf(.62); mallet(o, 0, f, .7); chime(o, 0, f, .5, .2); return finish(o, .07 * (1 - .04 * s), .42, .12); }, 1, 8],
  // ---- what goes wrong
  /** through a stack of toilet rolls: the thump, and then all of them on the floor */
  trip: [(r) => { const L = buf(1.15), R = buf(1.15); for (const o of [L, R]) { KNOCK.clay(o, r, 0, .7, 1.1); drop(o, 0, 150, 62, .06, .06, .9, .003); } for (let i = 0; i < 13; i++) { const t = .03 + Math.pow(i / 13, 1.35) * .8 + rand(r, 0, .04), f = rand(r, 290, 560), a = rand(r, .45, .9) * (1 - .5 * i / 13), k = r(); tube(L, r, t, f, a * (1 - .6 * k)); tube(R, r, t + .001, f, a * (.4 + .6 * k)); if (r() < .5) tube(k < .5 ? L : R, r, t + rand(r, .05, .09), f * 1.06, a * .35); } return finish([L, R], .15, .68, .12); }, 4, 1],
  slip: [(r) => { const L = buf(1.2), R = buf(1.2), q = squeal(r, .36, rand(r, 520, 600), rand(r, 1250, 1500)), b = splat(r, 2); mix(L, q, .5); mix(R, q, .42, .002); mix(L, b, 1, .34); mix(R, b, .92, .342); drop(L, .35, 130, 55, .07, .08, .5, .004); drop(R, .35, 130, 55, .07, .08, .5, .004); return finish([L, R], .15, .68, .1); }, 3, 1],
  skid: [(r) => { const o = buf(.2); mix(o, squeal(r, .16, 760, 980), .5); return finish(o, .035, .26, .05); }, 3, 1],
  up: [(r) => { const o = buf(.24); bubble(o, 0, 300, .8, 1.6, 2); drop(o, .03, 260, 420, .08, .03, .4, .005); return finish(o, .06, .4, .05); }, 2, 1],
  // ---- eating, and what comes of it
  gulp: [(r) => { const o = buf(.5); puff(o, r, 0, .5, .004, .016, 1500, 700, 1); puff(o, r, .05, .4, .004, .016, 1200, 600, 1); drop(o, .1, 460, 160, .07, .045, .8, .006); bubble(o, .17, 215, 1, 1.8, 2.8); bubble(o, .27, 330, .3, 1.3, 2.2); return finish(o, .11, .58, .08); }, 4, 1],
  /** full: three bubbles going up and a groan of pipes */
  full: [(r) => { const L = buf(.95), R = buf(.95); for (const [o, d] of [[L, 0], [R, .004]]) { [[0, 130], [.12, 165], [.24, 208], [.36, 262]].forEach(([t, f]) => { bubble(o, t + d, f, .8, 1.5, 3); drop(o, t + d, f * 1.3, f * .8, .05, .04, .4, .006); }); mix(o, squelch(r, .7, 150, 260, 420, 3, 20), 1, .05); chime(o, .48 + d, 1046.5, .22, .2); chime(o, .56 + d, 1318.5, .2, .24); } return finish([L, R], .12, .6, .15); }, 2, 1],
  boost: [boost, 5, 2],
  drop: [(r, _, take) => { const o = buf(1); mix(o, stroke(r, take % 2 ? 1 : 0, take)[0], 1); mix(o, whoosh(r, .3, 1300, 900, 340, 1.3, .2), .16, .12); return finish(o, .13, .6, .1); }, 6, 1],
  plop: [(r) => { const o = buf(.6), k = rand(r, .94, 1.08); drop(o, 0, 230 * k, 95, .05, .04, .6, .003); bubble(o, .035, 250 * k, 1, 1.5, 2.5); mix(o, splat(r, 1), .6, .01); return finish(o, .13, .62, .08); }, 4, 1],
  // ---- what comes at you (round 2)
  /** something is behind you: two knocks on a pipe, the second one lower, and the pipe hums */
  warn: [(r) => { const o = buf(.55); for (const [t, f, a] of [[0, 392, .8], [.13, 330, 1]]) { ring(o, t, [[f, .1, 1], [f * 2.01, .06, .5], [f * 3.02, .03, .25]], a, 1, .003); drop(o, t, 170, 110, .03, .03, a * .5, .003); puff(o, r, t, a * .3, .002, .006, 1500, 900, 1); } return finish(o, .09, .5, .1); }, 2, 1],
  /** covered: 0 by the spray, which goes on for a while; 1 by one that came down on you */
  splat: [(r, s) => { const T = [.95, 1][s], L = buf(T), R = buf(T), a = splat(r, 2), b = splat(r, 1); mix(L, a, 1); mix(R, a, .9, .002); mix(L, b, .3, .13); mix(R, b, .55, .11);
    if (s) for (const o of [L, R]) { drop(o, 0, 140, 52, .06, .09, 1, .003); KNOCK.clay(o, r, 0, .7, .6); } else { const w = squelch(r, .6, 700, 1500, 500, 2.4, 34); mix(L, w, .9, .03); mix(R, w, .75, .035); }
    flecks(L, r, 9, .22, .55, 420, 1500, .22); flecks(R, r, 9, .25, .55, 420, 1500, .22); return finish([L, R], [.14, .155][s], [.64, .68][s], .1); }, 4, 2],
  /** it came down beside you */
  miss: [(r) => { const o = buf(.6), k = rand(r, .94, 1.08); mix(o, splat(r, 1), .8); bubble(o, .05, 230 * k, .5, 1.5, 2.4); flecks(o, r, 5, .14, .3, 500, 1500, .16); return finish(o, .1, .55, .08); }, 4, 1],
  /** one in the air, seen from under it: a slide whistle going down, 1 s long (index.js plays it as long as the flight) */
  whistle: [(r) => { const o = buf(1.02), w = wander(r, 9, 1.1); let ph = 0; for (let i = 0; i < o.length; i++) { const k = i / o.length; ph += glide(1500, 520, smooth(k)) * (1 + .014 * w(i / SR) + .01 * Math.sin(TAU * 7 * k)) / SR; o[i] = (Math.sin(TAU * ph) + .16 * Math.sin(2 * TAU * ph)) * smooth(k / .12) * (1 - smooth((k - .86) / .14)) * (.45 + .55 * k); } mix(o, whoosh(r, 1, 2200, 1500, 600, 1.2, .3), .25); return finish(o, .05, .32, .04); }, 3, 1],
  /** something flies past your head; the middle of it, .25 s in, is when it is there */
  fly: [(r) => { const T = .62, L = buf(T), R = buf(T), up = rand(r, .92, 1.1), a = whoosh(r, T - .06, 520 * up, 1700 * up, 360, 1.5, .42), b = parp(r, T - .1, (k) => 118 * up * (1 - .38 * smooth((k - .3) / .3)), { lo: 420, hi: 1000, rough: .06, breath: .3 }); each(b, (i, t) => b[i] * Math.pow(Math.sin(Math.PI * clamp(t / (T - .1), 0, 1)), 2)); mix(R, a, 1); mix(L, a, .7, .02); mix(R, b, .22, .02); mix(L, b, .2, .035); return finish([L, R], .085, .5, .08); }, 5, 1],
  // ---- the race
  count: [(r) => { const o = buf(.45); mallet(o, 0, 783.99, .9); chime(o, 0, 783.99, .4, .16); KNOCK.wood(o, r, 0, 1.1, .35); return finish(o, .1, .55, .1); }, 1, 1],
  go: [(r) => { const o = buf(.8); for (const [f, a] of [[523.25, .5], [659.26, .5], [783.99, .6], [1046.5, .7]]) { mallet(o, 0, f, a * .8); chime(o, 0, f, a * .5, .3); } brassy(o, r, 0, 523.25, .4, .4); brassy(o, r, 0, 783.99, .4, .35); return finish(o, .125, .62, .15); }, 1, 1],
  /** the timing check and the test page's metronome: 0 the plain tick, 1 the one that starts a bar */
  tick: [(r, s) => { const o = buf(.16); ring(o, 0, [[[1050, 1400][s], .022, 1], [[2100, 2800][s], .012, .3]], .8, 1, .0015); drop(o, 0, 240, 170, .02, .02, .5, .002); return finish(o, .09, .5, .04); }, 1, 2],
  // ---- the finish
  door: [(r) => { const L = buf(1.1), R = buf(1.1); for (const [o, d] of [[L, 0], [R, .002]]) { mix(o, whoosh(r, .16, 300, 900, 500, 1.1, .8), .5); const t = .13 + d; KNOCK.dirt(o, r, t, .7, 1.2); KNOCK.wood(o, r, t, .42, 1); drop(o, t, 120, 48, .08, .11, 1.4, .003); for (let i = 0; i < 4; i++) KNOCK.wood(o, r, t + .09 + i * .055, .8 + .1 * i, .3 * Math.pow(.6, i)); ring(o, .62 + d, [[1240, .03, 1], [1870, .02, .6]], .28, 1, .002); KNOCK.wood(o, r, .625 + d, 1.3, .2); } return finish([L, R], .2, .76, .1); }, 2, 1],
  knock: [(r) => { const o = buf(.3), k = rand(r, .94, 1.06); ring(o, 0, [[172, .05, 1], [318, .035, .8], [590, .02, .4]], .9, k, .002); drop(o, 0, 110, 70, .04, .05, .8, .003); puff(o, r, 0, .5, .002, .008, 900, 500, .8); return finish(o, .13, .62, .06); }, 5, 1],
  accident: [accident, 2, 1],
  flush: [flush, 1, 3],
  // ---- voices: step = the animal
  ...Object.fromEntries(Object.entries({ strain: 'strain', cheer: 'cheer', groan: 'groan', yum: 'eat', aah: 'relief' }).map(([n, v]) => [n, [VOICES[v], 2, WHO.length]])),
  // ---- the menus
  click: [(r) => { const o = buf(.1); bubble(o, 0, 520, 1, .9, 1.3); return finish(o, .07, .4, .03); }, 1, 1],
  swirl: [(r) => { const L = buf(.85), R = buf(.85); for (const [o, side] of [[L, 1], [R, -1]]) { const x = noise(.8, r), q = new Svf(500, 4); each(x, (i, t) => { const k = t / .8, ph = TAU * (1.5 * t + 3.4 * t * t); if ((i & 15) === 0) q.set(glide(420, 1500, k) * (1 + .22 * Math.sin(ph)), 4); q.run(x[i]); return q.bp * (1 + .45 * side * Math.sin(ph)) * smooth(k / .25) * (1 - smooth((k - .6) / .4)); }); mix(o, x, 2); bubble(o, .52, 240, .5, 1.4, 2.6); bubble(o, .63, 170, .7, 1.5, 2.8); } return finish([L, R], .09, .5, .12); }, 2, 1],
};

// ---------------------------------------------------------------- held sounds: loops without a seam. (r) -> [samples]
export const LOOPS = {
  /** a gut with nowhere to put it */
  rumble(r) { const d = 3, o = noise(d + .4, r), w = wander(r, 7, d + .4), v = wander(r, 4, d + .4); sweep(o, 'bp', (t) => 135 * Math.pow(2, .5 * w(t)), 4); each(o, (i, t) => o[i] * (.5 + .5 * v(t))); for (let i = 0; i < 16; i++) bubble(o, .1 + i / 16 * (d - .1) + rand(r, 0, .1), rand(r, 80, 210), rand(r, .15, .4), 1.2, 2.4); return loop(o, d, .13); },
  /** something round and heavy coming along the floor, over the joins between the tiles */
  roll(r) { const d = 2.4, o = noise(d + .3, r), w = wander(r, 9, d + .3), q = 8; sweep(o, 'lp', (t) => 210 * Math.pow(2, .4 * w(t)), 1.1); each(o, (i, t) => o[i] * (.7 + .3 * Math.sin(TAU * q / d * t))); for (let i = 0; i < q; i++) { const t = .06 + i * d / q, a = rand(r, .25, .45); drop(o, t, 150, 84, .03, .035, a, .004); puff(o, r, t, a * .5, .004, .014, 700, 300, .7, 'lp'); } return loop(o, d, .13); },
  /** a burst pipe: a broad wet hiss with a splutter in it */
  spray(r) { const d = 2.2, o = noise(d + .3, r), low = o.slice(), w = wander(r, 16, d + .3), v = wander(r, 6, d + .3); sweep(o, 'bp', (t) => 1500 * Math.pow(2, .35 * w(t)), .8); sweep(low, 'bp', (t) => 520 * Math.pow(2, .4 * v(t)), 1.6); each(o, (i, t) => (o[i] * .55 + low[i]) * (.72 + .28 * w(t + .01))); for (let i = 0; i < 26; i++) bubble(o, .03 + i / 26 * (d - .05), rand(r, 260, 900), rand(r, .05, .16), 1, 1.8); sweep(o, 'lp', 2600, .6); sweep(o, 'lp', 3400, .6); return loop(o, d, .1); },
};
/** sounds made with recordings: they wait for them */
export const RECORDED = new Set(['boost', 'drop', 'accident']);
export const ANIMALS = WHO, VOICED = ['strain', 'cheer', 'groan', 'yum', 'aah'];
