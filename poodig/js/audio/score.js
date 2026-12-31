// The tunes, as notes. Ours, written for this game. Pure: score() says what is played on one step of the play tune, slow() on one step of a quiet one; band.js plays them.
// Everything is written in C and moved to the cake's own key (KEYS). Sixteen steps a bar, sections of eight bars.
//   "Second Helping" (play): a walking tune for an adventure. Each cake begins at the top of the next section, in another key and with another instrument in front.
//     fill 0: bass, a small guitar that rolls, the tune.  1: a shaker, bells on the tune.  2: the bass walks, a second voice below.  3: horns answer.  (creatures beaten)
//     last (one creature left): quicker, a drum on every beat, the bass runs.
//   "Smells Like Home" (title): slow, a music box and somebody who whistles.      "Crumbs" (the end): eight kind bars.
export const BPM = 126, LAST = 146;
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (n) => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); if (!m) throw new Error('no such note: ' + n); return STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); };
/** "note:beats .." -> [notes by step, steps in all] */
export function parse(line) { const at = new Map(); let t = 0; for (const w of line.trim().split(/\s+/)) { const [n, d] = w.split(':'), len = +d * 4; if (!(len > 0) || len % 1) throw new Error('no length: ' + w); if (n !== 'r') at.set(t, [midi(n), len]); t += len; } return [at, t]; }
/** chord: [bass, its fifth, three notes from the bottom up, minor?] */
const CH = { C: [36, 43, [60, 64, 67]], G: [43, 38, [59, 62, 67]], G7: [43, 38, [59, 65, 67]], F: [41, 36, [60, 65, 69]], Am: [45, 40, [60, 64, 69], 1], Em: [40, 47, [59, 64, 67], 1], Dm: [38, 45, [62, 65, 69], 1], E: [40, 47, [59, 64, 68]], D: [38, 45, [62, 66, 69]] };
const S = (tune, chords) => ({ tune: parse(tune), chords: chords.split(' ').map((c) => c.split('/')) });
export const SECTIONS = {
  A: S(`G4:.5 C5:.5 E5:1 D5:.5 C5:.5 G5:1  A5:.5 G5:.5 F5:.5 E5:.5 F5:1 A5:1  G5:.5 F5:.5 D5:.5 B4:.5 D5:1 G4:1  E5:.5 F5:.5 G5:2 r:1
        C6:1 B5:.5 A5:.5 E5:1 A5:1  A5:1 G5:.5 F5:.5 C5:1 F5:1  F5:.5 E5:.5 D5:.5 F5:.5 E5:.5 D5:.5 B4:.5 D5:.5  C5:1 E5:.5 D5:.5 C5:1 r:1`, 'C F G C Am F Dm/G C'),
  B: S(`A5:1.5 B5:.5 C6:2  B5:1.5 A5:.5 G5:2  G5:1.5 A5:.5 B5:1 G5:1  A5:1 E5:1 C6:2
        D6:1.5 C6:.5 A5:1 F5:1  B5:1 G5:.5 A5:.5 B5:1 D6:1  C6:1.5 B5:.5 G5:1 E5:1  D5:.5 E5:.5 F5:.5 A5:.5 G5:2`, 'F G Em Am Dm G C G7'),
  C: S(`E5:.75 E5:.25 A5:1 B5:.5 C6:.5 A5:1  G#5:.75 G#5:.25 B5:1 E5:2  F5:.75 F5:.25 A5:1 C6:.5 B5:.5 A5:1  G5:1.5 F5:.5 E5:2
        D5:.5 E5:.5 F5:1 A5:1 F5:1  E5:1 C5:.5 D5:.5 E5:1 A5:1  F5:.5 G5:.5 A5:.5 B5:.5 C6:1 A5:1  B5:1 G5:.5 A5:.5 B5:.5 C6:.5 D6:1`, 'Am E F C Dm Am F G'),
  D: S(`C5:.5 E5:.5 G5:.5 E5:.5 C6:1 G5:1  r:1 B5:.5 A5:.5 G5:.5 F5:.5 D5:1  F5:.5 A5:.5 C6:.5 A5:.5 C6:1 A5:1  r:1 G5:.5 F5:.5 E5:.5 D5:.5 C5:1
        A4:.5 C5:.5 E5:.5 C5:.5 A5:1 E5:1  r:1 D5:.5 F#5:.5 A5:.5 C6:.5 A5:1  B5:.5 A5:.5 G5:.5 A5:.5 B5:.5 C6:.5 D6:1  F5:.5 E5:.5 D5:.5 F5:.5 G5:2`, 'C G F C Am D G G7'),
  T: S(`E5:1 G5:1 C6:1.5 B5:.5  B5:1 G5:1 E5:2  A5:1 C6:1 F5:1.5 G5:.5  G5:1.5 F5:.5 D5:2
        C5:1 E5:1 A5:1.5 B5:.5  C6:1 A5:1 F5:1 A5:1  A5:.5 G5:.5 F5:.5 E5:.5 D5:1 G5:1  C5:3 r:1`, 'C Em F G Am F Dm/G C'),
  U: S(`A5:1 F5:.5 G5:.5 A5:1 C6:1  G5:1 E5:.5 F5:.5 G5:2  B5:1 G5:.5 A5:.5 B5:1 D6:1  C6:1.5 B5:.5 A5:2
        A5:1 F5:.5 G5:.5 A5:1 C6:1  G5:1 C6:1 E5:2  F#5:1 A5:1 D5:1 C6:1  B5:1 A5:.5 F5:.5 G5:2`, 'F C G Am F C D G'),
  O: S(`A5:1.5 G5:.5 F5:1 C5:1  E5:1.5 D5:.5 C5:2  D5:1 F5:1 A5:1.5 F5:.5  G5:1 E5:1 C5:2
        A4:1 C5:1 F5:1.5 A5:.5  B5:1 A5:.5 G5:.5 D5:2  F5:1 E5:1 D5:1 B4:1  C5:3 r:1`, 'F C Dm C F G Dm/G C'),
};
/** the play tune: which section comes when; half tones up for each flavour of cake; who has the tune in it */
export const FORM = ['A', 'B', 'D', 'A', 'C', 'B', 'A', 'D', 'C', 'B'], KEYS = [0, 2, 4, -1, 5, -3, 3], WEAR = ['lead', 'pluck', 'horn', 'lead', 'pluck', 'horn', 'lead'];
const DRUMS = new Set(['kick', 'snare', 'tom', 'hat', 'shaker', 'block', 'crash']);
export const isDrum = (n) => DRUMS.has(n);

/** put(instrument, midi (or half tones for a drum), length in steps, loudness).  w: { fill 0..3, last, wear, light } */
export function score(put, sec, bar, s, w) {
  const X = SECTIONS[FORM[sec % FORM.length]], f = w.last ? 3 : w.fill, cs = X.chords[bar], [lo, fifth, notes, minor] = CH[cs.length > 1 && s >= 8 ? cs[1] : cs[0]], roll = bar === 7 && s >= 12, up = lo + 12 > 50 ? lo : lo + 12, hi = fifth < lo ? fifth + 12 : fifth;
  if (w.last ? s % 4 === 0 : s === 0 || s === 8) put('kick', 0, 3, s ? .7 : .9); if (roll && f) put('snare', 0, 1, .3 + .1 * (s - 12)); else if (s === 4 || s === 12 || (f > 1 && s === 15)) put('snare', 0, 2, s === 15 ? .25 : f ? .55 : .3);
  if (f && !w.light) put('shaker', 0, 1, s % 4 === 0 ? .7 : s % 2 ? .25 : .5); if (w.last && s % 2 === 0) put('hat', 0, 1, s % 4 ? .7 : .4); if (!bar && !s && f > 1) put('crash', 0, 8, .4);
  if (w.last) { if (s % 2 === 0) put('bass', s % 4 ? up : s === 8 ? hi : lo, 2, s % 4 ? .65 : .9); } else if (f > 1) { if (s % 4 === 0) put('bass', [lo, lo + (minor ? 3 : 4), hi, lo + 9 > 50 ? lo - 3 : lo + 9][s >> 2], 4, .85); } else if (s === 0) put('bass', lo, 7, .9); else if (s === 8) put('bass', fifth, 6, .75);
  if (s % 2 === 0) put('pluck', notes[[0, 1, 2, 1, 0, 1, 2, 1][s >> 1]] - (w.wear === 'pluck' ? 12 : 0) + (w.wear === 'pluck' && notes[0] < 60 ? 12 : 0), 3, s % 8 ? .36 : .46);
  if (s === 0 || (cs.length > 1 && s === 8)) for (const n of notes) put('chop', n, cs.length > 1 ? 7 : 14, f ? .42 : .3);
  const T = X.tune[0].get(bar * 16 + s); if (T) {
    const [m, len] = T; put(w.wear, w.wear === 'horn' ? m - 12 : m, len, w.wear === 'pluck' ? 1 : .85); if (w.wear !== 'pluck') put('pluck', m, len, .42); if (f && s % 4 === 0) put('bell', m + 12 > 96 ? m : m + 12, len, .42);
    if (f > 1) { const below = notes.flatMap((n) => [n, n + 12]).filter((n) => n < m - 2).sort((a, b) => a - b).pop(); if (below) put(w.wear === 'horn' ? 'lead' : 'horn', below, len, .34); }
  } else if (f > 2 && (s === 8 || s === 12) && ![...X.tune[0].keys()].some((k) => k > bar * 16 + s - 4 && k <= bar * 16 + s + 3)) for (const n of notes) put('horn', n, 2, .4);
}
/** the quiet ones: name -> [beats a minute, sections in turn, who has the tune in each] */
export const QUIET = { title: [100, ['T', 'U', 'T', 'A', 'B'], ['bell', 'lead', 'pluck', 'lead', 'horn']], over: [88, ['O', 'T'], ['lead', 'bell']], best: [116, ['A', 'B'], ['pluck', 'lead']] };
export function slow(put, name, sec, bar, s) {
  const [, list, who] = QUIET[name], X = SECTIONS[list[sec % list.length]], w = who[sec % who.length], cs = X.chords[bar], [lo, fifth, notes] = CH[cs.length > 1 && s >= 8 ? cs[1] : cs[0]], T = X.tune[0].get(bar * 16 + s);
  if (s === 0) put('bass', lo, 7, .7); if (s === 8) put('bass', fifth, 7, .58); if (s % 2 === 0) put('pluck', notes[[0, 1, 2, 1, 0, 1, 2, 1][s >> 1]] - 12 + (notes[0] < 60 ? 12 : 0), 4, s % 8 ? .34 : .44); if (s === 0 && sec % 2) for (const n of notes) put('chop', n, 14, .26); if (name !== 'over' && (s === 4 || s === 12)) put('shaker', 0, 1, .5);
  if (T) { const [m, len] = T; put(w, w === 'horn' ? m - 12 : m, len, w === 'bell' ? 1 : .8); if (w === 'bell') put('pluck', m, len, .6); else if (s % 8 === 0) put('bell', m, len, .3); }
}
/** Short ones: [seconds, instrument, midi (or half tones for a drum), seconds, loudness] */
const chord = (t, len, v, ...ms) => ms.map((m) => [t, 'horn', m, len, v]), run = (inst, len, v, ...l) => l.map(([t, m, d]) => [t, inst, m, d || len, v]);
export const STINGS = {
  /** the cake is put down: 0.9 seconds, up to the first beat */
  serve: [...run('pluck', .14, .75, [.12, 67], [.3, 69], [.48, 71], [.66, 74]), ...run('bell', .2, .4, [.3, 81], [.66, 86]), [.12, 'bass', 43, .3, .7], [.5, 'bass', 43, .3, .7], [.6, 'snare', 0, .1, .25], [.7, 'snare', 0, .1, .35], [.8, 'snare', 0, .1, .45]],
  /** the cake is finished: 2.2 seconds */
  cleared: [...run('lead', .18, .85, [.05, 72], [.21, 76], [.37, 79], [.53, 84, .4], [.95, 81, .18], [1.13, 83, .18], [1.31, 84, .9]), ...run('pluck', .3, .8, [.05, 72], [.21, 76], [.37, 79], [.53, 84], [.95, 81], [1.13, 83], [1.31, 84]), ...chord(.53, .36, .5, 60, 64, 67), ...chord(.95, .3, .48, 60, 65, 69), ...chord(1.31, .85, .55, 60, 64, 67, 72), ...run('bass', .34, .85, [.05, 36], [.53, 40], [.95, 41], [1.13, 43], [1.31, 36, .8]), ...[.05, .53, .95, 1.31].map((t) => [t, 'kick', 0, .3, .8]), ...[.79, 1.13].map((t) => [t, 'snare', 0, .2, .5]), [1.31, 'crash', 0, 1, .55], ...run('bell', .5, .55, [1.31, 88], [1.42, 91], [1.53, 96])],
  /** two or more under one sweet */
  many: [...chord(.1, .12, .5, 64, 67, 72), ...chord(.26, .6, .55, 65, 69, 74, 77), ...run('bell', .3, .5, [.26, 84], [.36, 89], [.46, 93])],
  last: [...run('horn', .1, .5, [.02, 67], [.16, 68], [.3, 67], [.44, 71, .22]), [.02, 'tom', 0, .3, .5], [.3, 'tom', 3, .3, .6]],
  over: [...run('horn', .3, .5, [.05, 72, .28], [.4, 71, .28], [.75, 69, .28], [1.1, 65, .28], [1.45, 67, .9]), ...run('chop', .3, .5, [.05, 64], [.4, 62], [.75, 60], [1.1, 60], [1.45, 59, .8]), ...run('bass', .3, .8, [.05, 45], [.4, 43], [.75, 41], [1.1, 38], [1.45, 43, .8]), [1.45, 'kick', 0, .3, .6]],
  best: [...run('horn', .16, .65, [.05, 67], [.2, 67], [.35, 67], [.5, 72, .4], [.95, 69, .18], [1.15, 71, .18], [1.35, 72, .2], [1.57, 76, 1.1]), ...run('pluck', .3, .8, [.05, 79], [.2, 79], [.35, 79], [.5, 84], [.95, 81], [1.15, 83], [1.35, 84], [1.57, 88]), ...chord(1.57, 1, .45, 60, 64, 67), ...run('bass', .35, .9, [.05, 43], [.5, 48], [.95, 41], [1.15, 43], [1.57, 36, 1]), ...[.05, .5, .95, 1.57].map((t) => [t, 'kick', 0, .3, .9]), ...[.74, 1.15, 1.35, 1.46].map((t) => [t, 'snare', 0, .2, .6]), [1.57, 'crash', 0, 1, .8], ...run('bell', .5, .6, [1.57, 88], [1.68, 91], [1.79, 96])],
};
