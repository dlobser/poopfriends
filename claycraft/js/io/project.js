// The .claycraft project file: one JSON file with the document, the paint particles and the pictures it uses.
// Pure: no DOM. decodeAssets() is the only part that needs a browser.
//   { format, doc, paint: { itemId: { n, f32, u8, baked? } }, assets }      f32, u8: core/particles.js packPaint, base64. baked: see baked.js
import { FORMAT, normalizeDoc, usedAssets } from '../core/doc.js';
import { packPaint, unpackPaint, removeParticle } from '../core/particles.js';
import { paintEmpty, fieldEmpty, cloneField } from '../core/field.js';
import { toBase64, fromBase64 } from './bytes.js';
import { pack, packNow, unpack, MAX_TILES } from './baked.js';

export const FILE_FORMAT = 'claycraft-file/1';
const MAX_FILE = 500e6, MAX_PARTICLES = 4e6, MAX_ITEMS = 20000;

const paintIds = doc => { const s = new Set(); for (const l of doc.layers) for (const i of l.items) if (i.type === 'paint') s.add(i.id); return s; };

/** What a project consists of, as plain data: paint only for items that exist, pictures only if used. A snapshot: work may go on
 *  while it is being written. paint: { id: { n, f32, u8, field: a copy of the baked paint or null } } */
export function collect(store) {
  const { doc } = store, paint = {}, assets = {}, ids = paintIds(doc), used = usedAssets(doc); let tiles = 0;
  for (const [id, s] of store.paint) if (ids.has(id) && !paintEmpty(s)) { const field = fieldEmpty(s.baked) ? null : cloneField(s.baked); paint[id] = { ...packPaint(s), field }; if (field) tiles += field.tiles.size; }
  if (tiles > MAX_TILES) bad('There is more baked paint than one project can hold. Delete some paint, or split the work into two projects.');
  for (const [id, a] of store.assets) if (used.has(id)) assets[id] = { name: a.name, dataURL: a.dataURL };
  return { doc, paint, assets };
}
/** The snapshot as autosave keeps it: the same as the file, with bytes in place of base64. Slices of about `ms`. */
export async function packAll({ doc, paint, assets }, ms) {
  const p = {}; for (const id in paint) { const { field, ...o } = paint[id]; p[id] = o; if (field) o.baked = await pack(field, ms); }
  return { doc, paint: p, assets };
}
function toText({ doc, paint, assets }) {
  const p = {}; let size = 0; for (const id in assets) size += assets[id].dataURL.length;
  if (size > MAX_FILE - 20e6) bad(`The pictures in this project are too big for one project file (${Math.round(size / 1e6)} MB, the limit is ${(MAX_FILE - 20e6) / 1e6}). Use smaller pictures for the textures, the background or the reference.`);
  const pictures = size, text = a => { const t = toBase64(a); size += t.length; if (size > MAX_FILE - 20e6) bad(pictures > MAX_FILE / 4 ? 'The paint and the pictures together are too much for one project file. Use smaller pictures, or split the work into two projects.' : 'There is too much paint for one project file. Split the work into two projects.'); return t; };
  for (const id in paint) { const { n, f32, u8, baked } = paint[id]; p[id] = { n, f32: text(f32), u8: text(u8) }; if (baked) p[id].baked = { ...baked, data: text(baked.data) }; }
  return JSON.stringify({ format: FILE_FORMAT, doc, paint: p, assets });
}
/** The project file. Baked paint is compressed when the platform can. */
export async function toProjectBlob(store) { return new Blob([toText(await packAll(collect(store)))], { type: 'application/json' }); }
/** The same at once, as text, with the baked paint not compressed: bigger, but just as good a file. */
export function serialize(store) {
  const c = collect(store); for (const id in c.paint) { const o = c.paint[id]; if (o.field) o.baked = packNow(o.field); delete o.field; }
  return toText(c);
}

const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
class ProjectError extends Error {}
const bad = m => { throw new ProjectError(m); };

const unfinished = new WeakMap();     // the assets list of a project -> its finish()
/** { doc, paint: { id: { n, f32, u8, baked } }, assets } (typed arrays or base64) -> { doc, paint: Map, assets: [{ id, name, dataURL }], lost, damaged, finish }.
 *  Throws with a readable message. Compressed baked paint cannot be read at once: it is missing from `paint` until finish() has
 *  resolved (then `damaged` counts the pieces that could not be read). decodeAssets(assets) waits for it too, so that
 *  parse() followed by decodeAssets() gives a complete project. */
export function rebuild(raw) {
  const d = raw.doc;
  if (!isObj(d) || !isObj(d.canvas) || !Array.isArray(d.layers) || typeof d.format !== 'string' || !d.format.startsWith('claycraft/')) bad('The project file has no usable document in it.');
  if (d.format !== FORMAT) bad('This project was made by a newer version of clayCraft.');
  if (!(d.canvas.w >= 1 && d.canvas.h >= 1 && d.canvas.w <= 65536 && d.canvas.h <= 65536)) bad('The project has an impossible canvas size.');
  let count = 0; for (const l of d.layers) count += isObj(l) && Array.isArray(l.items) ? l.items.length : 0;
  if (count > MAX_ITEMS || d.layers.length > MAX_ITEMS) bad('The project has an impossible number of items.');
  const doc = normalizeDoc(d), ids = paintIds(doc), paint = new Map(), jobs = []; let tiles = 0;
  if (raw.paint != null && !isObj(raw.paint)) bad('The paint in the project file is damaged.');
  for (const [id, p] of Object.entries(raw.paint || {})) {
    if (!ids.has(id)) continue;
    if (!isObj(p) || !Number.isInteger(p.n) || p.n < 0 || p.n > MAX_PARTICLES) bad('The paint in the project file is damaged.');
    let f, u; try { f = typeof p.f32 === 'string' ? fromBase64(p.f32) : p.f32; u = typeof p.u8 === 'string' ? fromBase64(p.u8) : p.u8; } catch { bad('The paint in the project file is damaged.'); }
    if (!ArrayBuffer.isView(f) || !ArrayBuffer.isView(u) || f.byteLength !== p.n * 32 || u.byteLength !== p.n * 4) bad('The paint in the project file is cut short.');
    const s = unpackPaint({ n: p.n, f32: f instanceof Float32Array ? f : new Float32Array(f.slice().buffer), u8: u });
    for (let i = s.n - 1; i >= 0; i--) { if (!isFinite(s.x[i] + s.y[i] + s.r[i]) || s.r[i] < 0) removeParticle(s, i); else for (const k of ['vx', 'vy', 'life', 'seed', 'run']) if (!isFinite(s[k][i])) s[k][i] = 0; }
    if (p.baked != null) {
      let b; try { b = unpack(p.baked); } catch (e) { bad(e.message === 'newer' ? 'This project was saved by a newer version of clayCraft.' : `The baked paint in the project file is ${e.message === 'cut short' ? 'cut short' : 'damaged'}.`); }
      if ((tiles += b.n) > MAX_TILES) bad('The project has an impossible amount of baked paint.');
      const put = () => { s.baked = fieldEmpty(b.field) ? null : b.field; }; if (b.finish) jobs.push(async () => { const n = await b.finish(); put(); return n; }); else put();
    }
    paint.set(id, s);
  }
  const used = usedAssets(doc), assets = [];
  for (const [id, a] of Object.entries(isObj(raw.assets) ? raw.assets : {})) {
    // only pictures carried inside the file: never an address to fetch
    if (used.has(id) && isObj(a) && typeof a.dataURL === 'string' && /^data:image\//i.test(a.dataURL)) assets.push({ id, name: typeof a.name === 'string' ? a.name : 'image', dataURL: a.dataURL });
  }
  let going = null;
  const p = { doc, paint, assets, lost: used.size - assets.length, damaged: 0,
    finish: () => going || (going = (async () => { for (const j of jobs) p.damaged += await j(); if (p.damaged) console.warn('[claycraft] pieces of baked paint that could not be read:', p.damaged); return p; })()) };
  unfinished.set(assets, p.finish); return p;
}
/** See rebuild. Use parseFile where you can: it gives the project complete. */
export function parse(text) {
  let raw; try { raw = JSON.parse(text); } catch { bad('This is not a clayCraft project, or the file is damaged.'); }
  if (!isObj(raw) || typeof raw.format !== 'string' || !raw.format.startsWith('claycraft-file/')) bad('This is not a clayCraft project.');
  if (raw.format !== FILE_FORMAT) bad('This project was saved by a newer version of clayCraft.');
  return rebuild(raw);
}
export async function parseFile(blob) {
  if (!blob || typeof blob.text !== 'function') bad('There is no file to open.');
  if (blob.size > MAX_FILE) bad('The file is too big to be a clayCraft project.');
  return parse(await blob.text()).finish();
}

/** Browser only (when there are pictures): [{ id, name, dataURL }] -> { map: store.assets, failed }. Finishes the project the list came with. */
export async function decodeAssets(list) {
  const finish = unfinished.get(list); if (finish) await finish();
  const map = new Map(); let failed = 0;
  for (const a of list) {
    try { const bitmap = await createImageBitmap(await (await fetch(a.dataURL)).blob()); map.set(a.id, { ...a, w: bitmap.width, h: bitmap.height, bitmap }); }
    catch (e) { console.warn('[claycraft] a picture in the project could not be read:', a.name, e); failed++; }
  }
  return { map, failed };
}
