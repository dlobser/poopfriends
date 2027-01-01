// The owner's own recordings (pooraoke/sounds/*.wav, copied from the Studio's, which came from pootoones/sounds/; samplesOf() is from pootoones/js/audio/recordings.js):
// 16 bit, mono, 48 kHz. Read as plain samples, so that the worker can cut, bend and mix them like anything else in sounds.js.
const DIR = new URL('../../sounds/', import.meta.url);
export const NAMES = ['tiny-1', 'tiny-2', 'fart-2', 'petite', 'fart-1', 'thunder-1', 'fart-4a', 'fart-4b', 'thunder-2', 'deep-wet-3', 'thunder-4', 'splatter', 'deep-wet-1', 'thunder-3', 'explosive-1', 'explosive-2'];
const clips = new Map();

export function samplesOf(ab) {
  const v = new DataView(ab), tag = (at) => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3)); if (ab.byteLength < 44 || tag(0) !== 'RIFF') throw new Error('not a WAV file');
  for (let at = 12; at + 8 <= ab.byteLength;) { const n = v.getUint32(at + 4, true); if (tag(at) === 'data') { const out = new Float32Array(Math.min(n, ab.byteLength - at - 8) >> 1); for (let i = 0; i < out.length; i++) out[i] = v.getInt16(at + 8 + 2 * i, true) / 32768; return out; } at += 8 + n + (n & 1); }
  throw new Error('no sound in it');
}
/** without the silence before and after it: from 3 ms before it is heard to where it has sunk 46 dB */
export function trim(x) {
  let top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); let a = 0, b = x.length - 1; while (a < b && Math.abs(x[a]) < top * .02) a++; while (b > a && Math.abs(x[b]) < top * .005) b--;
  return x.slice(Math.max(0, a - 144), Math.min(x.length, b + 480));
}
export const setClip = (name, ab) => { clips.set(name, trim(samplesOf(ab))); };
/** Float32Array, or null while it is not here */
export const clip = (name) => clips.get(name) || null;

let all = null;
/** fetch them all, once. Resolves when each has come or failed (then the sound that wanted it does without). */
export const loadRecordings = () => all ||= Promise.all(NAMES.map(async (n) => { try { const r = await fetch(new URL(n + '.wav', DIR)); if (!r.ok) throw new Error(r.status); setClip(n, await r.arrayBuffer()); } catch (e) { console.warn('sound:', n, String(e && e.message || e)); } }));
