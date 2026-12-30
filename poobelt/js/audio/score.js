// The tune, as numbers: "Loose Stools". Ours, written for this game. D minor (dorian: the B is natural), 144 beats a minute, sixteen steps a bar. Pure: score() says what is played on one step, band.js plays it.
//
// A round is about 36 bars. The form runs through nine different four-bar sections before it comes round again, so a round hardly hears the same thing twice; what the fighters do changes what is on top:
//   heat 0..2 (nobody, somebody past 30, somebody past 60 covered): chopped guitar and hands on skins come in, then horns, open hats and a fill every second bar
//   the last ten seconds: up two half tones, a beat on every beat, a bass that climbs a step a bar, the hook over and over
//   nobody ahead at the bell (sudden): a heartbeat, a wooden clock and one low horn
//   a Code Brown: horns trill and the snare rolls while it winds up; while it runs, everything hits on every beat
export const BPM = 144, CALM = 100;
const FORM = ['A', 'B', 'A2', 'C', 'B2', 'D', 'B', 'C', 'B2'], STARTS = [0, 1, 4];
/* chords, a bar each: [root above D, kind of chop] */
const CHORDS = { A: [[0, 'm'], [0, 'm'], [5, '7'], [0, 'm']], A2: [[0, 'm'], [0, 'm'], [5, '7'], [7, '7']], B: [[0, 'm'], [3, 'M'], [5, '7'], [0, 'm']], B2: [[0, 'm'], [3, 'M'], [5, '7'], [0, 'm']], C: [[5, 'm'], [5, 'm'], [8, 'M'], [7, '7']], D: [[0, 'm'], [0, 'm'], [0, 'm'], [7, '7']] };
/* tunes: per bar a list of [step, note above D5 (0), length in steps] */
const HOOK = [[[0, -5, 2], [2, 0, 4], [6, 0, 2], [8, 3, 3], [11, 2, 2], [13, 0, 3]], [[0, -2, 3], [3, -5, 3], [6, -2, 2], [8, 0, 6]], [[0, -5, 2], [2, 0, 4], [6, 0, 2], [8, 5, 3], [11, 3, 2], [13, 0, 3]], [[0, 3, 2], [2, 2, 2], [4, 0, 2], [6, -2, 2], [8, 0, 6]]];
const TURN = [[0, 7, 4], [4, 5, 2], [6, 3, 2], [8, 2, 2], [10, -2, 2], [12, 0, 4]];      // how the hook ends the second time: from the top
const LICK = [[], [[6, 0, 2], [8, 3, 2], [10, 5, 1], [11, 6, 1], [12, 7, 3]], [], [[4, 10, 2], [6, 7, 2], [8, 5, 2], [10, 3, 2], [12, 0, 3]]];
const CALL = [[[0, 8, 4], [6, 5, 2], [8, 10, 6]], [[0, 3, 2], [2, 5, 2], [4, 8, 4]], [[0, 12, 4], [6, 8, 2], [8, 15, 6]], [[0, 14, 4], [4, 12, 2], [6, 9, 4], [10, 11, 2], [12, 7, 4]]];
const SOLO = [[[0, 0, 3], [3, 0, 2], [6, 12, 1], [7, 10, 1], [8, 7, 2], [10, 5, 1], [11, 6, 1], [12, 7, 3]], [[0, 10, 2], [2, 7, 1], [3, 5, 2], [6, 3, 2], [8, 0, 4], [14, 3, 1], [15, 4, 1]], [[0, 5, 3], [3, 3, 2], [6, 0, 2], [8, -2, 3], [11, 0, 5]], [[0, 7, 2], [2, 7, 2], [4, 8, 2], [6, 9, 2], [8, 10, 2], [10, 11, 2], [12, 12, 4]]];
const RIFF = [[0, 0, 3], [3, 0, 2], [6, 12, 1], [7, 0, 1], [8, 10, 2], [10, 7, 2], [12, 3, 2], [14, 5, 1], [15, 6, 1]], WALK = [[0, 0, 2], [2, 0, 2], [4, 7, 2], [6, 12, 2], [8, 10, 2], [10, 7, 2], [12, 5, 2], [14, 3, 2]];
const D5 = 74, D3 = 50, D2 = 38;
const line = (put, inst, list, s, base, vel) => { for (const [at, n, len] of list) if (at === s) put(inst, base + n, len, vel); };

/** What sounds on step `s` (0..15) of bar `bar`? put(instrument, midi note or 0, length in steps, loudness).
 *  w: { mode: 'fight'|'rush'|'sudden'|'calm', heat 0..2, code: 0 | 1 winding up | 2 running, round, first (the bar 'rush' or 'sudden' began in) } */
export function score(put, bar, s, w) {
  if (w.mode === 'calm') return calm(put, bar, s);
  if (w.mode === 'sudden') { if (s === 0 || s === 3) put('kick', 0, 4, s ? 0.55 : 0.8); if (s % 2 === 0) put('block', s % 8 === 0 ? 62 : 57, 1, s % 4 ? 0.3 : 0.55); if (s === 0) put('bass', D2 + (bar % 2), 12, 0.8); if (s === 8) put('horn', D3 + 3 + (bar % 2), 6, 0.3 + 0.1 * w.heat); if (s % 4 === 2) put('hat', 0, 1, 0.5); code(put, s, w); return; }
  if (w.mode === 'rush') return rush(put, bar - w.first, s, w);
  const at = (STARTS[(w.round - 1) % 3] + (bar >> 2)) % FORM.length, S = FORM[at], b = bar & 3, [root, kind] = CHORDS[S][b], h = w.heat, last = b === 3 || (h > 1 && b === 1), fill = last && s >= (h > 1 ? 10 : 12);
  // drums
  if (S !== 'D') { if (s === 0 || s === 6 || s === 10 || (b === 1 && s === 15)) put('kick', 0, 3, s === 0 ? 1 : 0.8); if (!fill && (s === 4 || s === 12)) put('snare', 0, 2, 0.85); if (!fill && (s === 7 || s === 9) && b % 2) put('snare', 0, 1, 0.22); } else { if (s % 4 === 0) put('kick', 0, 3, 0.8); if (s === 3 || s === 6 || s === 11 || s === 14) put('tom', s > 8 ? 58 : 65, 2, 0.6); if (b === 3 && s >= 8) put('snare', 0, 1, 0.3 + (s - 8) * 0.07); }
  if (fill && S !== 'D') { const k = s - (h > 1 ? 10 : 12); if (k % 2 === 0 || b === 3) put(k < 2 ? 'snare' : 'tom', k < 2 ? 0 : 68 - k * 2, 1, 0.75); }
  if (s % 2 === 0) put('hat', 0, 1, s % 4 === 2 ? 0.75 : 0.42); else if (h > 0) put('hat', 0, 1, 0.22); if (h > 1 && s % 8 === 6) put('open', 0, 2, 0.7); if (b === 0 && s === 0 && (bar >> 2) % 2 === 0) put('open', 0, 4, 0.9);
  // bass
  if (S === 'D') line(put, 'bass', SOLO[b], s, D2, 0.95); else line(put, 'bass', S[0] === 'C' ? WALK : RIFF, s, D2 + (root > 6 ? root - 12 : root), 0.9);
  // the tune
  if (S === 'A' || S === 'A2') { line(put, 'pluck', LICK[b], s, D5 - 12 + (S === 'A2' ? 12 : 0), 0.7); if (b === 0 && s === 0) put('gong', 0, 16, 0.3); }
  if (S[0] === 'B') { const T = S === 'B2' && b === 3 ? TURN : HOOK[b]; line(put, 'pluck', T, s, D5, 0.9); line(put, 'horn', T, s, D5 - 12, S === 'B2' || h > 1 ? 0.62 : 0.34); if (S === 'B2') line(put, 'toot', T, s, D5 - 24, 0.5); }
  if (S === 'C') { line(put, 'horn', CALL[b], s, D5 - 12, 0.72); if (h > 0) line(put, 'pluck', CALL[b], s, D5, 0.4); }
  // on top, as it gets dirtier
  if (h > 0 || S === 'A2' || S === 'D') { if (s === 2 || s === 5 || s === 10 || s === 13) put('wah' + kind, 62 + (root > 5 ? root - 12 : root), 2, s === 5 || s === 13 ? 0.5 : 0.7); else if (s % 2) put('chk', 0, 1, 0.45); }
  if (h > 0) { if (s === 3 || s === 6 || s === 11) put('conga', 62, 2, 0.5); if (s === 7 || s === 14 || s === 15) put('conga', 57, 2, 0.55); }
  if (h > 1 && S[0] !== 'B') { if (s === 0 || s === 3) for (const n of [0, 7]) put('horn', D3 + 12 + root - (root > 5 ? 12 : 0) + n, s ? 3 : 2, 0.4); }
  code(put, s, w);
}
/** the last ten seconds. Six bars, if nobody holds his breath */
function rush(put, bar, s, w) {
  const b = bar & 3, root = [0, 3, 5, 7][b]; if (s % 4 === 0) { put('kick', 0, 3, 1); put('snare', 0, 2, 0.62); } if (s % 2 === 0) put(s % 4 === 2 ? 'open' : 'hat', 0, 1, 0.6); else put('hat', 0, 1, 0.3); if (s >= 12 && b % 2) put('tom', 70 - (s - 12) * 3, 1, 0.8);
  if (s % 2 === 0) put('bass', D2 + root - (root > 5 ? 12 : 0) + (s % 4 === 2 ? 12 : 0), 2, 0.95); line(put, 'pluck', HOOK[(bar & 1) * 2], s, D5, 0.95); line(put, 'horn', HOOK[(bar & 1) * 2], s, D5 - 12, 0.6); if (bar & 2) line(put, 'toot', HOOK[(bar & 1) * 2], s, D5 - 24, 0.45);
  if (s === 2 || s === 6 || s === 10 || s === 14) put(root === 0 ? 'wahm' : root === 3 ? 'wahM' : 'wah7', 62 + (root > 5 ? root - 12 : root), 2, 0.6); if (s === 3 || s === 7 || s === 11 || s === 15) put('conga', 60, 1, 0.5); if (s === 0) put('block', 66, 1, 0.7); code(put, s, w);
}
function code(put, s, w) { if (w.code === 1) { put('snare', 0, 1, 0.16 + 0.05 * Math.min(8, w.since)); if (s % 2 === 0) put('horn', D3 + 12 + (s % 4 ? 1 : 0), 2, 0.34 + 0.02 * Math.min(10, w.since)); } else if (w.code === 2) { if (s % 4 === 0) { put('kick', 0, 3, 1); put('open', 0, 3, 1); put('horn', D3 + (s % 8 ? 3 : 0), 4, 0.6); } if (s % 4 === 2) put('tom', 60, 2, 0.8); } }
/** behind the menus: the same tune, slow, on a wire, over a shuffle */
function calm(put, bar, s) {
  const b = bar & 3, B = (bar >> 2) % 3, [root, kind] = CHORDS.B[b]; if (s === 0 || s === 10) put('kick', 0, 3, 0.5); if (s === 8) put('block', 58, 2, 0.4); if (s % 4 === 2) put('hat', 0, 1, 0.4); if (s === 6 || s === 14) put('conga', s === 6 ? 62 : 57, 2, 0.4);
  if (s === 0 || s === 6 || s === 8) put('bass', D2 + (root > 6 ? root - 12 : root) + (s === 6 ? 7 : 0), 4, 0.7); if (s === 4 || s === 12) put('wah' + kind, 62 + root, 2, 0.3); if (B !== 1) line(put, B ? 'toot' : 'pluck', HOOK[b], s, B ? D5 - 24 : D5 - 12, B ? 0.42 : 0.62);
}
/** fourteen steps before a round: hands, then sticks, then everybody in */
export function countIn(put, s, round) { if (s === 0) put('gong', 0, 24, 0.8); if (s < 6 ? s % 2 === 0 : s < 10 || s % 2 === 0) put(s < 8 ? 'tom' : 'snare', s < 8 ? 58 + s : 0, 1, 0.45 + s * 0.035); if (s === 10) put('horn', D5 - 17, 2, 0.6); if (s === 12) put('horn', D5 - 14 + Math.min(2, round), 2, 0.75); }

/** Short ones. Each is [[seconds, instrument, note or 0, length in seconds, loudness], ...] */
export const STINGS = {
  /** somebody hit the floor */
  down: [[0, 'horn', 57, 0.09, 0.7], [0.104, 'horn', 50, 0.3, 0.85], [0, 'tom', 62, 0.2, 0.8], [0.104, 'tom', 55, 0.3, 0.9]],
  /** a round is over: covered, on the clock, or dead even */
  covered: [[0, 'gong', 0, 2.6, 0.9], [0, 'kick', 0, 0.3, 1], ...[50, 62, 65, 69].map((m) => [0, 'horn', m, 0.18, 0.6]), ...[60, 64, 67].map((m) => [0.31, 'horn', m, 0.1, 0.55]), ...[50, 62, 66, 69, 74].map((m) => [0.47, 'horn', m, 0.7, 0.62]), [0.47, 'kick', 0, 0.3, 1], [0.47, 'snare', 0, 0.2, 0.9], [0.47, 'bass', 38, 0.7, 0.9], [0.8, 'toot', 50, 0.4, 0.8]],
  time: [[0, 'bell', 81, 0.6, 0.8], [0.16, 'bell', 81, 0.6, 0.8], [0.32, 'bell', 81, 0.9, 0.8], ...[62, 65, 69].map((m) => [0.5, 'horn', m, 0.14, 0.55]), ...[62, 66, 69].map((m) => [0.71, 'horn', m, 0.6, 0.6]), [0.71, 'bass', 38, 0.6, 0.9], [0.71, 'kick', 0, 0.3, 1]],
  even: [[0, 'horn', 62, 0.28, 0.6], [0.3, 'horn', 61, 0.28, 0.6], [0.6, 'horn', 60, 0.28, 0.6], [0.9, 'horn', 59, 0.7, 0.65], [1.5, 'toot', 43, 0.45, 0.8]],
  /** the winner of it all: the hook, home, and in the major at last */
  win: [[0, 'gong', 0, 2.6, 0.6], ...[[0, 69, 0.2], [0.21, 74, 0.4], [0.62, 74, 0.2], [0.83, 78, 0.3], [1.15, 76, 0.2], [1.36, 74, 0.28], [1.67, 79, 0.4], [2.08, 78, 0.18], [2.29, 76, 0.18], [2.5, 74, 1.0]].flatMap(([t, m, d]) => [[t, 'horn', m, d, 0.62], [t, 'pluck', m, d, 0.7]]), ...[[0, 38], [0.42, 45], [0.83, 43], [1.25, 47], [1.67, 45], [2.08, 45], [2.5, 38]].map(([t, m]) => [t, 'bass', m, 0.36, 0.85]), ...[0, 0.83, 1.67, 2.5].map((t) => [t, 'kick', 0, 0.3, 0.9]), ...[0.42, 1.25, 2.08, 2.19, 2.29, 2.4].map((t) => [t, 'snare', 0, 0.2, 0.7]), ...[62, 66, 69].map((m) => [2.5, 'horn', m, 1.0, 0.45]), [3.3, 'toot', 50, 0.4, 0.8]],
};
/** a poop power has come back: two notes up, one player's lower than the other's */
export const LOADED = [[[0, 'bell', 74, 0.5, 0.7], [0.104, 'bell', 81, 0.8, 0.85]], [[0, 'bell', 81, 0.5, 0.7], [0.104, 'bell', 86, 0.8, 0.8]]];
