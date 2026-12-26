// The sums behind the interface: slider tracks, the two angles of a sun, what a paint set shows. No DOM in here, so node can test it (dev/ui-test.mjs).
import { TT, fieldEmpty, keyTX, keyTY, writeTile } from '../core/field.js';
import { sunAngles, sunPlace } from '../core/doc.js';

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const round = (v, d = 4) => { const k = 10 ** d; return Math.round(v * k) / k; };

// ---- slider tracks: value <-> 0..TRACK. pow > 1 gives more room to small values ----
export const TRACK = 400;
export const toTrack = (v, a, b, pow = 1) => b > a ? TRACK * clamp((v - a) / (b - a), 0, 1) ** (1 / pow) : 0;
/** The same for a logarithmic track (a > 0): every part of it multiplies by the same factor. Values keep three digits. */
export const toLog = (v, a, b) => TRACK * clamp(Math.log(Math.max(v, a) / a) / Math.log(b / a), 0, 1);
export const fromLog = (t, a, b, step) => { if (t <= 0 || t >= TRACK) return t > 0 ? b : a; const v = a * (b / a) ** (t / TRACK), u = Math.max(step, 10 ** (Math.floor(Math.log10(v)) - 2)); return round(clamp(Math.round(v / u) * u, a, b), 6); };
export const fromTrack = (t, a, b, step, pow = 1) => round(clamp(Math.round((a + (b - a) * (t / TRACK) ** pow) / step) * step, Math.min(a, b), Math.max(a, b)), 6);

/** Where a sun goes when one of its angles changes ({ dir } or { elev }): the other angle and the distance stay.
 *  The distance is kept inside what a light's height (5000 either side of the canvas) can express, or the clamped height would change the elevation. */
export function turnSun(light, canvas, change) {
  const a = { ...sunAngles(light, canvas), ...change };
  return sunPlace(light, canvas, a.dir, a.elev, clamp(a.dist, 60, 5000));
}

// ---- colours: '#rrggbb' <-> hue 0..360, saturation and value 0..1 ----
export function hexToHsv(c) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  const h = !d ? 0 : v === r ? (g - b) / d : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: v ? d / v : 0, v };
}
export function hsvToHex({ h, s, v }) { const f = n => { const k = (n + h / 60) % 6; return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255; }; return hex([f(5), f(3), f(1)]); }
/** What was typed or pasted as '#rrggbb', or null: 3 or 6 digits, with or without #. */
export function parseHex(s) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(s).trim()); if (!m) return null;
  return '#' + (m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]).toLowerCase();
}

// ---- what a paint set shows ----
const shown = new WeakMap(), hex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
/** The average colour of baked paint, from a sample of its texels: [r, g, b] in 0..255, or null. */
function bakedColor(f) {
  const tiles = [...f.tiles.values()], every = Math.max(1, tiles.length >> 4);
  for (const step of [37, 1]) {                                    // so little paint that the sample missed it: look at every texel
    let r = 0, g = 0, b = 0, a = 0;
    for (let k = 0; k < tiles.length; k += step === 1 ? 1 : every) { const c = tiles[k].c; for (let o = 0; o < TT * 4; o += step * 4) { r += c[o]; g += c[o + 1]; b += c[o + 2]; a += c[o + 3]; } }
    if (a > 0) return [r / a * 255, g / a * 255, b / a * 255];
  }
  return null;
}
/** The average colour of a paint set as '#rrggbb' (its live blobs, else its baked paint), or null when it holds no paint. */
export function paintColor(s) {
  if (!s) return null;
  let c = shown.get(s); if (c && c.v === s.version && c.n === s.n) return c.hex;
  let rgb = null;
  if (s.n) { let r = 0, g = 0, b = 0, k = 0; for (let i = 0, d = Math.max(1, s.n >> 10); i < s.n; i += d) { r += s.cr[i]; g += s.cg[i]; b += s.cb[i]; k++; } rgb = [r / k, g / k, b / k]; }
  else if (!fieldEmpty(s.baked)) rgb = bakedColor(s.baked);
  c = { v: s.version, n: s.n, hex: rgb && hex(rgb) }; shown.set(s, c); return c.hex;
}
/** Give all paint of a set one colour (bytes), baked paint included. The caller makes it undoable and bumps the version. */
export function recolourPaint(s, r, g, b) {
  s.cr.fill(r, 0, s.n); s.cg.fill(g, 0, s.n); s.cb.fill(b, 0, s.n);
  if (fieldEmpty(s.baked)) return;
  for (const key of [...s.baked.tiles.keys()]) {
    const c = writeTile(s.baked, keyTX(key), keyTY(key)).c;
    for (let o = 0; o < TT * 4; o += 4) { const a = c[o + 3]; if (a > 0) { c[o] = r / 255 * a; c[o + 1] = g / 255 * a; c[o + 2] = b / 255 * a; } }   // colour is stored multiplied by cover
  }
}
