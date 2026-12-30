// Who Dealt It?: every picture of the room, sculpted in clay, ray-marched once and kept in the browser's cupboard. The friends are ../figure's work (sheet.js).
//   bakeThings({ progress }) -> { im: ImageData, frames: { name: { x, y, w, h, ax, ay (px), s (units to a px) } } }
//   bakeRoom(place, tall)    -> ImageData: floor and far wall, the room's whole rectangle
// The cupboard, the shelves and withRoom are Round the Bend's (poodrain/js/art/index.js).
import { ROOMS } from '../core/catalog.js';
import { solid, sum, createDarkroom } from './clay.js';
import { THING, NAMES } from './things.js';

const PX = 1.5, WIDE = 1024, GAP = 6, PITCH = 22, LIGHT = { key: [1.95, 1.76, 1.52], sky: [0.52, 0.52, 0.58], ground: [0.42, 0.34, 0.32], ao: 12 };
function plan() {
  const frames = {}, q = NAMES.map((n) => { const [l, u, r, d] = THING[n].reach.map((v) => Math.ceil(v * PX)); return { n, l, u, w: l + r, h: u + d }; }).sort((a, b) => b.h - a.h); let x = GAP, y = GAP, row = 0;
  for (const it of q) { if (x + it.w + GAP > WIDE) { x = GAP; y += row + GAP; row = 0; } frames[it.n] = { x, y, w: it.w, h: it.h, ax: it.l, ay: it.u, s: 1 / PX }; x += it.w + GAP; row = Math.max(row, it.h); }
  const H = Math.ceil((y + row + GAP) / 4) * 4;
  const objs = NAMES.map((n, i) => { const f = frames[n], t = THING[n]; return solid(t.build, [(f.x + f.ax) / PX, (f.y + f.ay) / PX, 0], { seed: 1.3 + i * 1.7, cell: 22, lump: t.soft ? 1.1 : t.flat ? 0.3 : 0.6, rot: t.soft || t.flat || t.wall ? [0, 0, 0] : [PITCH, 0, 0], clip: [f.x / PX, f.y / PX, (f.x + f.w) / PX, (f.y + f.h) / PX] }); });
  return { frames, scene: { w: WIDE / PX, h: H / PX, px: PX, ss: 2, objs, ...LIGHT } };
}
/* floor and wall. floor: two colours of tile; wall: panelling below, plaster above */
const PLACE = {
  mint: { floor: [[222, 206, 176], [208, 190, 158], [230, 216, 190]], grout: [180, 160, 142], low: [[96, 178, 168], [90, 170, 162], [104, 186, 174]], high: [[206, 234, 222], [200, 230, 218], [212, 238, 226]], edge: [54, 96, 96] },
  peach: { floor: [[176, 200, 198], [162, 188, 188], [190, 212, 208]], grout: [152, 164, 166], low: [[226, 132, 104], [220, 126, 98], [232, 140, 110]], high: [[252, 222, 196], [248, 216, 188], [254, 226, 204]], edge: [122, 60, 56] },
  sky: { floor: [[230, 200, 146], [220, 188, 132], [238, 212, 164]], grout: [180, 156, 120], low: [[92, 142, 190], [86, 134, 184], [100, 150, 196]], high: [[204, 226, 242], [196, 220, 238], [212, 232, 244]], edge: [44, 66, 106] },
  lilac: { floor: [[190, 208, 164], [176, 196, 150], [202, 218, 180]], grout: [158, 170, 146], low: [[150, 106, 164], [144, 100, 158], [158, 114, 172]], high: [[236, 216, 238], [230, 208, 234], [240, 222, 242]], edge: [74, 44, 86] },
};
function roomScene(place, tall) {
  const P = PLACE[place] || PLACE.mint, R = tall ? ROOMS.tall : ROOMS.wide, px = tall ? 1.25 : 1.2, F = R.h - R.y0, tw = 64;
  const zones = [{ y0: -10, y1: R.y0 - 92, tw: 100, th: 400, col: 8, bulge: 0.4, tilt: 0.3, gap: 0, r: 0 }, { y0: R.y0 - 92, y1: R.y0, tw: 36, th: 92, col: 4, gap: 1.6, r: 3, bulge: 2, tilt: 1 }, { y0: R.y0, y1: R.h + 10, tw, th: tw, col: 0, gap: 1.6, r: 5, bulge: 1.2, tilt: 0.7 }];
  const colors = [...P.floor, P.grout, ...P.low, P.edge, ...P.high, P.high[1]];
  const bar = (y, h, d, col) => solid((k) => k.box([0, 0, 0], [R.w, h, d], Math.min(h, d) * 0.7, col, { mat: 3 }), [R.w / 2, y, 2], { cell: 26, lump: 0.4, seed: y });
  const side = (x) => solid((k) => k.box([0, 0, 0], [R.x0 / 2 + 2, F / 2 + 30, 16], 6, P.edge, { mat: 3 }), [x, R.y0 + F / 2 + 14, 0], { cell: 26, lump: 0.5, seed: x + 1 });
  const objs = [bar(R.y0 - 94, 5, 8, [255, 250, 240]), bar(R.y0 - 6, 8, 10, [255, 250, 240]), side(R.x0 / 2 - 6), side(R.w - R.x0 / 2 + 6), solid((k) => k.box([0, 0, 0], [R.w, 14, 18], 6, P.edge, { mat: 3 }), [R.w / 2, R.h - 4, 2], { cell: 26, lump: 0.5, seed: 5 })];
  return { w: R.w, h: R.h, px, ss: 2, objs, ...LIGHT, key: [1.55, 1.42, 1.24], wall: { turn: R.w, colors, zones } };
}
export const edgeOf = (place) => (PLACE[place] || PLACE.mint).edge;

const soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('storage is slow')), ms))]);
const cupboard = () => new Promise((ok, no) => { const q = indexedDB.open('poowho-art', 1); q.onupgradeneeded = () => { const d = q.result; if (!d.objectStoreNames.contains('pics')) d.createObjectStore('pics'); }; q.onsuccess = () => ok(q.result); q.onerror = q.onblocked = () => no(q.error || new Error('blocked')); });
let stuck = false;
async function kept(name, key) {
  if (stuck) return null;
  try { stuck = true; const db = await soon(cupboard(), 1500); stuck = false; try { const r = await soon(new Promise((ok, no) => { const q = db.transaction('pics').objectStore('pics').get(name); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }), 4000); return r && r.key === key ? new ImageData(new Uint8ClampedArray(r.d), r.w, r.h) : null; } finally { db.close(); } } catch { return null; }
}
async function keep(name, key, im) { if (stuck) return; try { const db = await soon(cupboard(), 1500), t = db.transaction('pics', 'readwrite'); t.oncomplete = t.onerror = t.onabort = () => db.close(); t.objectStore('pics').put({ key, w: im.width, h: im.height, d: im.data.buffer }, name); } catch { /* it will bake again next time */ } }
let room = null, users = 0, timer = 0;
async function withRoom(fn) {
  clearTimeout(timer); users++; if (!room) room = createDarkroom(); const mine = room;
  try { const r = await mine; if (r.lost) throw new Error('the darkroom is gone'); return await (r.busy = (r.busy || Promise.resolve()).catch(() => {}).then(() => fn(r))); } catch (e) { if (room === mine) { room = null; mine.then((r) => r.close(), () => {}); } throw e; }
  finally { users--; timer = setTimeout(() => { if (!users && room) { const r = room; room = null; r.then((q) => q.close(), () => {}); } }, 1500); }
}
async function bake(name, sc, say) {
  const key = String(sum(sc.objs, [sc.w, sc.h, sc.px, sc.ss, 3], JSON.stringify([sc.wall || 0, sc.key, sc.sky, sc.ground, sc.haze || 0]))), old = await kept(name, key); if (old) return old;
  const im = await withRoom((r) => r.picture(sc, say)); keep(name, key, im); return im;
}
export async function bakeThings({ progress = () => {} } = {}) { const p = plan(); return { frames: p.frames, im: await bake('things', p.scene, progress) }; }
export const bakeRoom = (place, tall, say) => bake(`room-${place}-${tall ? 'tall' : 'wide'}`, roomScene(place, tall), say);
