// Every effect in the game, as samples. Each function takes (r, step) and returns channels (one, or two) at dsp.js's SR; the dice are
// thrown inside, so another call is another take. SOUNDS[name] = [function, takes, steps]. `step` is a size, an animal or a toilet: see each.
// Poofighter's larder (poofighter/js/audio/shots.js) was the starting point for flush, boing, clang, splat and gulp; its crackling grains
// (pulse trains, 0.5 ms bursts) are gone: wet is made of bubbles and of noise that opens and closes smoothly.
import { SR, Svf, TAU, bubble, buf, clamp, drive, drop, each, finish, glide, lerp, loop, mix, noise, puff, rand, ring, smooth, sweep, wander } from './dsp.js';
import { VOICES, WHO, coo, honk, speak, trumpet, line } from './voice.js';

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

const TRICK = {
  scatter(r) { const o = buf(.62); puff(o, r, 0, .7, .003, .03, 1500, 700, .9); for (let i = 0; i < 6; i++) { const f = 330 * Math.pow(1.19, i) * rand(r, .97, 1.03); drop(o, i * .052, f, f * 1.7, .035, .028, 1 - i * .06); puff(o, r, i * .052, .35, .002, .008, f * 3, f * 2, 1.5); } return finish(o, .16, .66, .06); },             // brrrup: six pellets, going up
  brick(r) { const o = buf(.6), f = rand(r, 760, 820); let ph = 0; for (let i = 0; i < .27 * SR; i++) { const t = i / SR, k = t / .27; ph += TAU * f * Math.pow(.34, k * k) / SR; o[i] += (Math.sin(ph) + .2 * Math.sin(2 * ph)) * .6 * smooth(k / .08) * (1 - smooth((k - .8) / .2)); } KNOCK.tile(o, r, .27, .42, .9); drop(o, .27, 210, 70, .05, .07, 1.3); return finish(o, .16, .68, .08); },   // a whistle straight down
  jet(r) { const d = .62, o = whoosh(r, d, 500, 3000, 1500, 1.6, .18), w = wander(r, 20, d); each(o, (i, t) => o[i] * (.85 + .2 * w(t))); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR, k = t / d; ph += TAU * glide(340, 1150, k * 1.6) / SR; o[i] = o[i] * 1.3 + .28 * Math.sin(ph) * smooth(k / .1) * (1 - smooth((k - .35) / .6)); } bubble(o, .01, 420, .7, 1.6, 2); return finish(o, .16, .66, .08); },        // fssshhh, and a rising tone in it
  hop(r) { const o = buf(.85); mix(o, honk(r), .9); boing(o, .3, 210, { up: .2, wob: 15, depth: .35, decay: .13, amp: .75, speed: 7 }); return finish(o, .16, .66, .08); },
  pie(r) { const o = buf(.95); drop(o, 0, 170, 60, .08, .1, 1.3); puff(o, r, 0, 1.6, .003, .07, 1500, 260, .7, 'lp'); mix(o, squelch(r, .4, 1300, 320, 520, 3.5, 30), 2.2, .02); { const d = .62, x = buf(d), q = new Svf(620, 2), q2 = new Svf(1350, 3); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / SR, k = t / d; ph += (k < .7 ? glide(96, 74, k / .7) : glide(74, 128, (k - .7) / .3)) * (1 + .05 * Math.sin(t * 61)) / SR; const p = ph % 1, y = p < .35 ? Math.sin(Math.PI * p / .35) : -.538 * Math.sin(Math.PI * (p - .35) / .65); q.run(y); q2.run(y); x[i] = (y * .4 + q.bp + q2.bp * .6) * smooth(k / .06) * (1 - smooth((k - .75) / .25)); } mix(o, x, 1.5, .16); } flecks(o, r, 10, .1, .55, 330, 1500, .3); return finish(o, .18, .7, .12); },      // burst, and the raspberry inside it
  spray(r) { const d = .8, o = noise(d, r); sweep(o, 'bp', (t) => 700 + 450 * Math.sin(t * 9), 1); each(o, (i, t) => { const p = .5 + .5 * Math.sin(TAU * (19 * t + 9 * t * t)); return o[i] * p * p * smooth(t / .03) * (1 - smooth((t - .4) / .4)); }); for (let i = 0; i < 10; i++) { const t = .03 + i * .056; bubble(o, t, rand(r, 280, 620), .5, 1.1, 2); } return finish(o, .16, .66, .1); },       // the tail goes round: flubflubflub
  flap(r) { const o = buf(.85); for (const [t, a] of [[0, 1], [.12, .85], [.24, .65]]) { const n = whoosh(r, .11, 420, 1150, 520, 1.1, .6); mix(o, n, 1.4 * a, t); drop(o, t + .03, 210, 115, .04, .025, .45 * a, .006); } mix(o, coo(r), .8, .28); return finish(o, .15, .64, .08); },
  trumpet(r) { const o = buf(1.15); mix(o, trumpet(r), 1); mix(o, whoosh(r, .8, 260, 900, 300, .9, .3), 1.6, .12); drop(o, .1, 190, 80, .08, .09, .8, .01); return finish(o, .17, .68, .12); },
};
const TRICKS = Object.keys(TRICK);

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

// ---------------------------------------------------------------- V2: machines, buildings that come down, things that are not poo
const DIATONIC = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17];
/** a dry wooden wheel that wants oil: a slow sawtoothed squeak through a narrow throat */
function squeak(r, dur, f0, f1, amp = 1) {
  const o = buf(dur), a = new Svf(900, 5), b = new Svf(1750, 6), w = wander(r, 13, dur); let ph = 0;
  return each(o, (i, t) => { const k = t / dur; if ((i & 31) === 0) { const f = glide(820, 1250, k); a.set(f, 5); b.set(f * 1.9, 6); } ph += glide(f0, f1, smooth(k)) * (1 + .05 * w(t)) / SR; const p = ph % 1, x = p < .4 ? Math.sin(Math.PI * p / .4) : -.6667 * Math.sin(Math.PI * (p - .4) / .6); a.run(x); b.run(x); return amp * (a.bp + b.bp * .45 + x * .12) * Math.sin(Math.PI * Math.pow(k, .8)) * (.75 + .25 * w(t + .2)); });
}
const clack = (o, r, t, k, a) => { ring(o, t, [[980, .016, 1], [1490, .012, .7], [2330, .007, .35]], a, k, .0018); drop(o, t, 420 * k, 300 * k, .02, .014, a * .55); };

export const SOUNDS = {
  // ---- the slingshot
  walk: [(r) => { const o = buf(.2), f = rand(r, 330, 430); drop(o, 0, 175, 105, .04, .022, .9, .003); puff(o, r, 0, .7, .004, .012, 650, 350, .8, 'lp'); drop(o, .045, f, f * 1.5, .06, .022, .3, .01); return finish(o, .07, .42, .04); }, 4, 1],      // a rubber boot
  load: [(r) => { const o = buf(.5); mix(o, squelch(r, .16, 420, 900, 380, 4, 26), 1.6); drop(o, .12, 230, 110, .05, .04, .9); bubble(o, .15, 300, .6, 1.3, 2.4); boing(o, .17, 120, { up: .2, wob: 11, depth: .15, decay: .09, amp: .5 }); return finish(o, .14, .6, .06); }, 3, 1],
  /** step 0..2: how far it was pulled. A band let go, a wet slap, and off it goes. */
  fire: [(r, s) => { const o = buf(.85), f = [150, 185, 225][s] * rand(r, .97, 1.03); puff(o, r, 0, 1.1, .002, .02, 1500, 500, .8); boing(o, .002, f, { up: 1.5, wob: 21, depth: .22, decay: .13 + .02 * s, amp: 1, speed: -8 }); mix(o, squelch(r, .13, 1500, 420, 800, 3.5, 30), 1.4, .02); mix(o, whoosh(r, .5, 420, 1000 + 500 * s, 380, 1.4, .3), .6 + .35 * s, .05); return finish(o, .14 + .02 * s, .68, .1); }, 3, 3],
  trick: [(r, s) => TRICK[TRICKS[s]](r), 2, TRICKS.length],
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
  swish: [(r) => { const o = buf(.9); [1319, 1568, 2093, 2637].forEach((f, i) => chime(o, i * .055, f, .6 - i * .08, .16)); return finish(o, .075, .45, .15); }, 1, 1],
  royal: [(r) => { const o = buf(1.5); [[587, 0, .09], [587, .1, .09], [880, .2, .7]].forEach(([f, t, d]) => { brassy(o, r, t, f, d, .8); brassy(o, r, t, f * .75, d, .5); }); [1760, 2217, 2637, 3520].forEach((f, i) => chime(o, .26 + i * .06, f, .35, .3)); return finish(o, .1, .55, .2); }, 1, 1],       // the golden throne
  lid: [(r) => { const o = buf(.62); puff(o, r, 0, .4, .05, .02, 500, 900, .9); for (const [t, a, k] of [[.07, 1, .62], [.165, .42, .7], [.225, .2, .76], [.262, .1, .8]]) { KNOCK.wood(o, r, t, k, a); KNOCK.tile(o, r, t, k * .8, a * .5); drop(o, t, 190, 100, .03, .04, a * .8, .003); } return finish(o, .14, .64, .08); }, 2, 1],       // clap-ap-ap
  // ---- machines and mishaps
  explode: [(r) => { const L = buf(1.7), R = buf(1.7); for (const o of [L, R]) { drop(o, 0, 190, 42, .16, .2, 1.7, .003); drop(o, 0, 420, 130, .08, .06, .7, .003); puff(o, r, 0, 2, .003, .11, 2300, 170, .6, 'lp'); puff(o, r, .05, 1.1, .05, .33, 420, 120, .7, 'lp'); flecks(o, r, 12, .22, .8, 250, 1100, .35); } drive(L, 1.2); drive(R, 1.2); return finish([L, R], .2, .78, .3); }, 2, 1],
  beans: [(r) => { const o = buf(.4); KNOCK.iron(o, r, 0, 1.9, .7); puff(o, r, .01, .8, .01, .06, 1300, 2600, 1.5); return finish(o.map((v, i) => v * (1 - smooth((i / SR - .18) / .2))), .11, .55, .05); }, 1, 1],
  pipe: [(r) => { const o = buf(.95); const x = noise(.6, r); sweep(x, 'bp', (t) => glide(300, 1500, t / .28) * (t > .3 ? glide(1, .25, (t - .3) / .3) : 1), 5); each(x, (i, t) => x[i] * Math.sin(Math.PI * clamp(t / .6, 0, 1))); mix(o, x, 3); drop(o, .02, 120, 480, .3, .16, .7, .04); drop(o, .5, 520, 170, .07, .05, 1, .006); bubble(o, .56, 210, .7, 1.6, 2.8); return finish(o, .15, .64, .1); }, 2, 1],          // shhhLOOP ... tok
  // ---- score. `combo` steps climb a major scale
  combo: [(r, s) => { const o = buf(.85), f = 523.25 * Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12, 14, 16][s] / 12); mallet(o, 0, f, 1); chime(o, .07, f * 1.2599, .55, .16); chime(o, .14, f * 1.4983, .5, .22); return finish(o, .1, .55, .15); }, 1, 10],
  score: [(r) => { const o = buf(.13); mallet(o, 0, 1175, 1); return finish(o, .035, .25, .05); }, 1, 1],
  spare: [(r) => { const o = buf(.4); bubble(o, 0, 330, .8, 1.2, 2.2); mallet(o, .05, 784, 1); mallet(o, .12, 1047, .8); return finish(o, .12, .55, .08); }, 1, 1],
  star: [(r, s) => { const o = buf(1.2), f = [1047, 1319, 1568][s]; mallet(o, 0, f, .9); chime(o, .07, f, .8, .34); chime(o, .14, f * 2, .3, .26); return finish(o, .1, .55, .25); }, 1, 3],
  // ---- voices: step = the animal
  ...Object.fromEntries(Object.entries({ squat: 'strain', cheer: 'cheer', groan: 'groan', hurt: 'ow', yum: 'eat' }).map(([n, v]) => [n, [VOICES[v], 2, WHO.length]])),
  // ---- how it ended
  won: [(r) => { const o = buf(1.1); [[392, 0, .11], [523, .12, .11], [659, .24, .11], [784, .36, .55]].forEach(([f, t, d]) => { brassy(o, r, t, f, d, .7); chime(o, t, f * 2, .35, .15); }); return finish(o, .12, .6, .15); }, 1, 1],
  lost: [(r) => { const o = buf(1.35); let ph = 0; for (let i = 0; i < 1.2 * SR; i++) { const t = i / SR, k = t / 1.2; ph += TAU * glide(720, 190, smooth(k)) * (1 + .02 * Math.sin(TAU * 7 * t)) / SR; o[i] += (Math.sin(ph) + .16 * Math.sin(2 * ph)) * smooth(k / .05) * (1 - smooth((k - .8) / .2)); } KNOCK.dirt(o, r, 1.16, .8, 1); return finish(o, .11, .55, .08); }, 1, 1],         // a slide whistle all the way down
  // ---- Poo Wars
  turn: [(r, s) => { const o = buf(.62), n = s ? [784, 587] : [587, 784]; mallet(o, 0, n[0], .9); mallet(o, .13, n[1], 1); chime(o, .13, n[1], .4, .14); return finish(o, .11, .55, .1); }, 1, 2],             // yours goes up, mine goes down
  crater: [(r) => { const o = buf(.95); drop(o, 0, 170, 46, .09, .12, 1.5, .003); puff(o, r, 0, 1.7, .004, .06, 1100, 190, .7, 'lp'); puff(o, r, .08, .6, .05, .16, 600, 220, .7); for (let i = 0; i < 9; i++) { const t = .14 + later(r, .5); drop(o, t, rand(r, 200, 340), 120, .03, .018, .3, .003); puff(o, r, t, .4, .004, .015, 700, 400, .8); } return finish(o, .17, .72, .15); }, 3, 1],
  heal: [(r) => { const o = buf(1.1); [392, 523, 659, 784, 1047].forEach((f, i) => { bubble(o, i * .075, f, .8, .5, 3); chime(o, i * .075 + .02, f * 2, .22, .2); }); return finish(o, .11, .55, .2); }, 1, 1],
  levelup: [(r) => { const o = buf(1.35); [523, 659, 784, 1047].forEach((f, i) => { brassy(o, r, i * .09, f, i === 3 ? .5 : .1, .6); mallet(o, i * .09, f * 2, .4); }); brassy(o, r, .27, 659, .5, .4); brassy(o, r, .27, 784, .5, .4); [1568, 2093, 2637].forEach((f, i) => chime(o, .4 + i * .07, f, .24, .2)); return finish(o, .12, .6, .2); }, 1, 1],
  card: [(r) => { const o = buf(.75); mix(o, whoosh(r, .16, 700, 2200, 1200, 1.1, .6), 1.3); KNOCK.card(o, r, .13, 1.5, .7); chime(o, .16, 880, .7, .18); chime(o, .22, 1319, .6, .24); return finish(o, .11, .55, .15); }, 1, 1],
  roundover: [(r) => { const o = buf(2.1); for (const t of [0, .26, .52]) ring(o, t, [[698, .5, 1], [1396, .3, .4], [1878, .22, .35], [2790, .1, .15]], t === .52 ? 1 : .7, 1, .003); return finish(o, .12, .6, .4); }, 1, 1],              // ding ding DING
  // somebody drops out of the bottom of the map: a whistle that goes down and away, and long after it a small plop, far below
  fall: [(r) => { const o = buf(2.5), D = 1.5; let ph = 0, lp = 0; for (let i = 0; i < D * SR; i++) { const t = i / SR, k = t / D, f = glide(1660, 310, Math.pow(k, 1.25)) * (1 + .014 * Math.sin(TAU * 6.2 * t) * smooth(t / .25)); ph += TAU * f / SR; lp += (Math.sin(ph) + .14 * Math.sin(2 * ph) - lp) * lerp(.5, .06, k); o[i] += lp * smooth(t / .05) * lerp(1, .5, k) * (1 - smooth((t - D + .22) / .22)); }
    drop(o, 1.72, 250, 120, .05, .05, .55, .008); drop(o, 1.76, 330, 720, .09, .05, .34, .012); bubble(o, 1.86, 520, .3, 1, 2); bubble(o, 1.95, 690, .18, 1, 2); return finish(o, .1, .5, .25); }, 1, 1],
  // the dirt is filled in, everybody up again: ta-ta-TAA
  newround: [(r) => { const o = buf(1.1); [[784, 0, .07], [784, .1, .07], [1047, .2, .3]].forEach(([f, t, d]) => { brassy(o, r, t, f, d, .55); mallet(o, t, f, .7); }); brassy(o, r, .2, 659, .3, .4); chime(o, .2, 1319, .45, .22); chime(o, .27, 1568, .4, .24); chime(o, .34, 2093, .35, .26); return finish(o, .11, .55, .2); }, 1, 1],
  over: [(r) => { const o = buf(2.3); [[523, 0, .15], [523, .17, .08], [523, .26, .08], [698, .36, .3], [659, .68, .14], [698, .84, .14], [784, 1, .95]].forEach(([f, t, d]) => { brassy(o, r, t, f, d, .7); brassy(o, r, t, f * (t === 1 ? .667 : .75), d, .45); }); brassy(o, r, 1, 1047, .95, .4); [1568, 2093, 2637, 3136].forEach((f, i) => chime(o, 1.05 + i * .06, f, .2, .25)); return finish(o, .13, .62, .2); }, 1, 1],
  wind: [(r) => { const d = 1.25, L = whoosh(r, d, 240, 820, 330, 2.2, .45), R = whoosh(r, d, 260, 760, 300, 2.2, .52); return finish([L, R], .1, .5, .15); }, 2, 1],
  // ---- V2. `clunk`: a thing that is not poo hits the bowl (0 light, 1 like a phone, 2 a bowling ball); the plop itself is the usual one
  clunk: [(r, s) => { const o = buf([.4, .5, .8][s]), k = [1.35, .95, .58][s] * rand(r, .96, 1.04); KNOCK.tile(o, r, 0, k, 1); drop(o, 0, 240 * k, 120 * k, .05, .05 / k, .9, .003); KNOCK.tile(o, r, rand(r, .07, .09), k * 1.17, .4); if (s === 2) { drop(o, .004, 120, 48, .12, .13, 1.2, .004); KNOCK.iron(o, r, .01, .55, .3); } return finish(o, [.1, .13, .17][s], .64, .08); }, 2, 3],
  /** the last call: one note, two reeds, that sags as the water closes over it */
  phone: [(r) => { const d = 1.25, o = buf(d); let ph = 0, lp = 0; for (let i = 0; i < d * SR; i++) { const t = i / SR, k = t / d, f = 783.99 * (1 - .012 * Math.sin(TAU * 5.5 * t)) * Math.pow(2, -smooth((k - .35) / .6) * 5 / 12); ph += TAU * f / SR; const y = Math.sin(ph) + .35 * Math.sin(2 * ph) + .22 * Math.sin(3 * ph) + .3 * Math.sin(ph * 1.5); lp += (y * (.72 + .28 * Math.sin(TAU * 13 * t)) - lp) * lerp(.5, .035, smooth(k * 1.25)); o[i] = lp * smooth(t / .02) * (1 - smooth((k - .6) / .4)); } for (let i = 0; i < 6; i++) bubble(o, .42 + i * .11 + rand(r, 0, .03), rand(r, 420, 800), .22, 1, 2); return finish(o, .115, .55, .15); }, 1, 1],
  ting: [(r) => { const o = buf(1); ring(o, 0, [[3136, .26, 1], [3150, .24, .5], [6010, .07, .16]], 1, 1, .002); ring(o, .13, [[3136, .2, 1], [6010, .05, .12]], .4, 1, .002); return finish(o, .06, .4, .2); }, 1, 1],
  /** false teeth, still talking: they clatter, slow down and give up */
  chatter: [(r) => { const o = buf(.95); let t = 0; for (let i = 0; i < 12; i++) { const a = 1 - i * .055; clack(o, r, t, rand(r, .92, 1.06) * (i % 2 ? 1.16 : 1), a); t += .036 + .0052 * i + rand(r, 0, .006); } return finish(o, .1, .55, .06); }, 2, 1],
  /** step 0..8: the chain is that long. A major scale going up on a marimba, with the third above it, and more bells the longer it gets */
  chain: [(r, s) => { const o = buf(.95), f = 523.25 * Math.pow(2, DIATONIC[s] / 12), g = 523.25 * Math.pow(2, DIATONIC[s + 2] / 12); mallet(o, 0, f, 1); drop(o, 0, f / 2, f / 2, 1, .12, .5, .004); mallet(o, .012, g, .32 + .03 * s); chime(o, .03, f * 2, .1 + .035 * s, .12 + .02 * s); if (s > 5) chime(o, .075, g * 2, .06 * (s - 4), .22); return finish(o, .085 + .003 * s, .55, .2); }, 1, 9],
  snip: [(r) => { const o = buf(.6); puff(o, r, 0, .9, .003, .009, 2600, 3300, 1.4); puff(o, r, .032, 1.2, .002, .012, 3000, 1700, 1.2); ring(o, .032, [[1980, .03, .5], [3120, .02, .25]], .8, rand(r, .96, 1.04)); boing(o, .045, rand(r, 188, 205), { up: .9, wob: 17, depth: .2, decay: .075, amp: .8 }); mix(o, whoosh(r, .22, 500, 1500, 420, 1.3, .35), .8, .06); return finish(o, .13, .6, .06); }, 2, 1],
  /** 0 a big button: down it goes, and a relay answers. 1 a lever thrown over */
  trigger: [(r, s) => { const o = buf(s ? .75 : .5), k = rand(r, .97, 1.03); if (s) { for (let i = 0; i < 4; i++) clack(o, r, i * .028, k * (.62 + .05 * i), .4); KNOCK.iron(o, r, .125, .9 * k, .8); drop(o, .125, 200, 92, .05, .05, 1, .003); } else { drop(o, 0, 300 * k, 170 * k, .04, .03, 1, .003); puff(o, r, 0, .6, .003, .012, 900, 500, .9, 'lp'); clack(o, r, .062, .7 * k, .9); drop(o, .064, 190, 105, .04, .04, .9, .003); mallet(o, .1, 1318.5, .22); } return finish(o, .14, .62, .08); }, 2, 2],
  /** 0 a gate runs up its rails, 1 a trapdoor lets go and swings down */
  open: [(r, s) => { const o = buf(.9); if (s) { clack(o, r, 0, .8, .8); mix(o, squeak(r, .26, 74, 128), .9, .03); mix(o, whoosh(r, .24, 260, 700, 240, 1, .7), .9, .08); KNOCK.wood(o, r, .29, .62, 1.1); drop(o, .29, 170, 78, .05, .06, 1, .003); KNOCK.wood(o, r, .39, .7, .35); } else { for (let i = 0; i < 7; i++) clack(o, r, i * .043 + rand(r, 0, .006), .55 + .045 * i, .42 + .03 * i); const x = noise(.36, r); each(x, (i, t) => x[i] * smooth(t / .05) * (1 - smooth((t - .2) / .16))); mix(o, sweep(x, 'bp', (t) => glide(420, 950, t / .34), 2.2), .9); KNOCK.iron(o, r, .33, .72, .8); } return finish(o, .14, .62, .12); }, 2, 2],
  /** 0 off: the motor runs down. 1 on: it runs up */
  switch: [(r, s) => { const d = .72, o = buf(d); clack(o, r, 0, s ? .8 : .66, 1); drop(o, .002, 240, 140, .03, .03, .8, .003); let ph = 0; for (let i = 0; i < d * SR; i++) { const t = i / SR, k = t / d; ph += TAU * (s ? glide(62, 168, smooth(k * 1.5)) : glide(160, 48, k)) / SR; o[i] += (.3 * Math.sin(ph) + .2 * Math.sin(2 * ph) + .1 * Math.sin(3 * ph)) * smooth((t - .03) / .09) * (1 - smooth((k - .45) / .55)); } return finish(o, .11, .55, .1); }, 1, 2],
  spring: [(r) => { const o = buf(1.1), f = rand(r, 205, 222); KNOCK.iron(o, r, 0, 1.5, .28); boing(o, 0, f, { up: .9, wob: 23, depth: .34, decay: .19, amp: 1, speed: 12 }); drop(o, .004, f * .7, f * 2.3, .2, .12, .55, .008); mix(o, whoosh(r, .3, 380, 1300, 500, 1.3, .3), .9, .01); return finish(o, .15, .66, .12); }, 2, 1],
  pulley: [(r) => { const o = buf(.95); mix(o, squeak(r, .3, 96, 150), 1); mix(o, squeak(r, .34, 88, 176), .85, .27); clack(o, r, .6, .6, .7); drop(o, .602, 190, 100, .05, .05, .9, .003); clack(o, r, .68, .68, .25); return finish(o, .1, .55, .1); }, 2, 1],
  domino: [(r) => { const o = buf(.17), k = rand(r, .9, 1.1); clack(o, r, 0, k * .82, 1); KNOCK.wood(o, r, .001, k * 1.3, .35); return finish(o, .085, .5, .05); }, 6, 1],
  /** a whole building has come down: the ground growls, the last bits patter, dust */
  flatten: [(r) => { const d = 2.5, L = buf(d), R = buf(d), w = wander(r, 9, d); for (const o of [L, R]) { drop(o, 0, 120, 38, .3, .34, 1.5, .006); drop(o, .2, 96, 40, .25, .28, 1, .008); const x = noise(d, r), low = sweep(x.slice(), 'lp', (t) => glide(420, 95, t / 1.7), .7); each(low, (i, t) => low[i] * smooth(t / .05) * Math.exp(-t / .62) * (.72 + .28 * w(t))); mix(o, low, 2.6); puff(o, r, .1, .5, .14, .34, 900, 320, .7); for (let i = 0; i < 13; i++) { const t = .12 + later(r, 1.3); KNOCK[i % 3 ? 'wood' : 'card'](o, r, t, rand(r, .6, 1.2), rand(r, .12, .34) * (1 - t * .5)); } } return finish([L, R], .17, .7, .35); }, 2, 1],
  /** every loose thing is down the pan: a broom, and everything sparkles */
  sweep: [(r) => { const o = buf(1.9); mix(o, whoosh(r, .2, 900, 2600, 1300, 1, .5), .9); mix(o, whoosh(r, .24, 900, 3000, 1500, 1, .5), 1, .19); [523, 659, 784, 1047, 1319].forEach((f, i) => mallet(o, .36 + i * .07, f, .8)); [[784, .74, .1], [1047, .86, .45]].forEach(([f, t, d]) => { brassy(o, r, t, f, d, .5); brassy(o, r, t, f * .75, d, .3); }); [2093, 2637, 3136].forEach((f, i) => chime(o, .9 + i * .08, f, .28, .3)); return finish(o, .11, .58, .3); }, 1, 1],
  /** something rolled off the edge of the world */
  gone: [(r) => { const o = buf(.75); let ph = 0; for (let i = 0; i < .42 * SR; i++) { const t = i / SR, k = t / .42; ph += TAU * glide(620, 230, k) * (1 + .015 * Math.sin(TAU * 8 * t)) / SR; o[i] += (Math.sin(ph) + .12 * Math.sin(2 * ph)) * .7 * smooth(k / .1) * (1 - smooth((k - .55) / .45)); } drop(o, .5, 190, 95, .05, .04, .5, .005); return finish(o, .07, .42, .08); }, 1, 1],
  click: [(r) => { const o = buf(.1); bubble(o, 0, 520, 1, .9, 1.3); return finish(o, .07, .4, .03); }, 1, 1],            // for buttons
};

// ---------------------------------------------------------------- held sounds: loops without a seam. (r) -> [samples]
export const LOOPS = {
  /** the band under load: played faster the further it is pulled. A rubbery groan that sticks and slides, smooth all the way. */
  creak(r) {
    const d = 2.2, o = buf(d + .4), w = wander(r, 17, d + .4), slow = wander(r, 5, d + .4), a = new Svf(620, 3), b = new Svf(1350, 4); let ph = 0;
    each(o, (i, t) => { ph += 118 * (1 + .07 * w(t) + .06 * slow(t)) / SR; const p = ph % 1, x = p < .4 ? Math.sin(Math.PI * p / .4) : -.6667 * Math.sin(Math.PI * (p - .4) / .6); a.run(x); b.run(x); return (x * .4 + a.bp + b.bp * .5) * (.62 + .38 * w(t + .13)); }); return loop(o, d, .1);
  },
  /** something round on a rail: low noise over boards, with the slow bump of a thing not quite round. Played faster the faster it goes */
  roll(r) { const d = 2.4, o = noise(d + .4, r), w = wander(r, 15, d + .4), low = sweep(o.slice(), 'lp', 260, .8), mid = sweep(o, 'bp', 480, 1.1); each(o, (i, t) => (low[i] * 1.7 + mid[i] * .55) * (.7 + .3 * Math.sin(TAU * 7.5 * t) * (.6 + .4 * w(t)))); return loop(o, d, .13); },
  /** a fan: air chopped by three blades over a motor */
  fan(r) { const d = 2, o = noise(d + .4, r); sweep(o, 'bp', 520, .7); each(o, (i, t) => o[i] * (.72 + .28 * Math.sin(TAU * 21 * t)) + .10 * Math.sin(TAU * 126 * t) + .07 * Math.sin(TAU * 252 * t) + .03 * Math.sin(TAU * 378 * t)); return loop(o, d, .1); },
};
export const TRICK_IDS = TRICKS, CRITTER_IDS = CRITTERS, KNOCKS = Object.keys(KNOCK), BREAKS = Object.keys(BREAK), ANIMALS = WHO;
