// The band's instruments: one recording every few half tones; band.js plays them a little faster or slower for the notes between. All of it plain arithmetic.
//   KIT: entries of the larder (sounds.js), named 'k-<instrument>', a step for each recorded note. pick(instrument, midi) -> [name, step, rate]
// bass, pluck, chop, lead, horn and bell began as Poop Dig's (poodig/js/audio/kit.js); rude, toot, pick, sub and most of the skins and pots are new.
import { SR, Svf, TAU, bubble, buf, drop, puff, ring, smooth, soften, wander } from './dsp.js';
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
/** to a peak, both ends at nothing, no steep steps */
function level(o, peak, fade = .04) { let top = 1e-6; for (const v of o) top = Math.max(top, Math.abs(v)); const n = o.length, f = Math.round(fade * SR); for (let i = 0; i < n; i++) o[i] *= peak / top * smooth(i / 60) * smooth((n - 1 - i) / f); soften(o); o[0] = o[n - 1] = 0; return [o]; }
/** harmonics that may each come in late (brass) and die sooner (strings): H = [[times, loudness, seconds to 1/e, seconds to come in], ...] */
function tone(sec, f, H, { att = .006, vib = 0, late = .2, twin = 0, scoop = 0 } = {}) {
  const o = buf(sec); for (const cents of twin ? [-twin, twin] : [0]) { const f1 = f * Math.pow(2, cents / 1200), P = H.filter(([k]) => f1 * k < 14000); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; ph += f1 * (1 - scoop * Math.exp(-t / .028) + (vib ? vib * smooth((t - late) / .25) * Math.sin(TAU * 5.4 * t) : 0)) / SR; let y = 0; for (const [k, a, d, w] of P) y += a * (d ? Math.exp(-t / d) : 1) * (w ? smooth(t / w) : 1) * Math.sin(TAU * k * ph + k); o[i] += y * smooth(t / att); } } return o;
}
/** a reed: a narrow pulse through a nose. flap: how unsteady the lips are, 0..1 */
function reed(r, sec, f, { nose, width, flap, scoop, vib }) {
  const o = buf(sec), A = new Svf(nose[0], 2.2), B = new Svf(nose[1], 4), C = new Svf(Math.min(7500, f * 9 + 1800), .7), w = wander(r, 15, sec + .1); let ph = 0, hit = 1;
  for (let i = 0; i < o.length; i++) { const t = i / SR; ph += f * (1 - scoop * Math.exp(-t / .03) + vib * smooth((t - .22) / .2) * Math.sin(TAU * 6.1 * t) + flap * .012 * w(t)) / SR; if (ph >= 1) { ph -= 1; hit = 1 + flap * .5 * (r() - .5); } const y = (ph < width ? Math.sin(Math.PI * ph / width) : -width / (1 - width) * Math.sin(Math.PI * (ph - width) / (1 - width))) * hit; A.run(y); B.run(y); C.run(y * .35 + A.bp + B.bp * .55); o[i] = C.lp * smooth(t / .012) * (.82 + .18 * Math.exp(-t / .09)); }
  return o;
}
export const ZONES = { bass: [27, 31, 35, 39, 43, 47, 51], sub: [39, 43, 47, 51], pluck: [57, 61, 65, 69, 73, 77, 81, 85, 89], pick: [53, 57, 61, 65, 69, 73], chop: [53, 57, 61, 65, 69, 73], lead: [64, 68, 72, 76, 80, 84, 88, 92], horn: [48, 52, 56, 60, 64, 68, 72, 76, 80], rude: [46, 50, 54, 58, 62, 66, 70, 74, 78], toot: [41, 45, 49, 53, 57, 61, 65, 69], bell: [65, 70, 75, 80, 85, 90, 95] };
const MAKE = {
  bass: (r, m) => level(tone(.9, hz(m), [[1, 1, .6], [2, .7, .38], [3, .42, .22], [4, .2, .14], [5, .1, .09], [6, .05, .06]], { att: .006, scoop: .05 }), .52, .1),                  // a sock full of sand on a string
  sub: (r, m) => level(reed(r, .8, hz(m), { nose: [320, 700], width: .5, flap: .5, scoop: .06, vib: 0 }), .4, .1),                                                         // a tuba with a cold, under the bass in a fight
  pluck: (r, m) => level(tone(.75, hz(m), [[1, 1, .26], [2, .55, .16], [3, .38, .1], [4, .2, .065], [5.02, .12, .04], [7.03, .06, .025]], { att: .003 }), .5, .1),           // a small guitar
  pick: (r, m) => level(tone(.6, hz(m), [[1, 1, .18], [2, .34, .12], [3, .2, .06], [5, .08, .03]], { att: .004 }), .46, .1),                                                // the same hand, softer strings
  chop: (r, m) => level(tone(.9, hz(m), [[1, 1], [2, .5, .6], [3, .34], [4, .18, .3], [5, .12]], { att: .012, twin: 6 }), .34, .06),                                     // a squeeze box
  lead: (r, m) => { const o = tone(1.7, hz(m), [[1, 1], [2, .17], [3, .12], [4, .03]], { att: .022, vib: .007, scoop: .035 }); puff(o, r, 0, .22, .01, .025, hz(m) * 2, hz(m) * 2, 2); return level(o, .42, .08); },      // somebody who whistles through a gap
  horn: (r, m) => level(tone(1.6, hz(m), [[1, .8], [2, .74, 0, .02], [3, .6, 0, .035], [4, .38, 0, .05], [5, .24, 0, .06], [6, .13, 0, .08], [7, .07, 0, .09]], { att: .014, vib: .003, late: .35, twin: 4, scoop: .03 }), .4, .08),
  rude: (r, m) => level(reed(r, 1.5, hz(m), { nose: [780, 1650], width: .3, flap: .35, scoop: .09, vib: .012 }), .42, .08),                                            // a comb and paper in the back row
  toot: (r, m) => level(reed(r, 1.5, hz(m), { nose: [430, 980], width: .38, flap: .8, scoop: .12, vib: .008 }), .46, .08),                                              // the low one, lips not quite shut
  bell: (r, m) => { const o = buf(.9), f = hz(m); ring(o, 0, [[f, .26, 1], [f * 3.93, .07, .22], [f * 9.2, .02, .06]], 1, 1, .0025); return level(o, .42, .2); },              // wooden bars
};
const skin = (sec, f0, f1, slide, decay, click, peak) => (r) => { const o = buf(sec); drop(o, 0, f0, f1, slide, decay, 1, .002); puff(o, r, 0, click, .002, .009, 1100, 500, .8); return level(o, peak, .08); };
const HITS = {
  kick: (r) => { const o = buf(.3); drop(o, 0, 165, 50, .042, .07, 1, .002); puff(o, r, 0, .3, .0015, .005, 1700, 600, .8); return level(o, .64, .08); },
  snare: (r) => { const o = buf(.22); drop(o, 0, 245, 180, .03, .04, .65, .002); puff(o, r, 0, .8, .002, .042, 2500, 1700, .6); return level(o, .46, .06); },
  hat: (r) => { const o = buf(.07); puff(o, r, 0, 1, .002, .01, 6600, 5400, .8); return level(o, .2, .02); },
  open: (r) => { const o = buf(.36); puff(o, r, 0, 1, .002, .055, 6200, 5000, .8); return level(o, .2, .08); },
  shaker: (r) => { const o = buf(.1); puff(o, r, 0, 1, .018, .012, 4800, 5400, .9); return level(o, .18, .03); },
  tamb: (r) => { const o = buf(.2); puff(o, r, 0, .7, .003, .018, 7000, 6000, 1); ring(o, .002, [[5210, .035, .3], [6380, .05, .3], [7450, .03, .2]], 1, 1, .002); return level(o, .17, .05); },
  clap: (r) => { const o = buf(.2); for (const [t, a] of [[0, .6], [.011, .7], [.021, 1]]) puff(o, r, t, a, .0015, t ? .02 : .006, 1500, 1200, 1.1); return level(o, .42, .05); },
  rim: (r) => { const o = buf(.1); ring(o, 0, [[430, .02, 1], [1020, .012, .7], [1710, .007, .4]], 1, 1, .0015); puff(o, r, 0, .25, .0015, .004, 2200, 1500, 1); return level(o, .36, .03); },
  tom: skin(.4, 210, 118, .06, .1, .2, .55), bigtom: skin(.55, 142, 70, .07, .15, .3, .66), conga: skin(.28, 262, 226, .03, .06, .35, .46),
  block: (r) => { const o = buf(.14); ring(o, 0, [[690, .03, 1], [1180, .018, .5]], 1, 1, .002); void r; return level(o, .34, .04); },
  clank: (r) => { const o = buf(.5); ring(o, 0, [[392, .11, .8], [1046, .08, .7], [1713, .06, .45], [2780, .03, .3]], 1, 1, .0015); puff(o, r, 0, .5, .0015, .006, 2600, 1500, .8); return level(o, .34, .15); },       // a spanner on a pipe
  pan: (r) => { const o = buf(.45); ring(o, 0, [[880, .1, .8], [1409, .07, .55], [2330, .045, .4], [3480, .02, .2]], 1, 1, .0015); void r; return level(o, .26, .15); },                                     // a ladle on a pan
  hiss: (r) => { const o = buf(.5); puff(o, r, 0, 1, .03, .08, 3600, 5600, .7); return level(o, .2, .12); },
  scrub: (r) => { const o = buf(.13); for (let i = 0; i < 6; i++) puff(o, r, i * .013, .5 + .1 * i, .002, .005, 2500 + 220 * i, 2200, 1.6); return level(o, .24, .03); },                                       // a washboard
  drip: (r) => { const o = buf(.2); bubble(o, 0, 620, 1, 1.1, 1.3); void r; return level(o, .36, .05); },
  crash: (r) => { const o = buf(1.3); puff(o, r, 0, .7, .003, .2, 4400, 2700, .5); ring(o, 0, [[587, .25, .12], [1244, .2, .12]], .6, 1, .004); return level(o, .32, .3); },
  /** the odd one out: a drum with an opening */
  parp: (r) => { const o = reed(r, .3, 92, { nose: [520, 1180], width: .36, flap: 1, scoop: -.3, vib: 0 }); for (let i = 0; i < o.length; i++) o[i] *= Math.pow(1 - i / o.length, .7); return level(o, .5, .06); },
};
export const KIT = {
  ...Object.fromEntries(Object.entries(HITS).map(([n, f]) => ['k-' + n, [f, 1, 1]])),
  ...Object.fromEntries(Object.entries(ZONES).map(([n, z]) => ['k-' + n, [(r, s) => MAKE[n](r, z[s]), 1, z.length]])),
};
export const HELD = new Set(['lead', 'horn', 'chop', 'bass', 'rude', 'toot', 'sub']);
export function pick(inst, m) { const z = ZONES[inst]; if (!z) return ['k-' + inst, 0, m ? Math.pow(2, m / 12) : 1]; let b = 0; for (let i = 1; i < z.length; i++) if (Math.abs(z[i] - m) < Math.abs(z[b] - m)) b = i; return ['k-' + inst, b, Math.pow(2, (m - z[b]) / 12)]; }
