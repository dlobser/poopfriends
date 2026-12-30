// Look Out Below: the clay pictures. Sculpted, ray-marched and lit once, then kept in the browser's cupboard (IndexedDB `poopigeon-art`).
// The darkroom (clay.js) and the cupboard are copies from poohockey/js/art. Four pictures: people and birds, the park, and two stretches of ground.
//   art.pages[i]   ImageData;   art.frames[name] = { page, x, y, w, h (px in it), cx, cy, hw, hh (its middle and half its size in world units, from its origin) }
import { solid, sum, createDarkroom } from './clay.js';
import { PAGES, GROUND, lawn, street } from './things.js';

const WIDE = 1010, GAP = 7, MARGIN = 24, LIGHT = { key: [2.05, 1.88, 1.66], sky: [0.46, 0.46, 0.54], ground: [0.36, 0.30, 0.30] };
/** the same number of px for a unit everywhere on a page; a big thing is made smaller by its own scale */
function page(things, n, frames, px) {
  const objs = [], list = Object.entries(things).map(([name, [x0, y0, x1, y1, s, make]]) => ({ name, x0, y0, x1, y1, s, make, w: (x1 - x0) * s, h: (y1 - y0) * s })).sort((a, b) => b.h - a.h), W = WIDE / px; let x = GAP, y = GAP, row = 0;
  for (const t of list) {
    if (x + t.w + GAP > W) { x = GAP; y += row + GAP; row = 0; } row = Math.max(row, t.h); frames[t.name] = { page: n, x: x * px, y: y * px, w: t.w * px, h: t.h * px, cx: (t.x0 + t.x1) / 2, cy: (t.y0 + t.y1) / 2, hw: (t.x1 - t.x0) / 2, hh: (t.y1 - t.y0) / 2 };
    objs.push(solid(t.make, [x - t.x0 * t.s, y + t.y1 * t.s, 0], { s: t.s, lump: n ? 1.1 : 0.45, cell: n ? 40 : 24, seed: 1.3 + objs.length * 1.7, clip: [x, y, x + t.w, y + t.h] })); x += t.w + GAP;
  }
  return { w: W, h: y + row + GAP, px, ss: 2, objs, ao: 11, ...LIGHT };
}
/** a stretch of ground: it repeats exactly, so the ends may overlap when it is laid */
const groundScene = (build, seed) => ({ w: GROUND.P, h: GROUND.top - GROUND.low, px: 0.8, ss: 2, pad: 60, ao: 12, ...LIGHT, objs: [solid(build, [0, GROUND.top, 0], { seed, lump: 1.2, cell: 34 })] });
function widen(im) {      // the first and the last MARGIN units again beyond both ends
  const m = Math.round(MARGIN * 0.8), W = im.width, o = new ImageData(W + 2 * m, im.height); for (let y = 0; y < im.height; y++) for (let x = 0; x < o.width; x++) { const a = (y * W + ((x - m + W) % W)) * 4, b = (y * o.width + x) * 4; for (let i = 0; i < 4; i++) o.data[b + i] = i === 3 ? 255 : im.data[a + i]; } return o;
}

/* ------------------------------------------------------------------ the cupboard (IndexedDB). No storage, a private window, a slow disk: it simply bakes. */
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('poopigeon-art', 1); q.onupgradeneeded = () => { const d = q.result; if (d.objectStoreNames.contains('pics')) d.deleteObjectStore('pics'); d.createObjectStore('pics'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
let stuck = false;
async function kept(name, key) {
  if (stuck) return null;
  try { stuck = true; const db = await soon(cupboard(), 1500); stuck = false;
    try { const r = await soon(new Promise((ok, no) => { const q = db.transaction('pics').objectStore('pics').get(name); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }), 4000); return r && r.key === key ? new ImageData(new Uint8ClampedArray(r.d), r.w, r.h) : null; } finally { db.close(); }
  } catch { return null; }
}
async function keep(name, key, p) {
  if (stuck) return; try { const db = await soon(cupboard(), 1500), t = db.transaction('pics', 'readwrite'); t.oncomplete = t.onerror = t.onabort = () => db.close(); t.objectStore('pics').put({ key, w: p.width, h: p.height, d: p.data.buffer }, name); } catch { /* it will bake again next time */ }
}
let room = null;
async function picture(name, scene, cache, say) {
  const key = sum(scene.objs, [scene.w, scene.h, scene.px, scene.ss, scene.ao, scene.pad || 0, ...scene.key, ...scene.sky, ...scene.ground]), old = cache ? await kept(name, key) : null; if (old) return old;
  const im = await (await (room ||= createDarkroom())).picture(scene, say); if (cache) keep(name, key, im); return im;
}
/** opts: { progress(fraction, label), cache = true } */
export async function bakeArt({ progress = () => {}, cache = true } = {}) {
  const T0 = performance.now(), frames = {}, scenes = [['park', page(PAGES[1], 1, frames, 1), 'Planting the trees'], ['people', page(PAGES[0], 0, frames, 1.35), 'Rolling the people'], ['lawn', groundScene(lawn, 1.3), 'Mowing the lawn'], ['street', groundScene(street, 2.7), 'Sweeping the street']], share = [0.4, 0.4, 0.1, 0.1], out = {}; let done = 0;
  try { for (let i = 0; i < scenes.length; i++) { const [name, scene, say] = scenes[i]; progress(done, say); const from = done; out[name] = await picture(name, scene, cache, (f) => progress(from + share[i] * f, say)); done += share[i]; } } finally { if (room) { const r = room; room = null; r.then((q) => q.close(), () => {}); } }
  const L = widen(out.lawn), S = widen(out.street), g = (n) => ({ page: n, x: 0, y: 0, w: L.width, h: L.height, cx: GROUND.P / 2, cy: (GROUND.top + GROUND.low) / 2, hw: GROUND.P / 2 + MARGIN, hh: (GROUND.top - GROUND.low) / 2 }); frames.lawn = g(2); frames.street = g(3);
  return { pages: [out.people, out.park, L, S], frames, ms: Math.round(performance.now() - T0) };
}
