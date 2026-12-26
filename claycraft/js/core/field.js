// Baked paint: what blobs leave behind when they are folded into a picture of themselves. See CONTRACT.md, "Baked paint".
//
// A blob is drawn by the renderer as a soft kernel k = (1 - d^2 / (REACH r)^2)^2, and everything a paint item shows is
// computed from four sums of those kernels. A field keeps exactly those sums, per texel, for the blobs that were baked:
//   c[0..2]  colour, premultiplied, newer over older:  c = C k + c (1 - k)        (sRGB 0..1)
//   c[3]     cover, the same way:                      A = k + A (1 - k)
//   w[0]     the kernel sum W (the paint's edge is where W = FIELD_THR)
//   w[1]     mass M = sum of r k, in local pixels (M / W is the radius of the blobs that made this place)
// so a baked blob looks the same as a live one, and height, roundness, material and lighting stay editable.
//
// A field lives in the item's LOCAL space on a sparse grid of TILE x TILE texel tiles, `res` texels per local pixel.
// Texel (i, j) has its centre at ((i + 0.5) / res, (j + 0.5) / res). Tiles are shared between copies of a field
// (undo snapshots, duplicates) and copied only when one of them writes: ALWAYS write through writeTile().

export const TILE = 64, TT = TILE * TILE;
export const REACH = 1.6;          // reach of a blob's kernel, in radii (render/maps.js MAP.BLOB)
export const FIELD_THR = 0.3714;   // kernel sum at the edge of the paint (render/maps.js MAP.THR)
const MIN_REACH = 1.25;            // texels: a smaller blob is spread this wide, with the same total

let tick = 1;                      // one clock for every field: a tile's rev is unique for good, across undo and copies
let owners = 1;

export function newField(res = 2) { return { res, owner: owners++, rev: tick++, tiles: new Map() }; }
export const fieldKey = (tx, ty) => (tx + 32768) * 65536 + (ty + 32768);
export const keyTX = key => Math.floor(key / 65536) - 32768, keyTY = key => (key % 65536) - 32768;
const newTile = owner => ({ c: new Float32Array(TT * 4), w: new Float32Array(TT * 2), owner, rev: tick++, box: null, boxRev: -1 });

/** The tile at tile coordinates (tx, ty) for reading, or undefined. Never write into it. */
export const readTile = (f, tx, ty) => f.tiles.get(fieldKey(tx, ty));
/** The tile for writing: made if missing, copied first if another copy of the field shares it. Marks it changed. */
export function writeTile(f, tx, ty) {
  const key = fieldKey(tx, ty); let t = f.tiles.get(key);
  if (!t) { t = newTile(f.owner); f.tiles.set(key, t); }
  else if (t.owner !== f.owner) { const o = newTile(f.owner); o.c.set(t.c); o.w.set(t.w); t = o; f.tiles.set(key, t); }
  t.rev = f.rev = tick++; return t;
}
/** A copy that shares every tile until either side writes. */
export function cloneField(f) {
  if (!f) return null;
  f.owner = owners++;   // the original no longer owns its tiles either
  return { res: f.res, owner: owners++, rev: f.rev, tiles: new Map(f.tiles) };
}
export const fieldEmpty = f => !f || f.tiles.size === 0;
/** True when a paint set holds nothing at all: no live blobs and nothing baked. */
export const paintEmpty = s => !s || (s.n === 0 && fieldEmpty(s.baked));

/** Add one blob to the sums. x, y, r in local px; colour bytes 0..255. */
export function stampBlob(f, x, y, r, cr, cg, cb) {
  if (!(r > 0)) return;
  const res = f.res; let R = r * REACH * res, gain = 1;
  if (R < MIN_REACH) { gain = (R * R) / (MIN_REACH * MIN_REACH); R = MIN_REACH; }
  const cx = x * res - 0.5, cy = y * res - 0.5, i0 = Math.ceil(cx - R), i1 = Math.floor(cx + R), j0 = Math.ceil(cy - R), j1 = Math.floor(cy + R);
  const q = 1 / (R * R), R_ = cr / 255, G_ = cg / 255, B_ = cb / 255;
  for (let ty = j0 >> 6; ty <= j1 >> 6; ty++) for (let tx = i0 >> 6; tx <= i1 >> 6; tx++) {
    const a0 = Math.max(i0, tx << 6), a1 = Math.min(i1, (tx << 6) + 63), b0 = Math.max(j0, ty << 6), b1 = Math.min(j1, (ty << 6) + 63);
    let t = null, c = null, w = null;
    for (let j = b0; j <= b1; j++) { const dy = j - cy, row = ((j & 63) << 6);
      for (let i = a0; i <= a1; i++) {
        const dx = i - cx; let k = 1 - (dx * dx + dy * dy) * q; if (k <= 0) continue; k *= k * gain;
        if (!t) { t = writeTile(f, tx, ty); c = t.c; w = t.w; }
        const o = row + (i & 63), o4 = o * 4, u = 1 - k;
        c[o4] = R_ * k + c[o4] * u; c[o4 + 1] = G_ * k + c[o4 + 1] * u; c[o4 + 2] = B_ * k + c[o4 + 2] * u; c[o4 + 3] = k + c[o4 + 3] * u;
        w[o * 2] += k; w[o * 2 + 1] += r * k;
      } }
  }
}

const S6 = new Float64Array(6);
/** The six sums at a local point, bilinear: out = [r, g, b, A, W, M]. Returns out (a shared array if none is given). */
export function fieldSample(f, x, y, out = S6) {
  out[0] = out[1] = out[2] = out[3] = out[4] = out[5] = 0; if (!f || !f.tiles.size) return out;
  const u = x * f.res - 0.5, v = y * f.res - 0.5, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
    const wt = (a ? fu : 1 - fu) * (b ? fv : 1 - fv); if (wt <= 0) continue;
    const I = i + a, J = j + b, t = f.tiles.get(fieldKey(I >> 6, J >> 6)); if (!t) continue;
    const o = ((J & 63) << 6) + (I & 63), o4 = o * 4;
    out[0] += t.c[o4] * wt; out[1] += t.c[o4 + 1] * wt; out[2] += t.c[o4 + 2] * wt; out[3] += t.c[o4 + 3] * wt; out[4] += t.w[o * 2] * wt; out[5] += t.w[o * 2 + 1] * wt;
  }
  return out;
}
/** Is there baked paint at this local point (within `tol` local px of it)? */
export function fieldHit(f, x, y, tol = 0) {
  if (fieldEmpty(f)) return false; if (fieldSample(f, x, y)[4] >= FIELD_THR) return true; if (!(tol > 0)) return false;
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; if (fieldSample(f, x + Math.cos(a) * tol, y + Math.sin(a) * tol)[4] >= FIELD_THR) return true; }
  return false;
}

function tileBox(t) {   // texels of the tile that hold visible paint: [i0, j0, i1, j1] or null
  if (t.boxRev === t.rev) return t.box;
  let i0 = 64, j0 = 64, i1 = -1, j1 = -1; const w = t.w;
  for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) if (w[((j << 6) + i) * 2] > 0.02) { if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
  t.box = i1 < 0 ? null : [i0, j0, i1, j1]; t.boxRev = t.rev; return t.box;
}
/** Local box { x0, y0, x1, y1 } of the baked paint, or null. Generous by about a texel. */
export function fieldBounds(f) {
  if (fieldEmpty(f)) return null; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [key, t] of f.tiles) { const b = tileBox(t); if (!b) continue; const ox = keyTX(key) * 64, oy = keyTY(key) * 64;
    if (ox + b[0] < x0) x0 = ox + b[0]; if (oy + b[1] < y0) y0 = oy + b[1]; if (ox + b[2] + 1 > x1) x1 = ox + b[2] + 1; if (oy + b[3] + 1 > y1) y1 = oy + b[3] + 1; }
  return x1 < x0 ? null : { x0: x0 / f.res, y0: y0 / f.res, x1: x1 / f.res, y1: y1 / f.res };
}

/** Change the texels of EXISTING tiles whose centres lie in the local box: fn(t, o, x, y) may read and write t.c[o * 4 .. o * 4 + 3]
 *  and t.w[o * 2 .. o * 2 + 1] of that one texel only (t is not always the real tile), with (x, y) its local position.
 *  Return false from fn for a texel you did not change: a tile no texel of which changed is neither copied nor marked.
 *  Returns true if anything changed. */
export function eachTexel(f, x0, y0, x1, y1, fn) {
  const res = f.res, i0 = Math.ceil(x0 * res - 0.5), i1 = Math.floor(x1 * res - 0.5), j0 = Math.ceil(y0 * res - 0.5), j1 = Math.floor(y1 * res - 0.5); let any = false;
  for (let ty = j0 >> 6; ty <= j1 >> 6; ty++) for (let tx = i0 >> 6; tx <= i1 >> 6; tx++) {
    const key = fieldKey(tx, ty), old = f.tiles.get(key); if (!old) continue;
    const a0 = Math.max(i0, tx << 6), a1 = Math.min(i1, (tx << 6) + 63), b0 = Math.max(j0, ty << 6), b1 = Math.min(j1, (ty << 6) + 63);
    let t = old, mine = old.owner === f.owner, changed = false;
    for (let j = b0; j <= b1; j++) for (let i = a0; i <= a1; i++) {
      const o = ((j & 63) << 6) + (i & 63);
      if (!mine) {   // try on a scratch copy of the texel first, so an untouched shared tile is never copied
        const c = old.c, w = old.w, o4 = o * 4, o2 = o * 2; P.c[0] = c[o4]; P.c[1] = c[o4 + 1]; P.c[2] = c[o4 + 2]; P.c[3] = c[o4 + 3]; P.w[0] = w[o2]; P.w[1] = w[o2 + 1];
        if (fn(P, 0, (i + 0.5) / res, (j + 0.5) / res) === false) continue;
        t = newTile(f.owner); t.c.set(old.c); t.w.set(old.w); f.tiles.set(key, t); mine = true;
        t.c[o4] = P.c[0]; t.c[o4 + 1] = P.c[1]; t.c[o4 + 2] = P.c[2]; t.c[o4 + 3] = P.c[3]; t.w[o2] = P.w[0]; t.w[o2 + 1] = P.w[1]; changed = true; continue;
      }
      if (fn(t, o, (i + 0.5) / res, (j + 0.5) / res) !== false) changed = true;
    }
    if (changed) { t.rev = f.rev = tick++; any = true; }
  }
  return any;
}
const P = { c: new Float32Array(4), w: new Float32Array(2) };

/** Remove baked paint under a brush of diameter D dragged from (x0, y0) to (x1, y1), local px. Returns true if anything went. */
export function eraseField(f, x0, y0, x1, y1, D) {
  if (fieldEmpty(f)) return false; const R = D / 2, edge = Math.max(R * 0.2, 1 / f.res), dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy;
  const any = eachTexel(f, Math.min(x0, x1) - R, Math.min(y0, y1) - R, Math.max(x0, x1) + R, Math.max(y0, y1) + R, (t, o, x, y) => {
    if (t.w[o * 2] <= 0) return false;
    const s = l2 > 0 ? Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2)) : 0, d = Math.hypot(x - x0 - dx * s, y - y0 - dy * s);
    if (d >= R) return false; let keep = d <= R - edge ? 0 : (d - (R - edge)) / edge; keep = keep * keep * (3 - 2 * keep);
    const o4 = o * 4; t.c[o4] *= keep; t.c[o4 + 1] *= keep; t.c[o4 + 2] *= keep; t.c[o4 + 3] *= keep; t.w[o * 2] *= keep; t.w[o * 2 + 1] *= keep;
  });
  if (any) pruneField(f); return any;
}
/** Drop tiles that hold nothing that can be seen any more (no kernel sum above 0.02; the paint's edge is at FIELD_THR). */
export function pruneField(f) { for (const [key, t] of f.tiles) if (!tileBox(t)) { f.tiles.delete(key); f.rev = tick++; } }
/** Mirror the field about its local origin. sx, sy: 1 or -1. Returns a new field. */
export function flipField(f, sx, sy) {
  const o = newField(f.res); if (sx > 0 && sy > 0) { for (const [key, t] of f.tiles) { const n = writeTile(o, keyTX(key), keyTY(key)); n.c.set(t.c); n.w.set(t.w); } return o; }
  for (const [key, t] of f.tiles) {
    const tx = keyTX(key), ty = keyTY(key), n = writeTile(o, sx < 0 ? -1 - tx : tx, sy < 0 ? -1 - ty : ty);
    for (let j = 0; j < 64; j++) for (let i = 0; i < 64; i++) { const a = (j << 6) + i, b = ((sy < 0 ? 63 - j : j) << 6) + (sx < 0 ? 63 - i : i);
      n.c[b * 4] = t.c[a * 4]; n.c[b * 4 + 1] = t.c[a * 4 + 1]; n.c[b * 4 + 2] = t.c[a * 4 + 2]; n.c[b * 4 + 3] = t.c[a * 4 + 3]; n.w[b * 2] = t.w[a * 2]; n.w[b * 2 + 1] = t.w[a * 2 + 1]; }
  }
  return o;
}

/** For files: { res, n, keys: Int32Array(2 n) [tx, ty, ...], c: Float32Array(n * TT * 4), w: Float32Array(n * TT * 2) }, tile after tile. */
export function packField(f) {
  const n = f.tiles.size, keys = new Int32Array(n * 2), c = new Float32Array(n * TT * 4), w = new Float32Array(n * TT * 2); let k = 0;
  for (const [key, t] of f.tiles) { keys[k * 2] = keyTX(key); keys[k * 2 + 1] = keyTY(key); c.set(t.c, k * TT * 4); w.set(t.w, k * TT * 2); k++; }
  return { res: f.res, n, keys, c, w };
}
/** The reverse. Values that are not finite or are negative become 0; a res outside 0.25..8 is refused (returns null). */
export function unpackField(p) {
  if (!p || !(p.res >= 0.25 && p.res <= 8) || !Number.isInteger(p.n) || p.n < 0 || p.keys.length < p.n * 2 || p.c.length < p.n * TT * 4 || p.w.length < p.n * TT * 2) return null;
  const f = newField(p.res);
  for (let k = 0; k < p.n; k++) {
    const tx = p.keys[k * 2], ty = p.keys[k * 2 + 1]; if (!(tx >= -32768 && tx < 32768 && ty >= -32768 && ty < 32768)) continue;
    const t = writeTile(f, tx, ty); t.c.set(p.c.subarray(k * TT * 4, (k + 1) * TT * 4)); t.w.set(p.w.subarray(k * TT * 2, (k + 1) * TT * 2));
    for (let i = 0; i < TT * 4; i++) if (!(t.c[i] >= 0) || t.c[i] > 1.5) t.c[i] = t.c[i] > 1.5 ? 1 : 0;
    for (let i = 0; i < TT * 2; i++) if (!(t.w[i] >= 0) || t.w[i] === Infinity) t.w[i] = 0;
  }
  return f;
}

/** The grid a set's blobs are best baked on: fine enough for its small blobs, never finer than 4 texels per pixel. */
export function chooseRes(s) {
  const r = []; for (let i = 0; i < s.n; i += Math.max(1, s.n >> 10)) if (s.r[i] > 0) r.push(s.r[i]); if (!r.length) return 2;
  r.sort((a, b) => a - b); const small = r[Math.floor(r.length * 0.15)];
  return small >= 5 ? 1 : small >= 0.7 ? 2 : 4;
}
