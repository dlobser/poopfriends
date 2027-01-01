// Made-up sounds for the tests: a loud band, a singer, a room. Everything from a seeded dice, so runs repeat.
import { Svf, TAU, rngFrom, smooth, sweep } from '../js/audio/dsp.js';
export const SR = 48000;
const rms = (x, on = null) => { let e = 0, n = 0; for (let i = 0; i < x.length; i++) if (!on || on(i / SR)) { e += x[i] * x[i]; n++; } return Math.sqrt(e / Math.max(1, n)); };
/** drums, bass, chords and a lead in the range of a voice, `bpm`; a quieter part in the middle */
export function band(secs, { bpm = 120, seed = 1 } = {}) {
  const r = rngFrom(seed), x = new Float32Array(secs * SR), b = 60 / bpm, chords = [[262, 330, 392], [220, 262, 330], [175, 262, 349], [196, 247, 392]];
  const tone = (t0, d, f, a, partials) => { const n = Math.min(d * SR, x.length - t0 * SR); for (let i = 0; i < n; i++) { const t = i / SR; let y = 0; for (let k = 1; k <= partials; k++) y += Math.sin(TAU * f * k * t) / k; x[Math.round(t0 * SR) + i] += a * y * smooth(t / .008) * Math.exp(-t / d * 1.5) * smooth((d - t) / .02); } };
  const hiss = (t0, d, f, a) => { const q = new Svf(f, .8); for (let i = 0; i < d * 5 * SR; i++) { const j = Math.round(t0 * SR) + i; if (j >= x.length) break; q.run(r() * 2 - 1); x[j] += a * q.bp * Math.exp(-i / SR / d); } };
  for (let k = 0; k * b < secs - .5; k++) { const t = k * b, soft = t > secs * .4 && t < secs * .55 ? .35 : 1, c = chords[(k >> 2) % 4]; if (k % 2 === 0) tone(t, .18, 62, .9 * soft, 2); else { hiss(t, .06, 1800, .9 * soft); tone(t, .1, 190, .4 * soft, 1); } hiss(t, .012, 7000, .3 * soft); hiss(t + b / 2, .012, 7000, .3 * soft); tone(t, b * .9, c[0] / 4, .5 * soft, 4); for (const f of c) tone(t, b * .8, f, .16 * soft, 6); tone(t, b * .5, c[k % 3] * 2, .2 * soft, 5); if (r() < .6) tone(t + b / 2, b * .45, c[(k + 1) % 3] * 2, .2 * soft, 5); }
  const g = .16 / rms(x); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * g); return x;
}
/** somebody singing in phrases: syllables of 0.15 to 0.9 s with real gaps. Returns { x, notes: [[from, to]], phrases: [[from, to]] } */
export function singer(secs, phrases, { f0 = 220, seed = 5 } = {}) {
  const r = rngFrom(seed), x = new Float32Array(secs * SR), notes = [], V = [[740, 1150, 2450], [530, 1800, 2480], [300, 2250, 2950], [500, 860, 2400], [330, 850, 2240]];
  for (const [a, b] of phrases) for (let t = a; t < b - .15;) { const d = Math.min(b - t, r() < .25 ? .9 : .18 + r() * .25), f = f0 * Math.pow(2, [0, 2, 4, 5, 7, 9][Math.floor(r() * 6)] / 12), v = V[Math.floor(r() * 5)], F = v.map((h, i) => new Svf(h, [6, 9, 9][i])); let ph = 0; const loud = .6 + .4 * r(); for (let i = 0; i < d * SR; i++) { const s = i / SR; ph += f * (1 + .012 * Math.sin(TAU * 5.5 * s)) / SR; ph -= Math.floor(ph); const g = (ph < .6 ? Math.sin(Math.PI * ph / .6) ** 2 : 0) - .3 + (r() - .5) * .06; for (const q of F) q.run(g); x[Math.round((t + s) * SR)] += loud * (F[0].bp + F[1].bp * .7 + F[2].bp * .45) * smooth(s / .025) * smooth((d - s) / .04); } notes.push([t, t + d]); t += d + .07 + r() * .05; }
  const g = .16 / rms(x, (t) => notes.some(([a, b]) => t >= a && t < b)); for (let i = 0; i < x.length; i++) x[i] *= g; return { x, notes, phrases };
}
/** the loudspeakers in the same room: late by `ms`, thin in the bass, with an echo of `rt` seconds (to -60 dB) */
export function room(x, { ms = 60, rt = .4, seed = 9 } = {}) {
  const r = rngFrom(seed), o = new Float32Array(x.length), d = Math.round(ms / 1000 * SR); for (let i = d; i < o.length; i++) o[i] = x[i - d]; sweep(o, 'hp', 140, .7); const y = o.slice();
  for (let k = 0; k < 60; k++) { const t = .004 + r() * rt * .9, j = Math.round(t * SR), a = .34 * Math.pow(10, -3 * t / rt) * (r() < .5 ? -1 : 1); for (let i = j; i < o.length; i++) y[i] += a * o[i - j]; } return y;
}
export { rms };
