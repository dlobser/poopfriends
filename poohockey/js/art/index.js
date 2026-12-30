// Cake Hockey: the clay pictures. Sculpted, ray-marched and lit once, then kept in the browser's cupboard (IndexedDB `poohockey-art`).
// The darkroom (clay.js) and the cupboard are copies from poodrain/js/art.
//   art.sprites  ImageData, everything that moves; art.frames[name] = { x, y, w, h (px in it), half (units from its middle to its edge) }
//   art.table(upright)  -> a promise of the table's picture, lit for the way it will lie; made when first asked for
import { solid, sum, createDarkroom } from './clay.js';
import { THINGS, TABLE_W, TABLE_H, floor, lines, wall, drain } from './things.js';

const PX = 1.5, WIDE = 600, GAP = 6, LIGHT = { key: [2.05, 1.88, 1.66], sky: [0.46, 0.46, 0.54], ground: [0.36, 0.30, 0.30] };
function spriteScene() {
  const frames = {}, objs = []; let x = GAP, y = GAP, row = 0;
  for (const [n, [r]] of Object.entries(THINGS).sort((a, b) => b[1][0] - a[1][0])) {
    const w = 2 * r; if (x + w + GAP > WIDE) { x = GAP; y += row + GAP; row = 0; } row = Math.max(row, w); frames[n] = { x: x * PX, y: y * PX, w: w * PX, h: w * PX, half: r };
    objs.push(solid(THINGS[n][1], [x + r, y + r, 0], { lump: /splat|paper|puddle/.test(n) ? 0.9 : 0.35, cell: 24, seed: 1.3 + objs.length * 1.7, clip: [x, y, x + w, y + w] })); x += w + GAP;
  }
  return { frames, scene: { w: WIDE, h: y + row + GAP, px: PX, ss: 2, objs, ao: 11, ...LIGHT } };
}
function tableScene(upright) {
  const at = [TABLE_W / 2, TABLE_H / 2, 0], o = (seed, lump) => ({ seed, lump, cell: 30 });
  // the light always comes from the top left of the SCREEN: standing up, the table's own +x is the top of it
  return { w: TABLE_W, h: TABLE_H, px: 1, ss: 2, ao: 13, dir: upright ? [0.62, 0.52, 0.68] : [-0.52, 0.62, 0.68], ...LIGHT, objs: [solid(floor, at, o(1.3, 0.5)), solid(lines, at, o(2.1, 0.5)), solid(drain(-1), at, o(4.2, 0.3)), solid(drain(1), at, o(5.7, 0.3)), solid(wall(-1), at, o(2.9, 1.1)), solid(wall(1), at, o(3.7, 1.1))] };
}

/* ------------------------------------------------------------------ the cupboard (IndexedDB). No storage, a private window, a slow disk: it simply bakes. */
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('poohockey-art', 1); q.onupgradeneeded = () => { const d = q.result; if (d.objectStoreNames.contains('pics')) d.deleteObjectStore('pics'); d.createObjectStore('pics'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
let stuck = false;
async function kept(name, key) {
  if (stuck) return null;
  try { stuck = true; const db = await soon(cupboard(), 1500); stuck = false;
    try { const r = await soon(new Promise((ok, no) => { const q = db.transaction('pics').objectStore('pics').get(name); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }), 4000); return r && r.key === key ? r.pics.map(([w, h, d]) => new ImageData(new Uint8ClampedArray(d), w, h)) : null; } finally { db.close(); }
  } catch { return null; }
}
async function keep(name, key, pics) {
  if (stuck) return; try { const db = await soon(cupboard(), 1500), t = db.transaction('pics', 'readwrite'); t.oncomplete = t.onerror = t.onabort = () => db.close(); t.objectStore('pics').put({ key, pics: pics.map((p) => [p.width, p.height, p.data.buffer]) }, name); } catch { /* it will bake again next time */ }
}

/* one darkroom at a time, put away when nobody has needed it for a while */
let room = null, users = 0, timer = 0;
async function withRoom(fn) {
  clearTimeout(timer); users++; if (!room) room = createDarkroom(); const mine = room;
  try { const r = await mine; if (r.lost) throw new Error('the darkroom is gone'); return await (r.busy = (r.busy || Promise.resolve()).catch(() => {}).then(() => fn(r))); } catch (e) { if (room === mine) { room = null; mine.then((r) => r.close(), () => {}); } throw e; }
  finally { users--; timer = setTimeout(() => { if (!users && room) { const r = room; room = null; r.then((q) => q.close(), () => {}); } }, 1500); }
}

async function picture(name, scene, cache, say) {
  const key = sum(scene.objs, [scene.w, scene.h, scene.px, scene.ss, scene.ao, ...(scene.dir || []), ...scene.key, ...scene.sky, ...scene.ground]); const old = cache ? await kept(name, key) : null; if (old) return old[0];
  const im = await withRoom((r) => r.picture(scene, say)); if (cache) keep(name, key, [im]); return im;
}
/** opts: { progress(fraction, label), upright, cache = true } */
export async function bakeArt({ progress = () => {}, upright = false, cache = true } = {}) {
  const T0 = performance.now(), { frames, scene } = spriteScene(), tables = [null, null], ask = (up, say = () => {}) => (tables[+up] ||= picture('table-' + (up ? 'up' : 'flat'), tableScene(up), cache, say).catch((e) => { tables[+up] = null; throw e; }));
  progress(0.02, 'Laying the tiles'); await ask(!!upright, (f) => progress(0.02 + 0.7 * f, 'Laying the tiles'));
  progress(0.72, 'Pressing the cakes'); const sprites = await picture('sprites', scene, cache, (f) => progress(0.72 + 0.27 * f, 'Pressing the cakes'));
  return { sprites, frames, table: (up) => ask(!!up), ms: Math.round(performance.now() - T0) };
}
