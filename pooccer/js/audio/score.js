// The match tune, as notes: "Second Lap". Ours, written for this game: F major, 140 beats a minute, sixteen steps a bar. Pure: score() says what is played on one step;
// band.js plays it. 3 seconds of counting in are exactly seven beats of it.
//   Sections of eight bars; a goal ends the one that is on, and the next kick-off starts the next. Ten of them before the form comes round (2 minutes 17 s of play),
//   and then another instrument has the tune, so 5 minutes hear nothing twice in the same clothes.
//   heat 0 (the ball is worth 1 or 2): bass on one and three, squeeze box between, the tune.  1 (3 or 4): the bass walks, a shaker, bells on top of the tune
//   2 (5 or 6): horns answer, the bass runs, a second voice under the tune.  rush (the last 30 seconds, and next goal wins): faster, two half tones up, a beat on every beat
/** when the points of a goal are counted out, seconds after it (index.js); the numbers on the board follow the same times (js/ui/hud.js) */
export const TALLY = { from: .5, every: .16 };
export const BPM = 140, RUSH = 152, CALM = 104;
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (n) => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); if (!m) throw new Error('no such note: ' + n); return STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (+m[3] + 1); };
/** "note:beats .." -> [notes by step, steps in all] */
export function parse(line) { const at = new Map(); let t = 0; for (const w of line.trim().split(/\s+/)) { const [n, d] = w.split(':'), len = +d * 4; if (!(len > 0) || len % 1) throw new Error('no length: ' + w); if (n !== 'r') at.set(t, [midi(n), len]); t += len; } return [at, t]; }
/** chord: [bass, its fifth, the three notes of the squeeze box] */
const CH = { F: [41, 36, [60, 65, 69]], CE: [40, 43, [60, 64, 67]], C: [36, 43, [60, 64, 67]], C7: [36, 43, [58, 64, 67]], Dm: [38, 45, [62, 65, 69]], Bb: [34, 41, [62, 65, 70]], Bbm: [34, 41, [61, 65, 70]], Gm: [43, 38, [58, 62, 67]], Am: [45, 40, [60, 64, 69]] };
const S = (tune, chords) => ({ tune: parse(tune), chords: chords.split(' ').map((c) => c.split('/')) });
export const SECTIONS = {
  A: S(`C5:.5 F5:.5 A5:.75 G5:.25 F5:1 C5:1  D5:.5 E5:.5 G5:.75 F5:.25 E5:1 C5:1  D5:.5 F5:.5 A5:.75 A5:.25 C6:1 A5:1  Bb5:.5 A5:.5 G5:.5 F5:.5 D5:2
        C5:.5 F5:.5 A5:.75 G5:.25 F5:1 A5:1  G5:.5 A5:.5 Bb5:.75 A5:.25 G5:1 E5:1  D5:.5 F5:.5 Bb5:.5 A5:.5 G5:.5 F5:.5 E5:.5 G5:.5  F5:1.5 C5:.5 F5:1 r:1`, 'F CE Dm Bb F C Bb/C F'),
  B: S(`D5:1 Bb5:1.5 A5:.5 F5:1  E5:1 G5:1.5 F5:.5 E5:1  C5:1 A5:1.5 G5:.5 E5:1  F5:.5 E5:.5 D5:.5 E5:.5 F5:1 A5:1
        Bb5:1 D6:1 Bb5:.5 A5:.5 G5:1  C6:.5 Bb5:.5 A5:.5 G5:.5 E5:1 G5:1  F5:.5 G5:.5 A5:.5 C6:.5 A5:2  Bb5:.5 A5:.5 G5:.5 E5:.5 G5:2`, 'Bb C Am Dm Gm C F C7'),
  C: S(`A5:2 F5:1 E5:1  E5:1.5 D5:.5 C5:2  D5:1 F5:1 Bb5:2  A5:3 G5:.5 F5:.5  G5:1.5 A5:.5 Bb5:1 D6:1  Db6:1.5 Bb5:.5 F5:2  A5:1 C6:1 A5:1 F5:1  G5:1 E5:1 G5:2`, 'Dm Am Bb F Gm Bbm F C7'),
  D: S(`F5:.5 F5:.25 F5:.25 A5:.5 F5:.5 C6:.5 A5:.5 F5:1  r:2 C6:.5 A5:.5 F5:.5 D5:.5  Bb5:.5 Bb5:.25 Bb5:.25 D6:.5 Bb5:.5 F5:.5 D5:.5 Bb4:1  r:2 C5:.5 D5:.5 F5:1
        G5:.5 G5:.25 G5:.25 Bb5:.5 G5:.5 E5:.5 G5:.5 C5:1  r:2 D5:.5 F5:.5 G5:.5 Bb5:.5  A5:.5 F5:.5 C5:.5 F5:.5 A5:.5 C6:.5 A5:1  G5:.5 A5:.5 Bb5:.5 B5:.5 C6:2`, 'F F Bb F C Bb F C7'),
};
export const FORM = ['A', 'B', 'A', 'C', 'D', 'B', 'A', 'C', 'B', 'D'], WEAR = ['pluck', 'lead', 'horn'];
const RIFF = { D: [[4, 'horn', 57, 2], [10, 'horn', 60, 2]] };

/** put(instrument, midi (or half tones for a drum), length in steps, loudness).  w: { heat 0..2, rush, light } */
export function score(put, sec, bar, s, w) {
  const name = FORM[sec % FORM.length], X = SECTIONS[name], pass = Math.floor(sec / FORM.length), wear = WEAR[(sec + pass) % 3], h = w.heat, cs = X.chords[bar], [lo, fifth, notes] = CH[cs.length > 1 && s >= 8 ? cs[1] : cs[0]], fill = bar === 7 && s >= 12, half = name === 'C' && !w.rush && !h;
  // drums
  if (w.rush) { if (s % 4 === 0) put('kick', 0, 3, .95); } else if (s === 0 || s === 8 || (h && s === 10) || (bar % 2 && s === 14 && !fill)) put('kick', 0, 3, s % 8 ? .6 : .95);
  if (!fill && (half ? s === 8 : s === 4 || s === 12)) put('snare', 0, 2, .8); if (fill) put(s & 1 ? 'tom' : 'snare', s & 1 ? 5 - (s - 12) : 0, 1, .5 + .08 * (s - 12)); if (s % 4 === 2 || (h && s % 2 === 0)) put('hat', 0, 1, s % 4 === 2 ? .8 : .4);
  if ((h || w.rush) && !w.light) put('shaker', 0, 1, s % 4 === 0 ? .8 : s % 2 ? .35 : .55); if (bar === 0 && s === 0 && sec) put('crash', 0, 8, h > 1 ? .8 : .5); if (name === 'D' && (s === 3 || s === 6 || s === 11)) put('block', s === 6 ? 5 : 0, 1, .6);
  // bass
  const up = lo + 12 > 50 ? lo : lo + 12;
  if (h > 1 || w.rush) { if (s % 2 === 0) put('bass', s % 4 === 2 ? up : s === 8 ? (fifth < lo ? fifth + 12 : fifth) : lo, 2, s % 4 ? .7 : .95); } else if (h) { if (s % 4 === 0) put('bass', [lo, lo + (notes.some((n) => (n - lo) % 12 === 3) ? 3 : 4), fifth < lo ? fifth + 12 : fifth, lo + 9 > 50 ? lo - 3 : lo + 9][s >> 2], 4, .9); if (s === 14) put('bass', fifth, 2, .6); } else if (s === 0) put('bass', lo, 5, .95); else if (s === 8) put('bass', fifth, 5, .85); else if (s === 14 && bar % 2) put('bass', lo, 2, .6);
  // the squeeze box, between the beats
  if (s % 8 === 4 || (s % 4 === 2 && (h || w.rush)) || (half && s === 0)) for (const n of notes) put('chop', n, half && s === 0 ? 6 : 2, s % 8 === 4 ? .7 : .45);
  // the tune
  const T = X.tune[0].get(bar * 16 + s); if (T) { put(wear, wear === 'horn' ? T[0] - 12 : T[0], T[1], wear === 'pluck' ? 1 : .8); if (wear !== 'pluck') put('pluck', T[0], T[1], .45); if (h && s % 2 === 0) put('bell', T[0] + 12 > 97 ? T[0] : T[0] + 12, T[1], .5); if (h > 1 || w.rush) { const below = notes.map((n) => n + (n + 12 < T[0] ? 12 : 0)).filter((n) => n < T[0] - 2).pop(); if (below) put('horn', below, T[1], .4); } }
  // horns that answer
  if (h > 1 && (s === 6 || s === 14)) for (const n of notes.slice(1)) put('horn', n, s === 14 ? 2 : 1, .5); for (const [at, inst, n, len] of RIFF[name] || []) if (at === s && bar % 2) put(inst, n, len, .55);
}
/** behind the title: the same tune, slow, on a small guitar, then whistled; 24 bars */
const SLOW = ['A', 'C', 'B'];
export const SLOWBARS = SLOW.length * 8;
export function calm(put, bar, s) {
  const X = SECTIONS[SLOW[(bar >> 3) % SLOW.length]], b = bar & 7, cs = X.chords[b], [lo, fifth, notes] = CH[cs.length > 1 && s >= 8 ? cs[1] : cs[0]], T = X.tune[0].get(b * 16 + s), who = (bar >> 3) % 3 === 1 ? 'lead' : 'pluck';
  if (s === 0) put('bass', lo, 6, .75); if (s === 8) put('bass', fifth, 6, .65); if (s === 4 || s === 12) put('snare', 0, 2, .22); if (s === 0) put('kick', 0, 3, .4); if (s % 4 === 2) put('shaker', 0, 1, .5); if (s === 4 || s === 12) notes.forEach((n, i) => put('pluck', n, 3, .32 - .04 * i)); if (T) { put(who, T[0] - (who === 'pluck' ? 0 : 12), T[1], who === 'pluck' ? .85 : .7); if (s % 8 === 0) put('bell', T[0], T[1], .3); }
}
/** Short ones: [seconds, instrument, midi (or half tones for a drum), seconds, loudness] */
const chord = (t, len, v, ...ms) => ms.map((m) => [t, 'horn', m, len, v]), run = (inst, len, v, ...l) => l.map(([t, m, d]) => [t, inst, m, d || len, v]);
export const STINGS = {
  /** three seconds of counting in: a chord on every count, a roll that grows, and three notes up to the whistle */
  kick: [...chord(0, .3, .55, 60, 65, 69), [0, 'bass', 41, .5, .9], [0, 'kick', 0, .3, .9], ...chord(1, .3, .55, 62, 65, 70), [1, 'bass', 34, .5, .9], [1, 'kick', 0, .3, .9], ...chord(2, .3, .6, 64, 67, 70), [2, 'bass', 36, .5, .9], [2, 'kick', 0, .3, .9], ...Array.from({ length: 14 }, (_, i) => [1.5 + i * .107, 'snare', 0, .1, .12 + i * .035]), ...run('pluck', .15, .8, [2.357, 72], [2.571, 74], [2.786, 76])],
  /** after a goal: 1.8 seconds */
  again: [...chord(0, .2, .5, 60, 64, 70), [0, 'bass', 36, .4, .9], [0, 'kick', 0, .3, .8], ...Array.from({ length: 8 }, (_, i) => [.943 + i * .107, 'snare', 0, .1, .15 + i * .05]), ...run('pluck', .15, .8, [1.157, 72], [1.371, 74], [1.586, 76])],
  /** a goal, and somebody is pleased. More of it for a bigger ball: goal1, goal2, goal3 */
  goal1: [...chord(.05, .14, .6, 60, 65, 69), ...chord(.264, .14, .55, 62, 65, 70), ...chord(.479, .7, .65, 65, 69, 72), [.05, 'bass', 41, .2, .9], [.264, 'bass', 34, .2, .9], [.479, 'bass', 41, .7, .95], [.05, 'kick', 0, .3, .9], [.479, 'kick', 0, .3, 1], [.479, 'crash', 0, 1, .7]],
  goal2: [...chord(.05, .14, .6, 60, 65, 69), ...chord(.264, .14, .55, 62, 65, 70), ...chord(.479, .3, .6, 64, 67, 72), ...chord(.907, .9, .65, 65, 69, 72, 77), [.05, 'bass', 41, .2, .9], [.264, 'bass', 34, .2, .9], [.479, 'bass', 36, .4, .9], [.907, 'bass', 41, .8, .95], ...[.05, .479, .907].map((t) => [t, 'kick', 0, .3, .95]), [.693, 'snare', 0, .2, .6], [.8, 'snare', 0, .2, .7], [.907, 'crash', 0, 1, .8], ...run('bell', .4, .6, [.907, 89], [1.014, 93], [1.121, 96])],
  goal3: [...chord(.05, .14, .62, 60, 65, 69), ...chord(.264, .14, .58, 62, 65, 70), ...chord(.479, .14, .62, 64, 67, 72), ...chord(.693, .14, .62, 65, 70, 74), ...chord(.907, 1.1, .7, 65, 69, 72, 77), [.05, 'bass', 41, .2, .9], [.264, 'bass', 34, .2, .9], [.479, 'bass', 36, .2, .9], [.693, 'bass', 34, .2, .9], [.907, 'bass', 41, 1, .95], ...[.05, .264, .479, .693, .907].map((t) => [t, 'kick', 0, .3, .95]), ...[.586, .693, .8].map((t) => [t, 'snare', 0, .2, .7]), [.907, 'crash', 0, 1, 1], ...run('bell', .4, .7, [.907, 84], [1.014, 89], [1.121, 93], [1.229, 96]), ...run('lead', .3, .7, [.907, 84, .2], [1.121, 81, .2], [1.336, 84, .7])],
  /** a goal, and it was against you: the same chords fall down the stairs */
  ouch: [...chord(.05, .22, .5, 57, 60, 65), ...chord(.336, .22, .48, 56, 60, 65), ...chord(.621, .8, .5, 55, 58, 64), [.05, 'bass', 41, .25, .85], [.336, 'bass', 39, .25, .85], [.621, 'bass', 36, .8, .85], [.621, 'kick', 0, .3, .8], [1.2, 'tom', -5, .3, .6]],
  golden: [[0, 'bass', 36, .8, .9], ...chord(0, .6, .5, 58, 64, 67), [0, 'crash', 0, 1, .6]],
  won: [...run('horn', .18, .65, [.05, 72], [.18, 72], [.31, 72], [.48, 77, .4], [.91, 76, .18], [1.12, 79, .3], [1.44, 77, .2], [1.66, 81, 1.1]), ...run('pluck', .3, .8, [.05, 72], [.18, 72], [.31, 72], [.48, 77], [.91, 76], [1.12, 79], [1.44, 77], [1.66, 81]), ...chord(1.66, 1.1, .45, 65, 69, 72), ...run('bass', .35, .9, [.05, 41], [.48, 46], [.91, 48], [1.23, 36], [1.66, 41, 1]), ...[.05, .48, .91, 1.66].map((t) => [t, 'kick', 0, .3, .95]), ...[.7, 1.12, 1.44, 1.55].map((t) => [t, 'snare', 0, .2, .65]), [1.66, 'crash', 0, 1, .9], ...run('bell', .5, .6, [1.66, 89], [1.77, 93], [1.88, 96])],
  lost: [...run('horn', .3, .55, [.05, 65, .26], [.36, 64, .26], [.67, 62, .26], [.98, 61, .9]), ...run('chop', .3, .6, [.05, 57], [.36, 56], [.67, 55], [.98, 54, .5]), ...run('bass', .3, .85, [.05, 41], [.36, 40], [.67, 38], [.98, 37, .8]), ...run('pluck', .3, .7, [1.95, 65], [2.1, 69], [2.25, 72]), [2.25, 'bass', 41, .6, .8], [.98, 'kick', 0, .3, .7]],
  draw: [...chord(.05, .3, .5, 60, 65, 69), ...chord(.5, .3, .5, 58, 62, 67), ...chord(.95, .9, .5, 60, 65, 69), ...run('bass', .35, .85, [.05, 41], [.5, 36], [.95, 41, .8]), ...run('pluck', .3, .8, [.05, 77], [.5, 74], [.95, 77]), [.95, 'kick', 0, .3, .8]],
};
