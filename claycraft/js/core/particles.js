// Paint particles: one growable struct-of-arrays set per paint item, in the item's LOCAL space (see doc.toCanvas).
// Kept out of the JSON document so that undo and normalising stay cheap. See CONTRACT.md.
// set.baked is the item's baked paint (core/field.js) or null: blobs that were folded into sums and are no longer in the arrays.
import { newField, cloneField, stampBlob, chooseRes } from './field.js';

export const F32_FIELDS = ['x', 'y', 'r', 'vx', 'vy', 'life', 'seed', 'run'];
// x, y   position            r     radius of the blob
// vx, vy velocity (px/s)     life  seconds of dripping left; <= 0 means dry and still
// seed   0..1, fixed at birth run   distance travelled since it last left a trail mark
export const U8_FIELDS = ['cr', 'cg', 'cb', 'flag'];   // colour 0..255 (sRGB); flag bit 0 = trail mark, bit 1 = splash droplet

export function newPaintSet(cap = 2048) {
  const s = { n: 0, cap, version: 0, baked: null };
  for (const k of F32_FIELDS) s[k] = new Float32Array(cap);
  for (const k of U8_FIELDS) s[k] = new Uint8Array(cap);
  return s;
}
/** Makes room for `need` more particles. Returns the same object (its arrays may be replaced). */
export function growPaint(s, need = 1) {
  if (s.n + need <= s.cap) return s;
  let cap = s.cap; while (cap < s.n + need) cap *= 2;
  for (const k of F32_FIELDS) { const a = new Float32Array(cap); a.set(s[k].subarray(0, s.n)); s[k] = a; }
  for (const k of U8_FIELDS) { const a = new Uint8Array(cap); a.set(s[k].subarray(0, s.n)); s[k] = a; }
  s.cap = cap; return s;
}
export function clonePaint(s) {
  const o = { n: s.n, cap: Math.max(16, s.n), version: s.version, baked: cloneField(s.baked) };   // tiles are shared until one side writes
  for (const k of F32_FIELDS) { o[k] = new Float32Array(o.cap); o[k].set(s[k].subarray(0, s.n)); }
  for (const k of U8_FIELDS) { o[k] = new Uint8Array(o.cap); o[k].set(s[k].subarray(0, s.n)); }
  return o;
}
/** Remove particle i by moving the last one into its place. */
export function removeParticle(s, i) { const j = --s.n; if (i !== j) { for (const k of F32_FIELDS) s[k][i] = s[k][j]; for (const k of U8_FIELDS) s[k][i] = s[k][j]; } }
/** Compact form for files: { n, f32: Float32Array(n * F32_FIELDS.length), u8: Uint8Array(n * U8_FIELDS.length) }, field-major. */
export function packPaint(s) {
  const f32 = new Float32Array(s.n * F32_FIELDS.length), u8 = new Uint8Array(s.n * U8_FIELDS.length);
  F32_FIELDS.forEach((k, j) => f32.set(s[k].subarray(0, s.n), j * s.n)); U8_FIELDS.forEach((k, j) => u8.set(s[k].subarray(0, s.n), j * s.n));
  return { n: s.n, f32, u8 };
}
export function unpackPaint(p) {
  const s = newPaintSet(Math.max(16, p.n)); s.n = p.n;
  F32_FIELDS.forEach((k, j) => s[k].set(p.f32.subarray(j * p.n, (j + 1) * p.n))); U8_FIELDS.forEach((k, j) => s[k].set(p.u8.subarray(j * p.n, (j + 1) * p.n)));
  return s;
}
/** Fold set blobs into set.baked and take them out of the arrays; the order of the rest is kept. The oldest (lowest index)
 *  go first, at most `max` of them; pick(i) may refuse a blob. Wet blobs are never baked. Returns how many were baked.
 *  The caller bumps set.version. */
export function bakeBlobs(s, max = Infinity, pick = null) {
  let k = 0; const n = s.n, kill = new Uint8Array(n);
  for (let i = 0; i < n && k < max; i++) if (!(s.life[i] > 0) && (!pick || pick(i))) { kill[i] = 1; k++; }
  if (!k) return 0;
  if (!s.baked) s.baked = newField(chooseRes(s));
  const f = s.baked, all = [...F32_FIELDS, ...U8_FIELDS].map(key => s[key]); let m = 0;
  for (let i = 0; i < n; i++) {
    if (kill[i]) { stampBlob(f, s.x[i], s.y[i], s.r[i], s.cr[i], s.cg[i], s.cb[i]); continue; }
    if (m !== i) for (const a of all) a[m] = a[i]; m++;
  }
  s.n = m; return k;
}
export const anyWet = s => { for (let i = 0; i < s.n; i++) if (s.life[i] > 0) return true; return false; };
