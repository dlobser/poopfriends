// Baked paint (core/field.js) as bytes, for the project file and autosave. Pure: no DOM.
//
// A tile is 6 channels of 64 x 64 texels: r, g, b, A, W, M. Each value becomes a half float, which is within 1/2048 of
// itself whatever its size: dark colours, thin cover and W at the paint's edge keep their precision next to a pool where
// W is in the hundreds. A channel is stored as what a smooth surface does not predict (left + up - corner), sign folded
// into the lowest bit, all high bytes before all low bytes: that is what makes it small once deflated.
//   tile bytes = [eW, eM] then per channel 4096 high bytes, 4096 low bytes       W = half * 2^eW, M = half * 2^eM
//   packed     = { v: 1, res, n, enc: 'deflate' | 'none', keys: [tx, ty, ...], sizes: [bytes per tile] | null, data }
// Tiles are deflated (zlib, so each has a checksum) one by one: a save packs only the tiles that changed since the last
// one, and a damaged tile does not take the others with it.
import { newField, writeTile, keyTX, keyTY, TT } from '../core/field.js';
import { deflate, inflate, canDeflate, concat, ticker, bytesOf, fromBase64 } from './bytes.js';

export const TILE_BYTES = 2 + 6 * TT * 2;
export const MAX_TILES = 32768;       // of one project: over 3 GB once open. A 4096 x 4096 canvas painted all over at 2 texels a pixel is 16384
const BATCH = 4;                      // tiles in the (de)compressor at a time

const F = new Float32Array(1), U = new Uint32Array(F.buffer), Q = new Uint16Array(TT), P24 = 2 ** 24, SMALL = 2 ** -14;
const expOf = (w, k) => { let m = 0; for (let i = k; i < w.length; i += 2) if (w[i] > m && w[i] < Infinity) m = w[i]; let e = 0; while (m > 65500) { m /= 2; e++; } return e; };

export function encodeTile(t) {
  const out = new Uint8Array(TILE_BYTES); out[0] = expOf(t.w, 0); out[1] = expOf(t.w, 1); let p = 2;
  for (let c = 0; c < 6; c++, p += 2 * TT) {
    const a = c < 4 ? t.c : t.w, step = c < 4 ? 4 : 2, k = c < 4 ? 1 : 2 ** -out[c - 4]; let any = false;
    for (let i = 0, j = c & 3; i < TT; i++, j += step) {
      const v = a[j] * k; if (!(v > 0 && v < 65520)) { Q[i] = 0; continue; }
      any = true; if (v < SMALL) Q[i] = v * P24 + 0.5; else { F[0] = v; Q[i] = ((U[0] + 0x1000) >>> 13) - 0x1c000; }
    }
    if (!any) continue;
    for (let i = 0; i < TT; i++) {
      const x = i & 63, d = (Q[i] - (x ? Q[i - 1] : 0) - (i > 63 ? Q[i - 64] : 0) + (x && i > 63 ? Q[i - 65] : 0)) << 16 >> 16, z = (d << 1) ^ (d >> 31);
      out[p + i] = z >> 8; out[p + TT + i] = z;
    }
  }
  return out;
}
/** Into the arrays of a tile (from writeTile). Whatever the bytes are, the values come out finite, >= 0, and colour <= 1. */
export function decodeTile(b, t) {
  let p = 2;
  for (let c = 0; c < 6; c++, p += 2 * TT) {
    const a = c < 4 ? t.c : t.w, step = c < 4 ? 4 : 2, k = c < 4 ? 1 : 2 ** Math.min(64, b[c - 4]);
    for (let i = 0, j = c & 3; i < TT; i++, j += step) {
      const x = i & 63, z = b[p + i] << 8 | b[p + TT + i], h = Q[i] = ((z >>> 1) ^ -(z & 1)) + (x ? Q[i - 1] : 0) + (i > 63 ? Q[i - 64] : 0) - (x && i > 63 ? Q[i - 65] : 0);
      let v = 0; const q = h & 65535; if (q < 1024) v = q / P24; else if (q < 0x7c00) { U[0] = (q + 0x1c000) << 13; v = F[0]; }
      a[j] = c < 4 ? (v > 1 ? 1 : v) : v * k;
    }
  }
}

const head = (f, enc) => { const keys = []; for (const key of f.tiles.keys()) keys.push(keyTX(key), keyTY(key)); return { v: 1, res: f.res, n: f.tiles.size, enc, keys, sizes: null, data: null }; };
const done = new WeakMap();           // tile -> { rev, bytes }: a tile object with the same rev has the same content, for good

/** At once, not compressed. `data` is a Uint8Array. */
export function packNow(f) { const o = head(f, 'none'); o.data = new Uint8Array(o.n * TILE_BYTES); let i = 0; for (const t of f.tiles.values()) o.data.set(encodeTile(t), i++ * TILE_BYTES); return o; }
/** Compressed where the platform can, in slices of about `ms`. f must not change meanwhile: pass a cloneField. */
export async function pack(f, ms = 8) {
  if (!canDeflate()) return packNow(f);
  const o = head(f, 'deflate'), tiles = [...f.tiles.values()], parts = new Array(tiles.length), todo = [], t = ticker(ms);
  tiles.forEach((tile, i) => { const d = done.get(tile); if (d && d.rev === tile.rev) parts[i] = d.bytes; else todo.push(i); });
  for (let i = 0; i < todo.length; i += BATCH) {
    await Promise.all(todo.slice(i, i + BATCH).map(async k => { const tile = tiles[k], rev = tile.rev, bytes = parts[k] = await deflate([encodeTile(tile)], 'deflate'); done.set(tile, { rev, bytes }); }));
    if (t.due()) await t.yield();
  }
  o.sizes = parts.map(p => p.length); o.data = concat(parts); return o;
}

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
/**
 * packed (data as bytes or base64) -> { field, n, finish }. Throws an Error with a short reason when the description of the
 * field makes no sense. finish is null when the field is ready, else an async function that fills it: compressed tiles
 * cannot be read at once. It resolves to the number of tiles that were damaged and are left out.
 */
export function unpack(p) {
  const no = m => { throw new Error(m); };
  if (!p || typeof p !== 'object') no('damaged');
  if (p.v !== 1) { if (p.v > 1) no('newer'); no('damaged'); }
  if (![1, 2, 4].includes(p.res) || !int(p.n, 0, MAX_TILES) || !['none', 'deflate'].includes(p.enc)) no('damaged');
  if (!(Array.isArray(p.keys) || ArrayBuffer.isView(p.keys)) || p.keys.length !== p.n * 2 || !p.keys.every(k => int(k, -32768, 32767))) no('damaged');
  let b; try { b = typeof p.data === 'string' ? fromBase64(p.data) : bytesOf(p.data); } catch { no('damaged'); }
  const f = newField(p.res), tile = i => writeTile(f, p.keys[i * 2], p.keys[i * 2 + 1]);
  if (p.enc === 'none') {
    if (b.length !== p.n * TILE_BYTES) no('cut short');
    for (let i = 0; i < p.n; i++) decodeTile(b.subarray(i * TILE_BYTES, (i + 1) * TILE_BYTES), tile(i));
    return { field: f, n: p.n, finish: null };
  }
  if (!Array.isArray(p.sizes) || p.sizes.length !== p.n || !p.sizes.every(s => int(s, 1, 2 * TILE_BYTES))) no('damaged');
  if (p.sizes.reduce((a, s) => a + s, 0) !== b.length) no('cut short');
  const finish = async () => {
    if (!canDeflate()) throw new Error('This browser is too old to read the baked paint in this project.');
    const at = []; let o = 0, lost = 0; for (const s of p.sizes) { at.push(o); o += s; } const t = ticker(16);
    for (let i = 0; i < p.n; i += BATCH) {
      const got = await Promise.all(at.slice(i, i + BATCH).map(async (from, k) => { const bytes = b.slice(from, from + p.sizes[i + k]); try { return { bytes, raw: await inflate(bytes, TILE_BYTES) }; } catch { return null; } }));
      got.forEach((g, k) => {        // in the order of the file, so that saving an opened project gives the same file
        if (!g || g.raw.length !== TILE_BYTES) { lost++; return; }
        const to = tile(i + k); decodeTile(g.raw, to); done.set(to, { rev: to.rev, bytes: g.bytes });     // unchanged tiles are saved again as they came
      });
      if (t.due()) await t.yield();
    }
    return lost;
  };
  return { field: f, n: p.n, finish };
}
