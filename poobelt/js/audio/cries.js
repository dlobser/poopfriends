// How each battle cry is sung, and by whom. The words and their timing against the moves are in js/core/cries.js.
// Every animal starts on the note of the tune's own chord that lies nearest its natural voice, and goes up and down the tune's scale from there: whoever shouts is in key, and two who shout together make a chord.
import { CAST } from '../core/catalog.js';
import { SR, TAU, drive, finish, sweep } from './dsp.js';
import { sing } from './sing.js';
import { throatOf } from './voice.js';

const HOME = 146.832;                 // D: the key the tune is written in (score.js)
const SCALE = [0, 3, 5, 7, 10];       // the five notes that fit over every chord of it
/* low: about where the voice starts (Hz); leap: how many notes of the scale the big syllable jumps (five: an octave). Small throats start high already and leap less, or the vowels would be lost over the top of the mouth.
   k: size of the mouth (big number, small animal); the rest is explained at sing(). */
const WHO = {
  rabbit: { low: 262, leap: 3, k: 1.24, breath: 0.10, nose: 0, open: 0.6, tilt: 4200, vib: [7.5, 0.016], crack: 1.5 },                 // squeaks into every note
  wombat: { low: 147, leap: 5, k: 0.98, breath: 0.12, nose: 0, open: 0.5, tilt: 3600, vib: [5, 0.012], growl: 1 },
  cow: { low: 110, leap: 5, k: 0.90, breath: 0.08, nose: 0.15, open: 0.5, tilt: 3800, vib: [4, 0.022] },                                // through the nose, slow wobble
  bird: { low: 349, leap: 2, k: 1.28, breath: 0.08, nose: 0, open: 0.62, tilt: 4000, vib: [6, 0.01], trill: [23, 0.55] },              // rolls what it holds
  hippo: { low: 87, leap: 5, k: 0.84, breath: 0.16, nose: 0, open: 0.45, tilt: 3800, vib: [4.5, 0.012] },
  penguin: { low: 208, leap: 3, k: 1.14, breath: 0.08, nose: 0.1, open: 0.5, tilt: 4000, vib: [6, 0.012], two: 0.5, trill: [11, 0.35] },   // two voices at once, as real ones have
  goose: { low: 175, leap: 4, k: 1.04, breath: 0.06, nose: 0.28, open: 0.36, tilt: 5200, vib: [5.5, 0.01], crack: 0.62 },              // starts in the wrong register and honks up into it
  elephant: { low: 73, leap: 5, k: 0.80, breath: 0.12, nose: 0.1, open: 0.42, tilt: 4600, vib: [5, 0.014], blare: 1 },
};
/** the note `deg` steps up the scale from where this animal starts, in Hz. key: how many half tones the tune has moved up */
export function pitchFor(who, key = 0) {
  const w = WHO[CAST[who].id]; let best = 0, near = 99; for (let o = -2; o <= 2; o++) for (const i of [0, 1, 3]) { const d = Math.abs(12 * Math.log2(HOME * 2 ** ((SCALE[i] + key + 12 * o) / 12) / w.low)); if (d < near) { near = d; best = o * 5 + i; } }
  return (deg) => { const i = best + (deg === 'L' ? w.leap : deg), o = Math.floor(i / 5); return HOME * 2 ** ((SCALE[i - o * 5] + key + 12 * o) / 12); };
}
/* The parts of each word as the mouth does them: [phone, seconds, note or [from, to], loudness]. L is the leap. A P or a B at the start of a part goes off at once: the lips were shut before it. */
const PARTS = {
  blast: (n) => [[['h', 0.12, n(-1)], ['aa', 1.45, [n(-1), n(0)], 0.9]], [['p', 0, n(0)], ['oo', 0.26, [n('L'), n('L')], 1.05], ['p', 0.06, n(3)], ['eh', 0.12, [n(3), n(2)]], ['n', 0.2, [n(1), n(0)], 0.9]]],
  brown: (n) => [[['b', 0.02, n(-1)], ['r', 0.09, n(-1)], ['aa', 0.2, [n(-1), n(0)]], ['ow', 0.14, n(0)], ['oo', 0.95, [n(0), n(1)]]], [['n', 0.07, n(1)], ['aa', 2.0, [n('L'), n('L')], 1.05]], [['m', 0.07, n('L')], ['ee', 0.34, [n('L'), n(0)]]]],
  bomb: (n) => [[['k', 0, n('L')], ['aa', 0.75, [n('L'), n(1)], 0.95]], [['b', 0.012, n(0)], ['uh', 0.12, n(0), 1.1], ['m', 0.09, n(0)], ['b', 0.045, n(1)], ['aa', 0.26, [n(2), n(0)], 0.95]]],
  gey: (n) => [[['p', 0, n(0)], ['ee', 0.6, n(0), 0.95]], [['y', 0.05, n(1)], ['yu', 0.16, [n(1), n('L')], 1.05], ['yu', 0.30, n('L')]]],
  spin: (n) => [[['h', 0.045, n(0)], ['oo', 0.3, n(0)]], [['l', 0.05, n(1)], ['lu', 0.17, n('L'), 1.05], ['l', 0.05, n(2)], ['aa', 0.26, [n(2), n(1)]]]],
  hat: (n) => [[['h', 0.05, n(0)], ['ae', 0.19, n(0)], ['p', 0.05, n(0), 0.5]], [['p', 0, n(2)], ['ee', 0.27, n(2)]], [['p', 0, n('L')], ['oo', 0.44, [n('L'), n('L')], 1.05]]],
};
const LOUD = 0.2, STALE = 0.12;

/** One part of one word -> { x, marks, notes }. tired 0 or 1: a move done again and again comes out wheezy, quieter and flat. */
export function singPart(r, id, part, who, key = 0, tired = 0) {
  const c = WHO[CAST[who].id], V = { ...c, rasp: throatOf(who).rasp * 0.6 }, n = pitchFor(who, key), list = PARTS[id](n)[part], { x, marks } = sing(r, list, V, tired);
  if (c.growl) for (let i = 0; i < x.length; i++) x[i] *= 1 - 0.3 * (0.5 + 0.5 * Math.sin(TAU * 31 * i / SR)); if (c.blare) drive(scale(x, 0.9), 1.7);
  finish(x, tired ? STALE : LOUD, 0.85, 0.05); if (tired) sweep(x, 'lp', 3200, 0.7);
  return { x, marks, notes: list };
}
function scale(x, to) { let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); for (let i = 0; i < x.length; i++) x[i] *= to / m; return x; }
export const cry = (r, id, part, who, key, tired) => [singPart(r, id, part, who, key, tired).x];
