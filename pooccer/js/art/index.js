// Pooccer: the pictures. Sculpted, ray-marched and baked once, then kept in the browser's cupboard (IndexedDB `pooccer-art`). The darkroom (clay.js) and the cupboard are Bowl Patrol's.
//   art.sheet { albedo, relief }: everything that moves, NOT lit: karts turn, so render/index.js lights them as they are drawn. art.frames[name] = { u, v, w, h (0..1), half (pitch units) }
//   art.room(arena, upright, say) -> a promise of that place's picture (places.js), lit for the way it will lie; the last few are kept. ROOM says how far it reaches beyond the pitch.
import { solid, sum, createDarkroom } from './clay.js';
import { THINGS, ROOM } from './things.js';
import { roomScene } from './places.js';
export { ROOM };

const PX = 2, WIDE = 640, GAP = 8, LIGHT = { key: [2.0, 1.84, 1.62], sky: [0.48, 0.48, 0.55], ground: [0.37, 0.31, 0.30] };
function spriteScene() {
  const at = {}, objs = []; let x = GAP, y = GAP, row = 0;
  for (const [n, [r]] of Object.entries(THINGS).sort((a, b) => b[1][0] - a[1][0])) {
    const w = 2 * r; if (x + w + GAP > WIDE) { x = GAP; y += row + GAP; row = 0; } row = Math.max(row, w); at[n] = [x, y, r];
    objs.push(solid(THINGS[n][1], [x + r, y + r, 0], { lump: 0.3, cell: 20, seed: 1.3 + objs.length * 1.7, clip: [x, y, x + w, y + w], ...(THINGS[n][2] || {}) })); x += w + GAP;
  }
  const h = y + row + GAP, frames = {}; for (const n in at) { const [X, Y, r] = at[n]; frames[n] = { u: X / WIDE, v: Y / h, w: 2 * r / WIDE, h: 2 * r / h, half: r }; } return { frames, scene: { w: WIDE * PX, h: h * PX, px: PX, ss: 2, objs } };
}

/* ------------------------------------------------------------------ the cupboard. No storage, a private window, a slow disk: it simply bakes. */
const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('pooccer-art', 1); q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('pics')) d.createObjectStore('pics'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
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
/** opts: { progress(fraction, label), arena, upright, cache = true } */
export async function bakeArt({ progress = () => {}, arena = 'washroom', upright = false, cache = true } = {}) {
  const T0 = performance.now(), { frames, scene } = spriteScene(), rooms = new Map(), ask = (id, up, say = () => {}) => { const n = id + (up ? '-up' : '-flat'); let p = rooms.get(n); if (p) rooms.delete(n); else p = (async () => { const sc = roomScene(id, up, LIGHT); return (await bake('room-' + n, sc, cache, async (r) => [await r.picture(sc, say)]))[0]; })().catch((e) => { rooms.delete(n); throw e; }); rooms.set(n, p); while (rooms.size > 3) rooms.delete(rooms.keys().next().value); return p; };
  progress(0.02, 'Laying the tiles'); await ask(arena, !!upright, (f) => progress(0.02 + 0.55 * f, 'Laying the tiles'));
  progress(0.58, 'Putting everybody in their karts'); const [albedo, relief] = await bake('things', scene, cache, async (r) => { const s = await r.sheet(scene, (f) => progress(0.58 + 0.4 * f, 'Putting everybody in their karts')); return [s.albedo, s.relief]; });
  progress(1, ''); return { sheet: { albedo, relief }, frames, room: (id, up, say) => ask(id, !!up, say), ms: Math.round(performance.now() - T0) };
}
