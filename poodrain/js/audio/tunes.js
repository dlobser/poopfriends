// The game's own music, written here as notes and rendered by dsp.js into one seamless loop (or, a sting, into one piece) by the worker: no files, no
// timers, no other engine. Made for this game: major keys with their fourths and leading notes, an oom-pah with drainpipes for the off-beats.
//   A part is a line of "note:beats" ("F#5:.5", r = a rest); chords are "name:beats" with a bass note.
import { SR, TAU, clamp, drop, puff, rngFrom, smooth, soften } from './dsp.js';

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const hz = (n) => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); if (!m) throw new Error('no such note: ' + n); return 440 * Math.pow(2, (STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1) - 69) / 12); };
/** chord: [bass note, the note the bass goes to, the three notes of the pipes] */
const CHORD = { G: ['G2', 'D2', 'B3 D4 G4'], C: ['C3', 'G2', 'C4 E4 G4'], D: ['D3', 'A2', 'A3 D4 F#4'], D7: ['D3', 'A2', 'C4 D4 F#4'], Em: ['E2', 'B2', 'B3 E4 G4'], Bm: ['B2', 'F#2', 'B3 D4 F#4'], Am: ['A2', 'E2', 'A3 C4 E4'], A7: ['A2', 'C#3', 'G3 C#4 E4'],
  F: ['F2', 'C3', 'A3 C4 F4'], Fm: ['F2', 'C3', 'Ab3 C4 F4'], E7: ['E2', 'B2', 'G#3 D4 E4'], Dm: ['D3', 'A2', 'A3 D4 F4'], G7: ['G2', 'B2', 'B3 D4 F4'], C7: ['C3', 'Bb2', 'Bb3 E4 G4'], GB: ['B2', 'D3', 'B3 D4 G4'] };
const A = 'D5:1 B4:.5 D5:.5 G5:1 D5:1  E5:1 C5:.5 E5:.5 G5:1.5 F#5:.5  A5:1 F#5:.5 D5:.5 E5:1 F#5:1  G5:1 D5:1 B4:1 r:1  D5:1 B4:.5 D5:.5 G5:1 B5:1  A5:.5 G5:.5 E5:1 C5:1.5 E5:.5  D5:.5 E5:.5 F#5:.5 A5:.5 C5:1 A4:1';
export const SCORES = {
  /** the race, two in a bar, 32 bars: a tune, the same again, a minor middle for the low reed, and a climb back up */
  race: { bpm: 132, beats: 128, swing: 0, off: [1, 3], bassOn: [0, 2],
    tune: `${A}  B4:.5 A4:.5 G4:2 r:1  ${A}  G4:1 B4:1 G4:1 r:1  r:64`,
    reed: 'r:64  E5:1.5 F#5:.5 G5:1 E5:1  D5:1 B4:1 F#4:1 B4:1  C5:1.5 D5:.5 E5:1 C5:1  B4:2 D5:1 r:1  A4:.5 B4:.5 C5:1 E5:1 A5:1  G5:1 F#5:.5 E5:.5 B4:1 r:1  C#5:1 E5:1 A5:1 G5:1  F#5:1.5 E5:.5 D5:1 r:1  r:32',
    both: 'r:96  G5:1 E5:1 C5:.5 D5:.5 E5:1  D5:1 B4:1 G4:.5 A4:.5 B4:1  E5:.5 F#5:.5 G5:1 A5:1 G5:1  F#5:1 D5:1 A4:1 r:1  G5:1 E5:1 C6:1 B5:.5 A5:.5  B5:1 G5:1 D5:1 G5:1  A5:1 E5:.5 C5:.5 F#5:1 E5:.5 D5:.5  D5:.5 C5:.5 A4:.5 F#4:.5 A4:1 r:1',
    chords: 'G:4 C:4 D:4 G:4 G:4 C:4 D7:4 G:4  G:4 C:4 D:4 G:4 G:4 C:4 D7:4 G:4  Em:4 Bm:4 C:4 G:4 Am:4 Em:4 A7:4 D:4  C:4 G:4 C:4 D:4 C:4 G:4 Am:2 D:2 D7:4' },
  /** the title: a slow waltz for drips and pipes, 16 bars */
  title: { bpm: 104, beats: 48, off: [1, 2], bassOn: [0], bar: 3, soft: 1,
    tune: 'G4:1 C5:1 E5:1  D5:2 B4:1  C5:1 E5:1 A5:1  G5:3  A5:1 G5:1 F5:1  E5:2 C5:1  D5:1 F5:1 A4:1  B4:2 r:1  G4:1 C5:1 E5:1  D5:2 G#4:1  C5:1 E5:1 A5:1  G5:2 E5:1  F5:1 A5:1 C6:1  Ab5:2 F5:1  G5:1 D5:1 B4:1  C5:2 r:1',
    reed: 'r:24  E4:3  E4:3  E4:3  E4:2 Bb4:1  A4:3  Ab4:3  D4:2 F4:1  E4:2 r:1',
    chords: 'C:3 GB:3 Am:3 Em:3 F:3 C:3 Dm:3 G7:3 C:3 E7:3 Am:3 C7:3 F:3 Fm:3 G7:3 C:3' },
  won: { bpm: 144, beats: 9, once: true, off: [], bassOn: [0, 2], both: 'D5:.5 D5:.5 D5:.5 G5:1.5 F#5:.5 A5:1 G5:.5 B5:3', reed: 'B4:.5 B4:.5 B4:.5 D5:1.5 C5:.5 F#5:1 D5:.5 G5:3', chords: 'G:3 D7:2 G:4' },
  lost: { bpm: 112, beats: 8, once: true, off: [], bassOn: [0], reed: 'G4:.75 F#4:.75 F4:.75 E4:1 r:.25 D#4:.5 E4:.5 D#4:3', tune: 'r:3.5 B4:.5 G4:.5 F#4:.5 r:3', chords: 'Em:3.5 Am:1 Bm:3.5' },
};
export const TUNES = Object.keys(SCORES);
/** [[start beat, length, what], ...] and its whole length */
export function parse(line) { let t = 0; const out = []; for (const w of (line || '').trim().split(/\s+/).filter(Boolean)) { const [n, d] = w.split(':'), len = +d; if (!(len > 0)) throw new Error('no length: ' + w); if (n !== 'r') out.push([t, len, n]); t += len; } out.total = t; return out; }

/** -> [L, R], at an even loudness; no sample-to-sample step over dsp.STEP, and none over the seam of a loop */
export function renderTune(name) {
  const S = SCORES[name], k = 60 / S.bpm, n = Math.round(S.beats * k * SR), tail = Math.round((S.once ? 1.4 : 2) * SR), L = new Float32Array(n + tail), R = new Float32Array(n + tail), r = rngFrom(11), soft = S.soft ? .8 : 1;
  /** harmonics [how many times the pitch, how loud], an envelope, a place */
  const voice = (t, f, len, amp, H, { att = .006, dec = 0, rel = .06, vib = 0, pan = 0 }) => {
    const i0 = Math.round(t * SR), m = Math.min(L.length - i0, Math.round((len + rel) * SR)), gl = amp * Math.cos((pan + 1) * Math.PI / 4) * 1.41, gr = amp * Math.sin((pan + 1) * Math.PI / 4) * 1.41; let ph = 0;
    for (let i = 0; i < m; i++) {
      const s = i / SR, e = smooth(s / att) * (dec ? Math.exp(-s / dec) : 1) * (1 - smooth((s - len) / rel)); ph += f * (1 + (vib ? vib * smooth((s - .15) / .2) * Math.sin(TAU * 5.4 * s) : 0)) / SR; let y = 0;
      for (let h = 0; h < H.length; h++) y += H[h][1] * Math.sin(TAU * H[h][0] * ph); y *= e; L[i0 + i] += y * gl; R[i0 + i] += y * gr;
    }
  };
  const drip = (t, f, len, a, pan) => { voice(t, f, Math.min(.7, len * k + .25), a, [[1, 1], [2, .16]], { att: .004, dec: .2, pan }); voice(t, f * 3.95, .12, a * .16, [[1, 1]], { att: .003, dec: .035, pan }); };
  const reed = (t, f, len, a, pan) => voice(t, f, Math.max(.06, len * k - .05), a, [[1, 1], [2, .1], [3, .3], [5, .1]], { att: .03, rel: .07, vib: .004, pan });
  const pipe = (t, f, a, pan) => { voice(t, f, .22, a, [[1, 1], [2, .3], [3, .16]], { att: .004, dec: .075, pan }); };
  const bass = (t, f, len, a) => voice(t, f, len, a, [[1, 1], [2, .5], [3, .22]], { att: .012, dec: .32, rel: .08 });
  for (const [t, d, x] of parse(S.tune)) drip(t * k, hz(x), d, .3 * soft, -.12);
  for (const [t, d, x] of parse(S.reed)) reed(t * k, hz(x) * (name === 'race' ? .5 : 1), d, name === 'race' ? .22 : .1, .22);
  for (const [t, d, x] of parse(S.both)) { drip(t * k, hz(x), d, .26, -.15); reed(t * k, hz(x) * .5, d, .12, .2); }
  const bar = S.bar || 4;
  for (const [t, d, c] of parse(S.chords)) {
    const [lo, hi, notes] = CHORD[c], P = notes.split(' ').map(hz);
    for (let b = 0; b < d; b++) {
      const at = (t + b) * k, pos = (t + b) % bar, i = S.bassOn.indexOf(S.once ? b : pos); if (i >= 0) bass(at, hz(i ? hi : lo), S.bar === 3 ? .6 : .36, .3 * soft); else if (b === 0) bass(at, hz(lo), .36, .28);
      if (S.off.includes(pos)) P.forEach((f, j) => pipe(at + j * .006, f, .085 * soft, -.35 + .35 * j));
      if (S.once && b === 0) P.forEach((f, j) => voice(at + j * .012, f, d * k * .9, .07, [[1, 1], [2, .3], [3, .12]], { att: .01, dec: .7, pan: -.4 + .4 * j }));
      if (name === 'race') { const h = at + k / 2; for (const [c2, g] of [[L, .6], [R, 1]]) puff(c2, r, h, .05 * g, .003, .02, 4200, 3200, .9); if (pos === 1 || pos === 3) for (const c2 of [L, R]) { drop(c2, at, 330, 240, .03, .02, .07, .003); } }
    }
  }
  if (!S.once) { for (const c of [L, R]) for (let i = 0; i < tail; i++) c[i] += c[n + i]; }
  const out = [L, R].map((c) => (S.once ? c : c.slice(0, n))); let e = 0, top = 0; for (const c of out) for (const v of c) { e += v * v; top = Math.max(top, Math.abs(v)); }
  const g = Math.min(.12 / Math.sqrt(e / out[0].length / 2), .72 / top); for (const c of out) { for (let i = 0; i < c.length; i++) c[i] *= g; soften(c); if (S.once) { const m = c.length, f = Math.round(.3 * SR); for (let i = m - f; i < m; i++) c[i] *= smooth((m - 1 - i) / f); } }
  return out;
}
