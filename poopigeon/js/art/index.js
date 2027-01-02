// Look Out Below: the clay pictures. Sculpted, ray-marched and lit once, then kept in the browser's cupboard (IndexedDB `poopigeon-art`).
// The darkroom (clay.js) and the cupboard are copies from poohockey/js/art. One picture of the people, and for each world one of what stands there and two or three of its ground (baked the first time somebody flies there).
//   art.pages[i]   ImageData;   art.frames[name] = { page, x, y, w, h (px in it), cx, cy, hw, hh (its middle and half its size in world units, from its origin) }
import { solid, sum, createDarkroom } from './clay.js';
import { PEOPLE, STRIPS, sceneryOf } from './things.js';
import { GROUND } from './worlds.js';
import { WORLDS } from '../core/worlds.js';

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
const SAY = { park: 'Planting the trees', tokyo: 'Plugging in the neon', village: 'Waking the goats', brooklyn: 'Sweeping the stoops', suburbs: 'Filling the pool' };
let folk = null; const worlds = new Map();
/** the pictures of one world. opts: { world, progress(fraction, label), cache = true }. What has been baked or fetched once is kept in memory as long as the page lives, the people once and the last two worlds */
export async function bakeArt({ world = 'park', progress = () => {}, cache = true } = {}) {
  const T0 = performance.now(), W = WORLDS[world] || WORLDS.park, strips = [...new Set([W.ground, ...W.streets.map((q) => q[2])])], had = worlds.get(W.id), frames = {}, todo = [];
  if (!folk) { const f = {}; todo.push(['people', page(PEOPLE, 0, f, 1.35), 'Rolling the people', 0.45, (im) => { folk = { im, frames: f }; }]); }
  const mine = had || { im: null, frames: {}, ground: [] }; if (!had) { todo.push(['at-' + W.id, page(sceneryOf(W.id), 1, mine.frames, 1), SAY[W.id], 0.4, (im) => { mine.im = im; }]); strips.forEach((n, i) => todo.push(['ground-' + n, groundScene(STRIPS[n], 1.3 + i * 1.4), 'Laying the ground', 0.08, (im) => { mine.ground[i] = widen(im); }])); }
  const all = todo.reduce((a, t) => a + t[3], 0) || 1; let done = 0;
  try { for (const [name, scene, say, share, then] of todo) { progress(done / all, say); then(await picture(name, scene, cache, (f) => progress((done + share * f) / all, say))); done += share; } } finally { if (room) { const r = room; room = null; r.then((q) => q.close(), () => {}); } }
  worlds.delete(W.id); worlds.set(W.id, mine); if (worlds.size > 2) worlds.delete(worlds.keys().next().value);
  Object.assign(frames, folk.frames, mine.frames); strips.forEach((n, i) => { const L = mine.ground[i]; frames[n] = { page: 2 + i, x: 0, y: 0, w: L.width, h: L.height, cx: GROUND.P / 2, cy: (GROUND.top + GROUND.low) / 2, hw: GROUND.P / 2 + MARGIN, hh: (GROUND.top - GROUND.low) / 2 }; });
  return { world: W.id, pages: [folk.im, mine.im, ...mine.ground], frames, ms: Math.round(performance.now() - T0) };
}
