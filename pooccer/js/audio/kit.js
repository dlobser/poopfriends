// The band's instruments, one recording every few half tones; band.js plays them a little faster or slower for the notes between. All ours, all arithmetic.
//   KIT: entries of the larder, named 'k-<instrument>', a step for each recorded note. pick(instrument, midi) -> [name, step, rate]
import { SR, TAU, buf, drop, puff, ring, smooth, soften } from './dsp.js';
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
/** to a peak, both ends at nothing, no steep steps */
function level(o, peak, fade = .04) { let top = 1e-6; for (const v of o) top = Math.max(top, Math.abs(v)); const n = o.length, f = Math.round(fade * SR); for (let i = 0; i < n; i++) o[i] *= peak / top * smooth(i / 60) * smooth((n - 1 - i) / f); soften(o); o[0] = o[n - 1] = 0; return [o]; }
/** harmonics that may each come in late (brass) and die sooner (strings): H = [[times, loudness, seconds to 1/e, seconds to come in], ...] */
function tone(sec, f, H, { att = .006, vib = 0, late = .2, twin = 0 } = {}) {
  const o = buf(sec); for (const cents of twin ? [-twin, twin] : [0]) { const f1 = f * Math.pow(2, cents / 1200); let ph = 0; for (let i = 0; i < o.length; i++) { const t = i / SR; ph += f1 * (1 + (vib ? vib * smooth((t - late) / .25) * Math.sin(TAU * 5.3 * t) : 0)) / SR; let y = 0; for (const [k, a, d, w] of H) if (f1 * k < 15000) y += a * (d ? Math.exp(-t / d) : 1) * (w ? smooth(t / w) : 1) * Math.sin(TAU * k * ph + k); o[i] += y * smooth(t / att); } } return o;
}
const ZONES = { bass: [28, 32, 36, 40, 44, 48], pluck: [53, 57, 61, 65, 69, 73, 77, 81, 85, 89], chop: [53, 57, 61, 65, 69, 73, 77], lead: [60, 64, 68, 72, 76, 80, 84, 88], horn: [48, 52, 56, 60, 64, 68, 72, 76], bell: [72, 77, 82, 87, 92, 97] };
const MAKE = {
  bass: (m) => level(tone(.95, hz(m), [[1, 1, .7], [2, .62, .42], [3, .34, .25], [4, .14, .16], [5, .07, .1]], { att: .008 }), .5, .12),                       // a fat round tub of a bass
  pluck: (m) => level(tone(.8, hz(m), [[1, 1, .3], [2, .5, .19], [3, .34, .11], [4, .16, .07], [5.02, .1, .045], [7.03, .05, .03]], { att: .003 }), .5, .1),    // a small guitar
  chop: (m) => level(tone(.55, hz(m), [[1, 1], [2, .5, .5], [3, .34], [4, .18, .3], [5, .12]], { att: .012, twin: 6 }), .34, .06),                             // a squeeze box
  lead: (m) => level(tone(1.8, hz(m), [[1, 1], [2, .2], [3, .15], [4, .04], [5, .04]], { att: .024, vib: .006 }), .42, .08),                                  // somebody who whistles while he drives
  horn: (m) => level(tone(1.6, hz(m), [[1, .85], [2, .72, 0, .02], [3, .56, 0, .035], [4, .34, 0, .05], [5, .2, 0, .06], [6, .1, 0, .08]], { att: .016, vib: .003, late: .35, twin: 4 }), .4, .08),
  bell: (m) => { const o = buf(1), f = hz(m); ring(o, 0, [[f, .3, 1], [f * 2.76, .1, .2], [f * 5.4, .03, .08]], 1, 1, .003); return level(o, .42, .2); },
};
const HITS = {
  kick: (r) => { const o = buf(.3); drop(o, 0, 150, 48, .045, .07, 1, .002); puff(o, r, 0, .25, .0015, .005, 1500, 600, .8); return level(o, .62, .08); },
  snare: (r) => { const o = buf(.22); drop(o, 0, 235, 175, .03, .045, .7, .002); puff(o, r, 0, .75, .002, .042, 2300, 1700, .6); return level(o, .46, .06); },
  hat: (r) => { const o = buf(.08); puff(o, r, 0, 1, .002, .011, 6200, 5200, .8); return level(o, .2, .02); },
  shaker: (r) => { const o = buf(.12); puff(o, r, 0, 1, .022, .014, 4600, 5200, .9); return level(o, .18, .03); },
  tom: (r) => { const o = buf(.4); drop(o, 0, 200, 112, .06, .1, 1, .002); puff(o, r, 0, .2, .002, .01, 900, 400, .8); return level(o, .55, .1); },
  block: (r) => { const o = buf(.14); ring(o, 0, [[784, .03, 1], [1290, .018, .5]], 1, 1, .002); void r; return level(o, .34, .04); },
  crash: (r) => { const o = buf(1.3); puff(o, r, 0, .7, .003, .2, 4200, 2600, .5); ring(o, 0, [[523, .3, .2], [1047, .25, .15]], .6, 1, .004); return level(o, .32, .3); },
};
export const KIT = {
  ...Object.fromEntries(Object.entries(HITS).map(([n, f]) => ['k-' + n, [f, 1, 1]])),
  ...Object.fromEntries(Object.entries(ZONES).map(([n, z]) => ['k-' + n, [(r, s) => MAKE[n](z[s]), 1, z.length]])),
};
export const HELD = new Set(['lead', 'horn', 'chop', 'bass']);
export function pick(inst, m) { const z = ZONES[inst]; if (!z) return ['k-' + inst, 0, m ? Math.pow(2, m / 12) : 1]; let b = 0; for (let i = 1; i < z.length; i++) if (Math.abs(z[i] - m) < Math.abs(z[b] - m)) b = i; return ['k-' + inst, b, Math.pow(2, (m - z[b]) / 12)]; }
