// Round 8. What the toys say (js/shaft/toys/), and the instruments of the music that answers (jazz.js plays them). Written like sounds.js: name: [function (r, step), takes, steps].
// They sit under the old ones in loudness (chain .085 to .11, spring .15): a toy is heard often, and every good thing has a note of the tune on top of it. dev/toy-bling.mjs measures them.
import { SR, TAU, bubble, buf, drive, drop, each, finish, glide, mix, noise, puff, rand, ring, smooth, sweep, wander } from './dsp.js';
import { KNOCK, boing, brassy, chime, clack, flecks, squelch, whoosh } from './parts.js';

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
/** What the instruments are recorded at: one take for every three semitones, played a semitone up or down for those between. jazz.js reads these */
export const VIBE = { at: 58, every: 3, n: 15 }, BASS = { at: 34, every: 3, n: 9 }, STAB = { roots: [55, 58, 61, 64], chords: [[0, 4, 7, 9], [0, 3, 7, 10], [0, 4, 10, 14]] };
/** torn: short rips of noise that get thinner */
const rip = (r, d, lo, hi, n) => { const x = noise(d, r), w = wander(r, n, d); each(x, (i, t) => x[i] * smooth(t / .01) * (1 - smooth((t - d * .5) / (d * .5))) * Math.pow(Math.abs(w(t)), .7)); return sweep(x, 'bp', (t) => glide(lo, hi, t / d), 1.3); };

export const TOYSOUNDS = {
  // ---- breakables
  /** a peg is hit and sinks: a small dry tok, and it slides down its hole */
  pegdown: [(r) => { const o = buf(.3), k = rand(r, .95, 1.06); clack(o, r, 0, .8 * k, .8); drop(o, .03, 520 * k, 210 * k, .09, .04, .5, .01); puff(o, r, .04, .25, .02, .03, 900, 400, 1, 'lp'); return finish(o, .085, .5, .05); }, 4, 1],
  /** the kick peg: a tight rubber crack */
  pegkick: [(r) => { const o = buf(.5); puff(o, r, 0, .9, .0018, .01, 2200, 900, .9); boing(o, 0, rand(r, 262, 280), { up: 1.3, wob: 27, depth: .25, decay: .08, amp: 1, speed: 10 }); drop(o, .002, 300, 760, .09, .06, .5, .005); return finish(o, .125, .6, .06); }, 2, 1],
  /** the slow peg: it gives, like putty */
  pegsoft: [(r) => { const o = buf(.42); drop(o, 0, 210, 105, .08, .05, .8, .005); mix(o, squelch(r, .2, 700, 320, 480, 3, 26), 1.3, .01); return finish(o, .1, .55, .06); }, 2, 1],
  gunkoff: [(r) => { const o = buf(.6); mix(o, squelch(r, .22, 520, 1100, 380, 4, 30), 1.7); drop(o, .02, 190, 92, .07, .05, .8, .004); puff(o, r, .05, .7, .01, .05, 700, 260, .7, 'lp'); flecks(o, r, 6, .12, .26, 320, 1000, .3); return finish(o, .12, .6, .08); }, 4, 1],
  brickoff: [(r) => { const o = buf(.5), k = rand(r, .92, 1.1); KNOCK.tile(o, r, 0, .8 * k, .9); drop(o, 0, 260, 120, .04, .04, .7, .003); for (let i = 0; i < 4; i++) KNOCK.tile(o, r, .07 + .3 * r() * r(), rand(r, 1.1, 1.8), rand(r, .12, .3)); return finish(o, .115, .6, .07); }, 3, 1],
  /** the way is open: the last of it gives, a cork's pop, and water runs */
  unblock: [(r) => { const o = buf(1.3); mix(o, squelch(r, .26, 300, 900, 1500, 4, 24), 1.5); drop(o, .2, 240, 900, .05, .06, 1.1, .005); puff(o, r, .2, .8, .003, .03, 1200, 500, .8); const x = noise(.9, r); sweep(x, 'bp', (t) => 500 + 500 * smooth(t / .5), 1.4); each(x, (i, t) => x[i] * smooth(t / .15) * (1 - smooth((t - .3) / .6))); mix(o, x, .8, .28); for (let i = 0; i < 9; i++) bubble(o, .3 + i * .07 + rand(r, 0, .03), rand(r, 380, 900), .35, 1, 2); return finish(o, .125, .62, .15); }, 2, 1],
  // ---- soft things
  hairtear: [(r) => { const o = buf(.45); mix(o, rip(r, .24, 1900, 700, 70), 1.9); boing(o, .03, rand(r, 300, 360), { up: .6, wob: 19, depth: .2, decay: .05, amp: .5 }); drop(o, .09, 180, 110, .05, .03, .4, .006); return finish(o, .1, .55, .06); }, 3, 1],
  /** the trampoline takes the weight; then throws it */
  trampin: [(r) => { const o = buf(.35); drop(o, 0, 190, 92, .16, .07, 1, .01); puff(o, r, 0, .5, .008, .03, 500, 220, .8, 'lp'); return finish(o, .08, .5, .06); }, 2, 1],
  tramp: [(r) => { const o = buf(.85); boing(o, 0, rand(r, 138, 148), { up: .7, wob: 15, depth: .36, decay: .16, amp: 1, speed: 6 }); drop(o, .004, 150, 520, .24, .13, .6, .01); mix(o, whoosh(r, .26, 300, 900, 350, 1.2, .35), .7, .02); return finish(o, .13, .62, .1); }, 2, 1],
  /** the weight on a rope: a wooden clonk, and the rope creaks */
  ropehit: [(r) => { const o = buf(.5); KNOCK.wood(o, r, 0, .58, 1); drop(o, 0, 170, 96, .05, .06, .8, .003); for (let i = 0; i < 3; i++) drop(o, .12 + i * .07, 340 + 40 * i, 430 + 40 * i, .05, .03, .16, .015); return finish(o, .11, .58, .06); }, 2, 1],
  /** its bell. In the key of the tune */
  ropebell: [(r) => { const o = buf(1.5); ring(o, 0, [[1046.5, .5, 1], [1046.5 * 2.01, .3, .5], [1046.5 * 2.99, .2, .3], [1046.5 * 4.2, .1, .14]], 1, 1, .002); ring(o, 0, [[1049.5, .46, .5]], 1, 1, .002); return finish(o, .09, .5, .3); }, 1, 1],
  jelly: [(r) => { const o = buf(.8); boing(o, 0, rand(r, 96, 108), { up: .8, wob: 8, depth: .5, decay: .15, amp: 1, speed: 5 }); mix(o, squelch(r, .3, 380, 760, 300, 5, 16), 1.1, .02); bubble(o, .1, 300, .5, 1.2, 2); return finish(o, .115, .58, .1); }, 3, 1],
  // ---- movers
  /** a cup takes the poo: a soft clap of tin and a gulp */
  cupcatch: [(r) => { const o = buf(.5); ring(o, 0, [[620, .07, .6], [930, .05, .4], [1510, .03, .2]], .8, rand(r, .97, 1.03), .002); drop(o, 0, 210, 120, .04, .04, .8, .003); bubble(o, .09, 330, .7, 1.3, 2.4); return finish(o, .115, .58, .08); }, 2, 1],
  /** ... and lets it go: a latch and a pop */
  cupdrop: [(r) => { const o = buf(.35); clack(o, r, 0, .9, .7); drop(o, .03, 520, 260, .05, .035, .9, .004); bubble(o, .07, 560, .4, .8, 2); return finish(o, .085, .5, .05); }, 2, 1],
  /** every cup of a wheel: a ratchet spins up and a bell on top. In the key of the tune */
  wheeldone: [(r) => { const o = buf(1.5); let t = 0; for (let i = 0; i < 12; i++) { clack(o, r, t, .7 + .05 * i, .35 + .03 * i); t += .062 - .0032 * i; } [784, 1046.5, 1318.5, 1568].forEach((f, i) => chime(o, .46 + i * .06, f, .55, .28)); return finish(o, .11, .58, .25); }, 1, 1],
  /** the pocket: thup, and something deep inside says thanks */
  pocketin: [(r) => { const o = buf(.75); puff(o, r, 0, .9, .004, .03, 800, 300, .8, 'lp'); drop(o, .005, 300, 92, .08, .07, 1, .004); bubble(o, .12, 210, .9, 1.5, 2.2); bubble(o, .22, 320, .5, 1.3, 2.2); return finish(o, .125, .62, .1); }, 2, 1],
  /** a straight shot lands on the hood: dull tin, nothing won */
  hood: [(r) => { const o = buf(.45); ring(o, 0, [[290, .07, 1], [437, .05, .7], [668, .03, .4]], 1, rand(r, .96, 1.04), .002); drop(o, 0, 170, 110, .04, .04, .8, .003); return finish(o, .1, .55, .06); }, 2, 1],
  // ---- bugs
  beetlegrab: [(r) => { const o = buf(.45); for (let i = 0; i < 4; i++) clack(o, r, i * .034, 1.25 + .08 * i, .5); drop(o, .13, 210, 320, .08, .05, .8, .01); mix(o, squelch(r, .14, 500, 900, 400, 4, 30), 1, .12); return finish(o, .1, .55, .06); }, 2, 1],
  /** six small feet and a ball: half a second of it; ask again every half second while he rolls */
  beetleroll: [(r) => { const o = buf(.56), x = noise(.56, r); sweep(x, 'lp', 300, .8); each(x, (i, t) => x[i] * Math.sin(Math.PI * t / .56) * (.7 + .3 * Math.sin(TAU * 9 * t))); mix(o, x, 2); for (let i = 0; i < 8; i++) clack(o, r, .02 + i * .062 + rand(r, 0, .008), rand(r, 1.3, 1.6), .16); return finish(o, .065, .4, .08); }, 3, 1],
  beetletoss: [(r) => { const o = buf(.6); drop(o, 0, 150, 420, .12, .07, .9, .015); mix(o, whoosh(r, .34, 350, 1500, 500, 1.3, .3), 1.1, .02); clack(o, r, .1, 1.3, .6); return finish(o, .115, .6, .08); }, 2, 1],
  /** the thread winds in */
  spidergrab: [(r) => { const o = buf(.55); mix(o, squelch(r, .1, 900, 500, 800, 4, 30), 1.1); let ph = 0; for (let i = 0; i < .36 * SR; i++) { const t = i / SR, k = t / .36; ph += TAU * glide(280, 620, k) * (1 + .05 * Math.sin(TAU * 21 * t)) / SR; o[i + 2400] += .6 * (Math.sin(ph) + .2 * Math.sin(2 * ph)) * smooth(k / .1) * (1 - smooth((k - .6) / .4)); } return finish(o, .095, .55, .06); }, 2, 1],
  spiderthrow: [(r) => { const o = buf(.65); boing(o, 0, rand(r, 320, 345), { up: .7, wob: 24, depth: .22, decay: .09, amp: .8, speed: 9 }); mix(o, whoosh(r, .36, 500, 2000, 600, 1.3, .25), 1, .01); return finish(o, .11, .58, .08); }, 2, 1],
  /** zzip, and it is off */
  flyhit: [(r) => { const d = .34, o = buf(d + .06); let ph = 0; for (let i = 0; i < d * SR; i++) { const t = i / SR, k = t / d; ph += glide(190, 420, k) * (1 + .1 * Math.sin(t * 90)) / SR; let y = 0; for (let h = 1; h < 7; h++) y += Math.sin(TAU * h * ph) / h; o[i] = y * .5 * smooth(k / .05) * (1 - smooth((k - .35) / .65)); } sweep(o, 'bp', 900, .8); drop(o, 0, 420, 250, .03, .025, .9, .003); return finish(o, .09, .5, .05); }, 2, 1],
  pillhit: [(r) => { const o = buf(.5); clack(o, r, 0, 1.1, .7); boing(o, 0, rand(r, 225, 240), { up: .7, wob: 18, depth: .25, decay: .09, amp: .9 }); return finish(o, .105, .56, .06); }, 2, 1],
  // ---- the poo in two
  /** one wet rip and two notes that part: one up, one down */
  split: [(r) => { const o = buf(.75); mix(o, squelch(r, .2, 600, 1500, 500, 3.5, 34), 1.7); drop(o, .1, 392, 784, .1, .09, .8, .008); drop(o, .1, 392, 196, .1, .09, .8, .008); bubble(o, .24, 660, .4, .8, 2); return finish(o, .125, .62, .1); }, 2, 1],
  /** one of the two has left: a small pop, farther away */
  splitgone: [(r) => { const o = buf(.5); drop(o, 0, 620, 290, .07, .05, .8, .006); puff(o, r, .01, .4, .01, .05, 900, 400, .8, 'lp'); bubble(o, .13, 430, .3, 1, 2); return finish(o, .07, .45, .08); }, 2, 1],
  /** the end of a whip comes round */
  whip: [(r) => { const o = buf(.45); mix(o, whoosh(r, .16, 400, 2600, 1600, 1.2, .8), 1.1); puff(o, r, .12, 1, .0018, .012, 2400, 1000, .9); drop(o, .12, 330, 170, .04, .035, .7, .003); return finish(o, .115, .6, .05); }, 2, 1],

  // ---- the instruments of the music that answers
  /** a vibraphone: step s is the note VIBE.at + 3 s */
  vibe: [(r, s) => { const f = hz(VIBE.at + s * VIBE.every), d = glide(.42, .2, s / 14), o = buf(glide(1.1, .6, s / 14)); ring(o, 0, [[f, d, 1], [f * 3.98, d * .22, .22], [f * 9.9 < 15000 ? f * 9.9 : f * 2, .02, .06]], 1, 1, .002); puff(o, r, 0, .12, .0015, .006, Math.min(5000, f * 3), 1200, 1); each(o, (i, t) => o[i] * (1 - .16 * smooth(t / .15) * (.5 - .5 * Math.cos(TAU * 5.6 * t)))); return finish(o, .105, .52, .25); }, 1, VIBE.n],
  /** a plucked double bass: BASS.at + 3 s. Two of its harmonics are strong, for a phone that has no low end */
  bass: [(r, s) => { const f = hz(BASS.at + s * BASS.every), o = buf(.6); ring(o, 0, [[f, .17, 1], [f * 2, .13, .75], [f * 3, .09, .5], [f * 4, .06, .28], [f * 6, .03, .12]], 1, 1, .004); puff(o, r, 0, .25, .002, .008, 900, 500, 1); drive(o, 1.3); return finish(o, .12, .6, .08); }, 1, BASS.n],
  /** three horns and a fourth: four roots for each of three chords (major with a sixth, minor seventh, seventh) */
  stab: [(r, s) => { const o = buf(.42), root = STAB.roots[s % 4]; for (const [i, k] of STAB.chords[s / 4 | 0].entries()) brassy(o, r, .004 * i, hz(root + k), .24, .5); return finish(o, .1, .55, .06); }, 1, 12],
  /** brushes: 0 a swish on the snare, 1 a low drum, 2 a rim */
  brush: [(r, s) => { const o = buf([.24, .34, .16][s]); if (s === 0) { puff(o, r, 0, 1, .006, .035, 2600, 1700, .7); puff(o, r, 0, .4, .002, .012, 700, 400, .8); } else if (s === 1) { drop(o, 0, 170, 96, .06, .08, 1, .003); puff(o, r, 0, .3, .002, .01, 800, 400, .8); } else clack(o, r, 0, 1.15, 1); return finish(o, [.06, .1, .06][s], .45, .05); }, 2, 3],
};
