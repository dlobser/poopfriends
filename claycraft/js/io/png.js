// PNG writer. The pixels go in exactly as given: straight alpha, colour kept even where alpha is 0. That matters
// for relief, normal and material maps, whose alpha is data; canvas.toBlob would premultiply and ruin them.
import { crc32, concat, deflate, zlibStored, ticker } from './bytes.js';

const SIG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const u32 = v => new Uint8Array([v >>> 24, v >>> 16, v >>> 8, v]);
function chunk(name, data) { const n = new Uint8Array([...name].map(c => c.charCodeAt(0))); return [u32(data.length), n, data, u32(crc32(data, crc32(n)))]; }

/** Filtered scanlines in pieces. For each row the filter with the smallest residual (judged on a sample of the row) wins. */
async function* scanlines(row, stride, h, bpp) {
  const t = ticker(); let prev = new Uint8Array(stride), cur = new Uint8Array(stride), buf = null, at = 0;
  const per = Math.max(1, Math.min(h, Math.floor(262144 / (stride + 1)))), step = stride > 2048 ? 7 : 1;   // 7 is prime to 2 and 4: samples every channel
  for (let y = 0; y < h; y++) {
    if (!buf) { buf = new Uint8Array(Math.min(per, h - y) * (stride + 1)); at = 0; }
    row(y, cur);
    let s0 = 0, s1 = 0, s2 = 0, s3 = 0, s4 = 0;
    for (let x = 0; x < stride; x += step) {
      const v = cur[x], a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c), q = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      s0 += v < 128 ? v : 256 - v; s1 += Math.abs((v - a) << 24 >> 24); s2 += Math.abs((v - b) << 24 >> 24); s3 += Math.abs((v - ((a + b) >> 1)) << 24 >> 24); s4 += Math.abs((v - q) << 24 >> 24);
    }
    const m = Math.min(s0, s1, s2, s3, s4), f = m === s0 ? 0 : m === s2 ? 2 : m === s1 ? 1 : m === s4 ? 4 : 3;
    buf[at++] = f;
    if (f === 0) { buf.set(cur, at); at += stride; }
    else if (f === 2) for (let x = 0; x < stride; x++) buf[at++] = cur[x] - prev[x];
    else for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0; let q;
      if (f === 1) q = a; else if (f === 3) q = (a + b) >> 1;
      else { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); q = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      buf[at++] = cur[x] - q;
    }
    const s = prev; prev = cur; cur = s;
    if (at === buf.length) { yield buf; buf = null; if (t.due()) await t.yield(); }
  }
}
async function write(w, h, depth, type, bpp, row) {
  if (!(w >= 1 && h >= 1)) throw new Error('A picture needs at least one pixel.');
  const ihdr = concat([u32(w), u32(h), new Uint8Array([depth, type, 0, 0, 0])]), pieces = () => scanlines(row, w * bpp, h, bpp);
  const idat = (await deflate(pieces(), 'deflate')) || (await zlibStored(pieces()));
  return new Blob([SIG, ...chunk('IHDR', ihdr), ...chunk('IDAT', idat), ...chunk('IEND', new Uint8Array(0))], { type: 'image/png' });
}

/** image = ImageData or { width, height, data: RGBA bytes }, straight alpha -> PNG Blob */
export function pngRGBA({ width: w, height: h, data }) { const s = w * 4; return write(w, h, 8, 6, 4, (y, out) => out.set(data.subarray(y * s, y * s + s))); }
/** 8-bit greyscale. data: one byte per pixel */
export function pngGrey8({ width: w, height: h, data }) { return write(w, h, 8, 0, 1, (y, out) => out.set(data.subarray(y * w, y * w + w))); }
/** 16-bit greyscale. data: Uint16Array */
export function pngGrey16({ width: w, height: h, data }) { return write(w, h, 16, 0, 2, (y, out) => { for (let x = 0, i = y * w; x < w; x++, i++) { out[x * 2] = data[i] >> 8; out[x * 2 + 1] = data[i]; } }); }
