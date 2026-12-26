// Turning the renderer's maps into export pixels. Pure array work. An image is { width, height, data } with straight alpha.
import { ticker } from './bytes.js';

export const RELIEF_RANGE = 40;      // the Flushed game: relief alpha 1.0 = 40 px toward the viewer

/** The game's relief image: RGB = normal * 0.5 + 0.5 (y down), A = height / range. Flat and empty where there is no clay. */
export async function encodeRelief(normal, height, cover, range) {
  const n = normal.data, c = cover.data, out = new Uint8ClampedArray(n.length), t = ticker(); let top = 0;
  for (let i = 0, p = 0; i < height.length; i++, p += 4) {
    if (c[p + 3]) { if (height[i] > top) top = height[i]; out[p] = n[p]; out[p + 1] = n[p + 1]; out[p + 2] = n[p + 2]; out[p + 3] = Math.round(Math.min(1, Math.max(0, height[i] / range)) * 255); }
    else { out[p] = out[p + 1] = 128; out[p + 2] = 255; }
    if ((i & 0xfffff) === 0 && t.due()) await t.yield();
  }
  return { width: normal.width, height: normal.height, data: out, top };      // top = the highest point, so that callers can tell when it does not fit the range
}
/** Height as 16-bit grey. 0 = 0 px, 65535 = range (the highest point, at least 1 px, rounded up). */
export function encodeHeight(height, w, h) {
  let max = 0; for (let i = 0; i < height.length; i++) if (height[i] > max) max = height[i];
  const range = Math.max(1, Math.ceil(max)), data = new Uint16Array(w * h), k = 65535 / range;
  for (let i = 0; i < data.length; i++) data[i] = height[i] > 0 ? Math.min(65535, Math.round(height[i] * k)) : 0;
  return { width: w, height: h, data, range };
}
/** Distance as 8-bit grey: 128 = edge, 255 = `range` px inside, 1 = `range` px outside. */
export function encodeSdf(sdf, w, h, range) {
  const data = new Uint8Array(w * h), k = 127 / range;
  for (let i = 0; i < data.length; i++) { const v = Math.round(128 - sdf[i] * k); data[i] = v < 1 ? 1 : v > 255 ? 255 : v; }
  return { width: w, height: h, data };
}

/** Pixel box of everything with alpha >= min: { x, y, w, h } or null. */
export function alphaBounds({ width: w, height: h, data }, min = 1) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    let a = 0; const o = y * w * 4 + 3; while (a < w && data[o + a * 4] < min) a++;
    if (a === w) continue;
    let b = w - 1; while (data[o + b * 4] < min) b--;
    if (a < x0) x0 = a; if (b > x1) x1 = b; if (y < y0) y0 = y; y1 = y;
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Copy a w x h window at (x, y) out of an array with `ch` values per pixel; what lies outside is `fill`. */
export function windowOf(src, sw, sh, ch, x, y, w, h, fill = 0) {
  const out = new src.constructor(w * h * ch); if (fill) out.fill(fill);
  const x0 = Math.max(0, x), x1 = Math.min(sw, x + w); if (x1 <= x0) return out;
  for (let r = Math.max(0, -y); r < h && r + y < sh; r++) { const o = ((r + y) * sw + x0) * ch; out.set(src.subarray(o, o + (x1 - x0) * ch), (r * w + x0 - x) * ch); }
  return out;
}
export const cropImage = (img, x, y, w, h) => ({ width: w, height: h, data: windowOf(img.data, img.width, img.height, 4, x, y, w, h) });

/** Let the edge colours run `passes` pixels out under alpha 0, so that filtering at the edge does not pull in black. Alpha is unchanged. Returns a new image. */
export async function bleed({ width: w, height: h, data }, passes = 2) {
  const out = data.slice(), t = ticker(), done = new Uint8Array(w * h); let front = [];
  for (let i = 0; i < done.length; i++) done[i] = data[i * 4 + 3] ? 1 : 0;
  const nb = (i, f) => { const x = i % w; if (x > 0) f(i - 1); if (x < w - 1) f(i + 1); if (i >= w) f(i - w); if (i < w * (h - 1)) f(i + w); };
  for (let i = 0; i < done.length; i++) { if (!done[i]) { const x = i % w; if ((x > 0 && done[i - 1]) || (x < w - 1 && done[i + 1]) || (i >= w && done[i - w]) || (i < w * (h - 1) && done[i + w])) front.push(i); } if ((i & 0xfffff) === 0 && t.due()) await t.yield(); }
  for (let k = 0; k < passes && front.length; k++) {
    for (const i of front) { let r = 0, g = 0, b = 0, n = 0; nb(i, j => { if (done[j] === 1) { r += out[j * 4]; g += out[j * 4 + 1]; b += out[j * 4 + 2]; n++; } }); out[i * 4] = r / n; out[i * 4 + 1] = g / n; out[i * 4 + 2] = b / n; done[i] = 2; }
    const next = []; for (const i of front) done[i] = 1;
    if (k + 1 < passes) for (const i of front) nb(i, j => { if (!done[j]) { done[j] = 3; next.push(j); } });
    front = next;
    if (t.due()) await t.yield();
  }
  return { width: w, height: h, data: out };
}

export const linear = hex => [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return +(c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4).toFixed(5); });
