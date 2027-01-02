// Poop Dig: the pictures. Sculpted, ray-marched and baked once behind the loading screen, then kept in the browser's cupboard (IndexedDB `poodig-art`; ?nocache bakes again).
// NOT lit: everybody turns every way in the cake, so render/index.js lights them as they are drawn. The darkroom (clay.js) and the cupboard are the site's (Bowl Patrol, Pooccer).
//   art.sheet { albedo, relief };  art.frames[name] = { u, v, w, h (0..1), half (field units) }.  The cake itself is not baked: render/cake.js.
import { ANIMAL_IDS } from '../core/catalog.js';
import { solid, sum, createDarkroom } from './clay.js';
import { friend } from './friends.js';
import { BEASTS, LITTER } from './beasts.js';
import { THINGS, MORE } from './things.js';

const PX = 2, WIDE = 1000, GAP = 3, PAGES = [ANIMAL_IDS.slice(0, 4), ANIMAL_IDS.slice(4)].map((l) => Object.assign({}, ...l.map(friend))).concat({ ...BEASTS, ...THINGS }, { ...LITTER, ...MORE });      // the darkroom takes at most 127 sculptures at a time; the pages are laid one below the other in one sheet
function lay(all) {
  const at = {}, objs = []; let x = GAP, y = GAP, row = 0;
  for (const [n, [r]] of Object.entries(all).sort((a, b) => b[1][0] - a[1][0])) {
    const w = 2 * r; if (x + w + GAP > WIDE) { x = GAP; y += row + GAP; row = 0; } row = Math.max(row, w); at[n] = [x, y, r];
    objs.push(solid(all[n][1], [x + r, y + r, 0], { lump: 0.3, cell: 18, seed: 1.3 + (objs.length % 40) * 1.7, clip: [x, y, x + w, y + w], ...(all[n][2] || {}) })); x += w + GAP;
  }
  const h = y + row + GAP; return { at, h, scene: { w: WIDE * PX, h: h * PX, px: PX, ss: 2, objs } };
}

/* ------------------------------------------------------------------ the cupboard. No storage, a private window, a slow disk: it simply bakes. */
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('poodig-art', 1); q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('pics')) d.createObjectStore('pics'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
let stuck = false;
async function kept(name, key) {
  if (stuck) return null;
  try { stuck = true; const db = await soon(cupboard(), 1500); stuck = false; try { const r = await soon(new Promise((ok, no) => { const q = db.transaction('pics').objectStore('pics').get(name); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }), 4000); return r && r.key === key ? r.pics.map(([w, h, d]) => new ImageData(new Uint8ClampedArray(d), w, h)) : null; } finally { db.close(); } } catch { return null; }
}
async function keep(name, key, pics) { if (stuck) return; try { const db = await soon(cupboard(), 1500), t = db.transaction('pics', 'readwrite'); t.oncomplete = t.onerror = t.onabort = () => db.close(); t.objectStore('pics').put({ key, pics: pics.map((p) => [p.width, p.height, p.data.buffer]) }, name); } catch { /* it will bake again next time */ } }
/* one darkroom at a time, put away when nobody has needed it for a while */
let room = null, users = 0, timer = 0;
async function withRoom(fn) {
  clearTimeout(timer); users++; if (!room) room = createDarkroom(); const mine = room;
  try { const r = await mine; if (r.lost) throw new Error('the darkroom is gone'); return await (r.busy = (r.busy || Promise.resolve()).catch(() => {}).then(() => fn(r))); } catch (e) { if (room === mine) { room = null; mine.then((r) => r.close(), () => {}); } throw e; }
  finally { users--; timer = setTimeout(() => { if (!users && room) { const r = room; room = null; r.then((q) => q.close(), () => {}); } }, 1500); }
}
async function bake(name, sc, cache, make) {
  const key = String(sum(sc.objs, [sc.w, sc.h, sc.px, sc.ss, sc.ao || 0], JSON.stringify([sc.wall || 0, sc.key, sc.sky, sc.ground, sc.dir]))), old = cache ? await kept(name, key) : null; if (old) return old; const pics = await withRoom(make); if (cache) keep(name, key, pics); return pics;
}
/** opts: { progress(fraction, label), upright, cache = true } */
export async function bakeArt({ progress = () => {}, cache = true } = {}) {
  const T0 = performance.now(), say = 'Baking the cake', pages = PAGES.map(lay), W = WIDE * PX, H = pages.reduce((a, p) => a + p.h, 0), albedo = new ImageData(W, H * PX), relief = new ImageData(W, H * PX), frames = {}; let y = 0, n = 0;
  for (const p of pages) {
    const f0 = n / pages.length, [a, b] = await bake('page' + n++, p.scene, cache, async (r) => { const s = await r.sheet(p.scene, (f) => progress(0.02 + 0.96 * (f0 + f / pages.length), say)); return [s.albedo, s.relief]; }); albedo.data.set(a.data, y * PX * W * 4); relief.data.set(b.data, y * PX * W * 4);
    for (const k in p.at) { const [X, Y, r] = p.at[k]; frames[k] = { u: X / WIDE, v: (y + Y) / H, w: 2 * r / WIDE, h: 2 * r / H, half: r }; } y += p.h; progress(0.02 + 0.96 * n / pages.length, say);
  }
  progress(1, ''); return { sheet: { albedo, relief }, frames, ms: Math.round(performance.now() - T0) };
}
