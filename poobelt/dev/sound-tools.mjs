// For the sound checks (dev/sound-test.mjs): a word put together as the game does it, WAV files, and measuring pitch and resonances. No browser.
import { CAST } from '../js/core/catalog.js'; import { TIMES } from './sound-times.js';
import { CRIES } from '../js/core/cries.js';
import { singPart } from '../js/audio/cries.js';
import { SR, rngFrom } from '../js/audio/dsp.js';
export { SR, TIMES };
/** the whole word -> { x, marks: [[phone, from, to]], notes, part }. The end of one part is faded as js/audio/director.js fades it. */
export function word(id, who, { key = 0, tired = 0, seed = 7 } = {}) {
  const at = TIMES[id], parts = CRIES[id].on.map((_, i) => singPart(rngFrom(seed + i), id, i, who, key, tired)), end = at.at(-1) + parts.at(-1).x.length / SR, x = new Float32Array(Math.ceil(end * SR) + 200), marks = [];
  parts.forEach((p, i) => { const o = Math.round(at[i] * SR), stop = at[i + 1] === undefined ? 1e9 : Math.round((at[i + 1] - at[i] - (CRIES[id].gap || 0)) * SR), f = 0.03 * SR; for (let k = 0; k < p.x.length && k < stop + f; k++) x[o + k] += p.x[k] * (k > stop ? 1 - (k - stop) / f : 1); for (const [n, a, b] of p.marks) if (at[i] + a < (at[i + 1] ?? 99) - (CRIES[id].gap || 0)) marks.push([n, at[i] + a, Math.min(at[i] + b, at[i + 1] === undefined ? 99 : at[i + 1] - (CRIES[id].gap || 0)), i]); });
  return { x, marks, at };
}
export function wav(chs, sr = SR) { const n = chs[0].length, c = chs.length, b = Buffer.alloc(44 + n * c * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * c * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(c, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * c * 2, 28); b.writeUInt16LE(c * 2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * c * 2, 40); for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, chs[k][i])) * 32767), 44 + (i * c + k) * 2); return b; }
export const db = (v) => (v > 1e-9 ? (20 * Math.log10(v)).toFixed(1) : '-inf');
export function levels(chs) { let m = 0, e = 0, n = 0, full = 0; for (const c of chs) for (const v of c) { const a = Math.abs(v); if (a > m) m = a; if (a >= 0.999) full++; e += v * v; n++; } return { peak: m, rms: Math.sqrt(e / n), full }; }
/** pitch at `t`, by laying the wave over itself (40 ms). 0: no clear pitch */
export function pitchAt(x, t, lo = 55, hi = 700) {
  const n = Math.round(Math.max(0.03, 2.5 / lo) * SR), a = Math.max(0, Math.round(t * SR - n / 2)), L = Math.ceil(SR / lo), c = new Float64Array(L + 2); let e0 = 0; for (let i = 0; i < n; i++) e0 += (x[a + i] || 0) ** 2; if (e0 / n < 1e-5) return 0;
  let best = 0; for (let l = Math.floor(SR / hi); l <= L; l++) { let s = 0, e = 0; for (let i = 0; i < n; i++) { const q = x[a + i + l] || 0; s += (x[a + i] || 0) * q; e += q * q; } c[l] = s / Math.sqrt(e0 * e + 1e-12); if (c[l] > best) best = c[l]; }
  if (best < 0.5) return 0; for (let l = Math.floor(SR / hi) + 1; l < L; l++) if (c[l] > best * 0.92 && c[l] >= c[l - 1] && c[l] >= c[l + 1]) { const d = (c[l - 1] - c[l + 1]) / (2 * (c[l - 1] - 2 * c[l] + c[l + 1]) || 1); return SR / (l + d); } return 0;
}
/** the first three resonances between t0 and t1: linear prediction on the sound brought down to about 10.7 kHz */
export function formants(x, t0, t1, order = 12) {
  const D = 3, sr = SR / D, a = Math.round(t0 * SR), n = Math.floor((t1 - t0) * SR / D), y = new Float64Array(n), taps = 31, h = Array.from({ length: taps }, (_, i) => { const k = i - 15, s = k ? Math.sin(Math.PI * k * 0.3) / (Math.PI * k) : 0.3; return s * (0.54 + 0.46 * Math.cos(Math.PI * k / 15)); });
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < taps; k++) s += h[k] * (x[a + i * D + k - 15] || 0); y[i] = s; } for (let i = n - 1; i > 0; i--) y[i] -= 0.95 * y[i - 1]; for (let i = 0; i < n; i++) y[i] *= 0.54 - 0.46 * Math.cos(2 * Math.PI * i / (n - 1));
  const R = Array.from({ length: order + 1 }, (_, l) => { let s = 0; for (let i = l; i < n; i++) s += y[i] * y[i - l]; return s; }); R[0] *= 1.0001; let A = [1], E = R[0]; for (let i = 1; i <= order; i++) { let k = 0; for (let j = 0; j < i; j++) k -= A[j] * R[i - j]; k /= E; const B = [...A, 0]; for (let j = 1; j <= i; j++) B[j] = (A[j] || 0) + k * (A[i - j] || 0); A = B; E *= 1 - k * k; }
  const S = []; for (let f = 150; f < 4200; f += 10) { let re = 0, im = 0; for (let k = 0; k <= order; k++) { re += A[k] * Math.cos(2 * Math.PI * f * k / sr); im -= A[k] * Math.sin(2 * Math.PI * f * k / sr); } S.push([f, 1 / (re * re + im * im)]); }
  return S.filter((q, i) => i && i < S.length - 1 && q[1] > S[i - 1][1] && q[1] > S[i + 1][1]).map((q) => q[0]).slice(0, 4);
}
/** loudness of the hiss above 3 kHz against all of it: high in an H or a P, low in a vowel */
export function airy(x, t0, t1) { let lp = 0, lp2 = 0, a = 0, b = 0; const k = 1 - Math.exp(-2 * Math.PI * 3000 / SR); for (let i = Math.round(t0 * SR); i < t1 * SR; i++) { const v = x[i] || 0; lp += (v - lp) * k; lp2 += (lp - lp2) * k; a += (v - lp2) ** 2; b += v * v; } return Math.sqrt(a / (b + 1e-12)); }
export const whoIs = (id) => CAST.findIndex((c) => c.id === id);
