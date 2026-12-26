// Everything that talks to the renderer's readMaps: what to read (layers, items, region) and getting exactly the asked-for rectangle back.
import { toCanvas, strokeItem } from '../core/doc.js';
import { fieldBounds } from '../core/field.js';
import { pause } from './bytes.js';
import { alphaBounds, cropImage, windowOf } from './maps.js';

export const MAX_SIDE = 16384, MAX_AREA = 120e6;     // a side: what a picture file and most programs still take. The area: about 0.5 GB of pixels in memory while it is written
export const MAP_NAMES = ['lit', 'albedo', 'normal', 'height', 'material', 'sdf'];

export function checkSize(w, h) {
  if (w > MAX_SIDE || h > MAX_SIDE) throw new Error(`That would be ${w} x ${h} pixels. The limit is ${MAX_SIDE} a side: choose a smaller size.`);
  if (w * h > MAX_AREA) throw new Error(`That would be ${w} x ${h} pixels (${Math.round(w * h / 1e6)} megapixels). The limit is ${MAX_AREA / 1e6} megapixels: choose a smaller size.`);
}
/**
 * readMaps with the answer always covering `rect` (whole canvas px; default the canvas) at `scale`:
 * { w, h, scale, rect, lit?, albedo?, normal?, material? : { width, height, data }, height?, sdf?: Float32Array }. A map the renderer cannot give is null.
 */
export async function read(app, { scale = 1, rect = null, maps, layers = null, items = null, background = false, shadow = true }) {
  const c = app.store.doc.canvas, want = rect || { x: 0, y: 0, w: c.w, h: c.h }, W = Math.max(1, Math.round(want.w * scale)), H = Math.max(1, Math.round(want.h * scale));
  checkSize(W, H);
  const ask = { scale, layers, items, background, shadow, detail: true, maps }, whole = async r => {
    const w = Math.max(1, Math.round((r || want).w * scale)), h = Math.max(1, Math.round((r || want).h * scale)), m = await app.renderer.readMaps({ ...ask, rect: r ? { ...r } : null });
    if (!m || !(m.w > 0 && m.h > 0)) throw new Error('The renderer gave no picture.');
    return fit(m, r || want, w, h, scale, maps);
  };
  if (W * H <= PIECES_ABOVE) return whole(rect);
  // a big picture comes in pieces, so that the page stays alive and the user sees progress
  const size = 2048 / scale,   // pieces of about 2048 output pixels a side: the renderer now handles large reads quickly, so few pieces are fastest
   out = { w: W, h: H, scale, rect: want }, list = [];
  for (let y = 0; y < want.h; y += size) for (let x = 0; x < want.w; x += size) list.push({ x: want.x + x, y: want.y + y, w: Math.min(size, want.w - x), h: Math.min(size, want.h - y) });
  for (const [i, r] of list.entries()) {
    app.status(`Rendering at ${W} x ${H}: ${Math.round(i / list.length * 100)}%`); await pause();
    const m = await whole(r), px = Math.round((r.x - want.x) * scale), py = Math.round((r.y - want.y) * scale);
    for (const k of maps) {
      if (!m[k]) { out[k] = null; continue; }
      const flat = k === 'height' || k === 'sdf', ch = flat ? 1 : 4, from = flat ? m[k] : m[k].data; if (!out[k]) out[k] = flat ? new Float32Array(W * H) : { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };
      const to = flat ? out[k] : out[k].data, n = Math.min(m.w, W - px); for (let j = 0; j < m.h && py + j < H; j++) to.set(from.subarray(j * m.w * ch, (j * m.w + n) * ch), ((py + j) * W + px) * ch);
    }
  }
  return out;
}
const PIECES_ABOVE = 2.5e6;
/** The renderer's answer moved and cut to exactly w x h pixels of `want`. */
function fit(m, want, W, H, scale, maps) {
  const got = m.rect || { x: m.x || 0, y: m.y || 0 }, dx = Math.round((want.x - got.x) * scale), dy = Math.round((want.y - got.y) * scale), exact = !dx && !dy && m.w === W && m.h === H;
  const out = { w: W, h: H, scale, rect: want };
  for (const k of maps) {
    const v = m[k]; if (!v) { out[k] = null; continue; }
    if (k === 'height' || k === 'sdf') out[k] = exact ? v : windowOf(v, m.w, m.h, 1, dx, dy, W, H, k === 'sdf' ? 64 : 0);
    else out[k] = exact ? v : cropImage({ width: m.w, height: m.h, data: v.data }, dx, dy, W, H);
  }
  return out;
}

export const shownLayers = doc => doc.layers.filter(l => l.visible && l.items.some(i => i.visible && i.op !== 'subtract'));
/** The selected things that can be seen, in document order. */
export function selectedItems(app) {
  const s = new Set(app.store.ui.selection), out = [];
  for (const l of app.store.doc.layers) if (l.visible) for (const i of l.items) if (i.visible && s.has(i.id)) out.push(i);
  return out;
}

/** Grow a pixel box to whole canvas px, and to a size that stays whole at this scale, inside the canvas. */
function snap(b, scale, c) {
  const k = Math.max(1, Math.round(1 / scale)), x = Math.floor(b.x / k) * k, y = Math.floor(b.y / k) * k;
  return { x, y, w: Math.min(c.w, Math.ceil((b.x + b.w) / k) * k) - x, h: Math.min(c.h, Math.ceil((b.y + b.h) / k) * k) - y };
}
/**
 * The region and layers options as jobs: { jobs: [{ layer, prefix, layers, items }], rect: null | canvas px }.
 * Every job of one export shares one rect, so the files line up.
 */
export async function plan(app, { region = 'canvas', layers = 'merged', scale = 1, shadow = false }) {
  const doc = app.store.doc, shown = shownLayers(doc); let items = null, rect = null;
  if (region === 'selection') { items = selectedItems(app).map(i => i.id); if (!items.length) throw new Error('Nothing visible is selected. Select something first, or export the whole canvas.'); }
  if (region !== 'canvas') {
    const m = await read(app, { scale: 1, items, maps: shadow ? ['lit'] : ['albedo'], shadow }), b = alphaBounds(m.lit || m.albedo || { width: 0, height: 0, data: [] }, shadow ? 2 : 1);
    if (!b) throw new Error('There is no visible clay to export.');
    rect = snap(b, scale, doc.canvas);
  }
  if (layers !== 'each') return { jobs: [{ layer: null, prefix: '', layers: null, items }], rect };
  const sel = items && new Set(items), jobs = [];
  for (const l of shown) {
    const mine = sel && l.items.filter(i => sel.has(i.id)).map(i => i.id); if (mine && !mine.length) continue;
    jobs.push({ layer: l, prefix: String(jobs.length + 1).padStart(2, '0') + '-' + fileName(l.name) + '_', layers: sel ? null : [l.id], items: mine });
  }
  if (!jobs.length) throw new Error('There is no visible clay to export.');
  return { jobs, rect };
}

/** A name that is safe in a file system and an address. */
export function fileName(s) {
  s = String(s || '').normalize('NFC').replace(/[<>:"/\\|?*#%\x00-\x1f\x7f]+/g, '').trim().replace(/\s+/g, '-').replace(/^[.-]+|[. ]+$/g, '').slice(0, 80);
  return !s || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(s) ? 'untitled' + (s ? '-' + s : '') : s;
}

/** Where an item can be on the canvas, generously: path (with its stroke) or blob bounds plus its melt width. Whole px, or null when it is empty. */
export function itemBox(app, item) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x, y, r) => { const p = toCanvas(item, x, y); x0 = Math.min(x0, p[0] - r); y0 = Math.min(y0, p[1] - r); x1 = Math.max(x1, p[0] + r); y1 = Math.max(y1, p[1] + r); };
  if (item.type === 'paint') { const s = app.store.paint.get(item.id); if (s) for (let i = 0; i < s.n; i++) add(s.x[i], s.y[i], s.r[i] * item.scale); const b = s && fieldBounds(s.baked); if (b) for (const x of [b.x0, b.x1]) for (const y of [b.y0, b.y1]) add(x, y, 0); }
  else for (const part of [item, strokeItem(item)]) if (part) for (const p of app.geom.itemPolygons(part).polys) for (let i = 0; i + 1 < p.length; i += 2) add(p[i], p[i + 1], 0);
  if (!(x1 >= x0)) return null;
  const m = 8 + item.surface.fuse + item.surface.soft; x0 = Math.floor(x0 - m); y0 = Math.floor(y0 - m);
  return { x: x0, y: y0, w: Math.ceil(x1 + m) - x0, h: Math.ceil(y1 + m) - y0 };
}
